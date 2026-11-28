import { expect, test } from "vitest";
import type { ListingRow } from "../../lib/data/schema";
import { createSearch, paginate } from "../../lib/search/engine";
import { parseSearch } from "../../lib/search/state";
import { registrationDate, registrationStatus } from "../../lib/search/registration";
import { csvCell } from "../../lib/search/export";

const row = (id: string, agency: string, province: string, quota: number | null) => ({
  id, agency, agency_short: agency, province, quota, position: "Analis Sistem",
  education: [{ level: "D4", program: "Informatika", raw: "D4 Informatika", key: "d4-informatika" }],
  need_type: { raw: "Umum", normalized: "umum" },
}) as ListingRow;

test("combines exact field constraints, typo-tolerant terms, and null-last sorting", () => {
  const search = createSearch([row("1", "BPK", "Jawa Timur", null), row("2", "BPK", "Jawa Timur", 5), row("3", "BPKP", "Jawa Timur", 10)]);
  const run = (query: string) => search(parseSearch(new URLSearchParams(query))).rows.map(({ id }) => id);
  expect(run("q=analiss instansi:BPK jenjang:D4 provinsi:%22Jawa Timur%22 kuota:>=5")).toEqual(["2"]);
  expect(run("agency=BPK&agency=BPKP&province=Jawa Timur&sort=quota.asc")).toEqual(["2", "3", "1"]);
  expect(run("agency=BPK&agency=BPKP&sort=quota.desc")).toEqual(["3", "2", "1"]);
  expect(run("agency=BPK&province=Jawa Barat")).toEqual([]);
  expect(csvCell(" =HYPERLINK(1)")).toBe("\"' =HYPERLINK(1)\"");
});

test("requires education filters and exact qualifiers to match a single listed qualification", () => {
  const mixed = row("mixed", "BPK", "Jawa Timur", 5);
  mixed.education[0].program = "Akuntansi";
  mixed.education.push({ level: "S1", program: "Informatika", raw: "S1 Informatika", key: "s1-informatika", match: "exact", condition: null });
  const exact = row("exact", "BPK", "Jawa Timur", 5);
  const search = createSearch([mixed, exact]);
  expect(search(parseSearch(new URLSearchParams("level=S1"))).options.program).toEqual([{ value: "Informatika", count: 1 }]);
  for (const query of ["level=D4&program=Informatika", "q=jenjang:D4 prodi:Informatika", "q=jenjang:D4&program=Informatika"]) {
    expect(search(parseSearch(new URLSearchParams(query))).rows.map(({ id }) => id)).toEqual(["exact"]);
  }
});

test("keeps full phrases exact and sorts by multiple URL columns", () => {
  const first = { ...row("first", "BPK", "Jawa Timur", 5), description: "Kegiatan audit internal." };
  const second = { ...row("second", "BSSN", "Jawa Timur", 5), description: "Kegiatan pemeriksaan internal." };
  const third = row("third", "BSSN", "Jawa Timur", 2);
  const search = createSearch([first, second, third]);
  const ids = (query: string) => search(parseSearch(new URLSearchParams(query))).rows.map(({id}) => id);
  expect(ids('q="audit internal"')).toEqual(["first"]);
  expect(ids('q="audit internall"')).toEqual([]);
  expect(ids("sort=quota.desc&sortThen=agency.desc")).toEqual(["second","first","third"]);
});

test("uses related study programs only when explicitly included", () => {
  const proposed = { ...row("related", "BPK", "Jawa Timur", 5), education: [
    {level: "S1", program: "Sistem Informasi", raw: "S-1 Sistem Informasi", key: "s1-sistem-informasi", match: "exact", condition: null},
  ] } satisfies ListingRow;
  const search = createSearch([proposed]);
  const filter = "level=D4&program=Teknik+Informatika";
  expect(search(parseSearch(new URLSearchParams(filter))).rows).toEqual([]);
  expect(search(parseSearch(new URLSearchParams(filter + "&relatedEducation=include"))).rows).toEqual([proposed]);
});


test.runIf(process.env.CPNS_SEARCH_BENCH === "1")("profiles search and pagination of 100,000 rows", () => {
  const sample = row("fixture", "BPK", "Jawa Timur", 10);
  const listings = Array.from({ length: 100_000 }, (_, index) => ({
    ...sample,
    id: `fixture-${index}`,
    position: index % 17 === 0 ? "Analis Sistem" : "Pengelola Sarana",
    placement: `Unit ${index % 500}`,
    province: index % 2 ? "Jawa Timur" : "Jawa Barat",
  }));
  const started = performance.now();
  const search = createSearch(listings);
  const indexed = performance.now();
  const { rows } = search(parseSearch(new URLSearchParams("q=analiss&province=Jawa Timur")));
  const completed = performance.now();
  console.info(`100k search: index ${Math.round(indexed - started)} ms, filter/rank ${Math.round(completed - indexed)} ms`);
  expect(rows).toHaveLength(2941);
  expect(paginate(rows, 2, 25).rows).toHaveLength(25);
}, 30_000);



test("classifies local calendar dates with inclusive registration boundaries", () => {
  const now = new Date("2026-11-28T16:30:00Z");
  expect(registrationDate(now, null)).toBe("2026-11-28");
  expect(registrationDate(now, "WITA")).toBe("2026-11-29");
  const dates = (start: string | null, end: string | null) => ({ registration_start: start, registration_end: end, timezone: "WITA" });
  const localToday = registrationDate(now, "WITA");
  expect(registrationStatus(dates("2026-11-30", "2026-12-10"), localToday)).toBe("scheduled");
  expect(registrationStatus(dates("2026-11-29", "2026-12-03"), localToday)).toBe("open");
  expect(registrationStatus(dates("2026-11-29", "2026-12-02"), localToday)).toBe("closing");
  expect(registrationStatus(dates("2026-11-22", "2026-11-29"), localToday)).toBe("closing");
  expect(registrationStatus(dates("2026-11-22", "2026-11-28"), localToday)).toBe("closed");
  expect(registrationStatus(dates(null, null), localToday)).toBe("unknown");
});
