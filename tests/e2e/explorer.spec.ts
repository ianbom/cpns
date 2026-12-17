import { readFile } from "node:fs/promises";
import ExcelJS from "exceljs";
import { expect, test } from "@playwright/test";

test("searches source-linked rows, saves a row locally, and exports filtered results", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/formasi");
  const search = page.getByRole("combobox", { name: "Cari formasi" });
  await expect(async () => {
    await page.keyboard.press("/");
    await expect(search).toBeFocused({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  await search.fill("Teknik Informatika");
  await search.press("Enter");
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("Teknik Informatika");

  const results = page.getByRole("region", { name: "Hasil pencarian" });
  await expect(results).toHaveAttribute("aria-busy", "false");
  const first = results.getByRole("table").getByRole("row").nth(1);
  await first.getByRole("button", { name: "Lihat rincian" }).click();
  const source = results.getByRole("link", { name: "SSCASN 2026" }).first();
  await expect(source).toHaveAttribute("href", "https://sscasn.bkn.go.id/daftar-formasi");
  await first.getByRole("button", { name: "Simpan formasi" }).click();

  const outbound: string[] = [];
  page.on("request", (request) => outbound.push(decodeURIComponent(request.url())));
  await page.getByLabel("Hanya formasi tersimpan").check();
  await expect(page.getByRole("status").filter({ hasText: /^1 formasi$/ })).toBeVisible({ timeout: 20_000 });
  expect(new URL(page.url()).searchParams.has("bookmarked")).toBe(false);
  expect(outbound.some((url) => /bookmarked|privateFilters|profile/i.test(url))).toBe(false);

  const exportButton = page.getByRole("button", { name: "Ekspor", exact: true });
  await exportButton.click();
  const csvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh", exact: true }).click();
  const csv = await readFile(await (await csvDownload).path(), "utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toMatch(/SSCASN 2026/);

  await page.getByLabel("Format", { exact: true }).selectOption("xlsx");
  const excelDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh", exact: true }).click();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(await (await excelDownload).path());
  expect(workbook.getWorksheet("Formasi")?.rowCount).toBe(2);
  expect(workbook.getWorksheet("Formasi")?.getRow(2).values).toEqual(expect.arrayContaining([expect.stringMatching(/SSCASN 2026/)]));

  await page.keyboard.press("Escape");
  const chosen = results.getByRole("table").getByRole("row").nth(1);
  await chosen.getByRole("checkbox").check();
  await exportButton.click();
  await page.getByLabel("Cakupan ekspor").selectOption("selected");
  await page.getByRole("combobox", { name: "Format", exact: true }).selectOption("json");
  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh", exact: true }).click();
  const records = JSON.parse(await readFile(await (await jsonDownload).path(), "utf8"));
  expect(records).toHaveLength(1);
  expect(records[0].source_references).toEqual(expect.arrayContaining([expect.objectContaining({ section: records[0].sscasn_id, url: "https://sscasn.bkn.go.id/daftar-formasi" })]));

  await page.getByLabel("Cakupan ekspor").selectOption("all");
  const allDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh", exact: true }).click();
  const allRecords = JSON.parse(await readFile(await (await allDownload).path(), "utf8"));
  const all = await page.request.get("/api/formasi");
  expect(allRecords).toHaveLength((await all.json()).count);
});

test("defaults to cards on narrow screens and applies a mobile province filter to the URL", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/formasi");
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("article").first()).toBeVisible();
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  const filter = page.getByRole("dialog", { name: "Filter formasi", exact: true });
  await filter.getByLabel(/^Jawa Timur/).check();
  await filter.getByRole("button", { name: "Lihat hasil" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("province")).toBe("Jawa Timur");
  await expect(page.getByRole("button", { name: "Hapus filter Provinsi: Jawa Timur" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Hasil pencarian" })).toHaveAttribute("aria-busy", "false");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("applies exact qualified query syntax to the public endpoint", async ({ request }) => {
  const query = new URLSearchParams({ q: 'instansi:BPK provinsi:"Jawa Timur" kuota:>=1' });
  const response = await request.get(`/api/formasi?${query}`);
  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(data.count).toBeGreaterThan(0);
  expect(data.rows.every((row: { agency_short: string; province: string; alternative_provinces: string[]; quota: number }) =>
    row.agency_short === "BPK" && [row.province, ...row.alternative_provinces].includes("Jawa Timur") && row.quota >= 1)).toBe(true);
});






