import Fuse from "fuse.js";
import type { ListingRow } from "../data/schema";
import { relatedLevel, relatedProgram } from "../data/education";
import { registrationDate, registrationStatus } from "./registration";
import { facetKeys, type Facet, type SearchState } from "./state";

export type FacetOption = { value: string; count: number };
export type FacetOptions = Record<Facet, FacetOption[]>;

const alias: Record<string, Facet> = {
  instansi: "agency", jabatan: "position", jenis: "type", bidang: "field",
  lokasi: "province", provinsi: "province", wilayah: "region", kota: "city",
  jenjang: "level", prodi: "program", kebutuhan: "category", status: "status",
};
const educationFacets = ["level", "program", "educationMatch"] as const;
const isEducationFacet = (key: Facet): key is (typeof educationFacets)[number] =>
  key === "level" || key === "program" || key === "educationMatch";
const collator = new Intl.Collator("id", { numeric: true, sensitivity: "base" });
const currencyDigits = new Intl.NumberFormat("id-ID");
const normalize = (value: string) => value.normalize("NFKD").replace(/\p{Mark}+/gu, "").trim().toLowerCase();

function readFacets(row: ListingRow): Record<Facet, string[]> {
  const item = (value?: string | null) => value?.trim() ? [value] : [];
  const amounts = [...new Set([row.compensation_min,row.compensation_max].filter(value => value != null))].sort((a,b) => a-b);
  return {
    agency: item(row.agency), agencyKind: item(row.agency_kind),
    document: [...new Set(row.source_references?.map(source => source.file_name) ?? [])],
    position: item(row.position), type: item(row.position_type),
    positionLevel: item(row.position_level), field: item(row.job_field),
    scope: item(row.placement_scope), island: item(row.island), region: item(row.region),
    province: [row.province ?? "Tidak dirinci", ...(row.alternative_provinces ?? [])], city: item(row.city), unit: item(row.unit),
    level: row.education.flatMap((entry) => item(entry.level)),
    program: row.education.flatMap((entry) => item(entry.program)),
    category: item(row.need_type.raw ?? row.need_type.normalized), status: item(row.verification_status),
    educationMatch: row.education.map((entry) => entry.match).filter(Boolean),
    requirementTag: row.requirement_tags ?? [],
    incomeInfo: [row.compensation_min != null || row.compensation_max != null ? "Nominal tersedia" :
      row.compensation_url ? "Tautan tersedia" : "Tidak tercantum"],
    incomeRange: item(amounts.map(value => "Rp" + currencyDigits.format(value)).join(" – ")),
    descriptionInfo: [row.description ? "Tersedia" : "Tidak tercantum"],
  };
}

function parseTerms(q: string) {
  const terms: string[] = [];
  const phrases = new Set<string>();
  const qualifiers: { key: string; value: string }[] = [];
  for (const mention of q.matchAll(/(?:(\p{L}+):)?(?:"([^"]*)"|([^\s"]+))/gu)) {
    const [, field, quoted, bare] = mention;
    const value = normalize(quoted ?? bare);
    if (!value) continue;
    if (field && (Object.hasOwn(alias, normalize(field)) || normalize(field) === "kuota")) {
      qualifiers.push({ key: normalize(field), value });
    } else {
      const term = field ? normalize(`${field}:${value}`) : value;
      terms.push(term);
      if (quoted !== undefined) phrases.add(term);
    }
  }
  return { terms: [...new Set(terms)], qualifiers, phrases };
}

function quotaMatches(quota: number | null, value: string) {
  const match = /^(>=|<=|>|<|=)?(\d+)$/.exec(value);
  if (quota == null || !match) return false;
  const target = Number(match[2]);
  switch (match[1]) {
    case ">=": return quota >= target;
    case "<=": return quota <= target;
    case ">": return quota > target;
    case "<": return quota < target;
    default: return quota === target;
  }
}

function sortValue(row: ListingRow, key: string) {
  switch (key) {
    case "position": return row.position || null;
    case "agency": return row.agency || null;
    case "quota": return row.quota;
    case "compensation": return row.compensation_max ?? row.compensation_min;
    case "incomeMin": return row.compensation_min;
    case "gpa": return row.minimum_gpa;
    case "age": return row.maximum_age;
    case "announced": return row.announcement_date;
    case "placement": return row.placement;
    case "status": return { verified: 0, needs_review: 1, unresolved: 2 }[row.verification_status];
    case "coverage": return -Object.keys(row.field_status ?? {}).length;
    case "deadline": return row.registration_end;
    default: return null;
  }
}

function matchesDetails(row: ListingRow, state: SearchState) {
  const { quotaMin, quotaMax, incomeMin, incomeMax, gpa, gpaMin, gpaMax, age, year } = state.numeric;
  const { requirement, deadlineAfter, deadlineBefore, schedule } = state.text;
  const incomeFloor = row.compensation_min ?? row.compensation_max;
  const incomeCeiling = row.compensation_max ?? row.compensation_min;
  if (quotaMin !== undefined && (row.quota == null || row.quota < quotaMin)) return false;
  if (quotaMax !== undefined && (row.quota == null || row.quota > quotaMax)) return false;
  if (incomeMin !== undefined && (incomeCeiling == null || incomeCeiling < incomeMin)) return false;
  if (incomeMax !== undefined && (incomeFloor == null || incomeFloor > incomeMax)) return false;
  if (gpa !== undefined && (row.minimum_gpa == null || row.minimum_gpa > gpa)) return false;
  if (gpaMin !== undefined && (row.minimum_gpa == null || row.minimum_gpa < gpaMin)) return false;
  if (gpaMax !== undefined && (row.minimum_gpa == null || row.minimum_gpa > gpaMax)) return false;
  if (age !== undefined && ((row.minimum_age == null && row.maximum_age == null) ||
      (row.minimum_age != null && age < row.minimum_age) || (row.maximum_age != null && age > row.maximum_age))) return false;
  if (year !== undefined && row.recruitment_year !== year) return false;
  if (requirement && !normalize([row.requirements_text, row.criteria, row.additional_text, ...(row.requirement_tags ?? [])].join(" ")).includes(normalize(requirement))) return false;
  if (deadlineAfter && (!row.registration_end || row.registration_end.slice(0, 10) < deadlineAfter)) return false;
  if (deadlineBefore && (!row.registration_end || row.registration_end.slice(0, 10) > deadlineBefore)) return false;
  if (schedule === "tentative" && row.tentative !== true) return false;
  if (schedule === "dated" && !row.registration_end) return false;
  if (schedule === "unknown" && row.registration_end) return false;
  return true;
}

export function createSearch(data: ListingRow[]) {
  const indexed = data.map((row) => {
    const display = readFacets(row);
    const labels = Object.fromEntries(facetKeys.map((key) => [key, display[key].map(normalize)])) as Record<Facet, string[]>;
    if (row.agency_short) labels.agency.push(normalize(row.agency_short));
    if (row.agency_id) labels.agency.push(normalize(row.agency_id));
    if (row.position_id) labels.position.push(normalize(row.position_id));
    if (row.need_type.normalized) labels.category.push(normalize(row.need_type.normalized));
    return {
      row, display, labels,
      context: normalize([row.description, row.criteria, row.requirements_text, row.additional_text].filter(Boolean).join(" ")),
      educationPairs: row.education.map(({ level, program, match }) => ({
        level: normalize(level ?? ""), program: normalize(program ?? ""), educationMatch: normalize(match ?? ""),
      })),
      searchable: [
        row.position, row.agency, row.agency_short,
        ...row.education.flatMap((entry) => [entry.program, entry.level, entry.raw]),
        row.placement, row.province, row.city, row.unit, row.region, row.island, ...(row.alternative_provinces ?? []), ...(row.alternative_locations ?? []),
        row.official_formation_code, row.job_field, row.need_type.raw, row.need_type.normalized,
      ].flatMap((value) => value ? [normalize(value)] : []),
    };
  });
  const searchableValues = new Set<string>();
  for (const { searchable } of indexed) for (const value of searchable) searchableValues.add(value);
  const fuse = new Fuse([...searchableValues], { includeScore: true, ignoreLocation: true, threshold: .28, minMatchCharLength: 2 });

  return (state: SearchState, allow?: (row: ListingRow) => boolean, profileRank?: (row: ListingRow) => number | null) => {
    const todayByZone = new Map<string | null, string>();
    const now = new Date();
    const { terms, qualifiers, phrases } = parseTerms(state.q);
    const fuzzy = terms.map((term) => new Map(term.length < 3 || phrases.has(term) ? [] :
      fuse.search(term).map(({ item, score }) => [item, score ?? 1])));
    const includeLabels = Object.fromEntries(facetKeys.map((key) => [key, (state.include[key] ?? []).map(normalize)])) as Record<Facet, string[]>;
    const educationQualifiers = qualifiers.filter(({ key }) => alias[key] === "level" || alias[key] === "program");
    const excludes = facetKeys.map((key) => (state.exclude[key] ?? []).map(normalize));
    const counts = facetKeys.map(() => new Map<string, number>());
    const matches: { row: ListingRow; score: number; education: number | null; profile: number | null }[] = [];

    indexed.forEach(({ row, display, labels, educationPairs, searchable, context }) => {
      if (allow && !allow(row)) return;
      if (!matchesDetails(row, state)) return;
      if (state.text.registration) {
        let today = todayByZone.get(row.timezone);
        if (!today) {
          today = registrationDate(now, row.timezone);
          todayByZone.set(row.timezone, today);
        }
        if (registrationStatus(row, today) !== state.text.registration) return;
      }
      if (!qualifiers.every(({ key, value }) => key === "kuota"
        ? quotaMatches(row.quota, value)
        : labels[alias[key]].includes(value))) return;
      const eligibleEducations = educationQualifiers.length ? educationPairs.filter((entry) => educationQualifiers.every(({ key, value }) =>
        entry[alias[key] === "level" ? "level" : "program"] === value)) : educationPairs;
      if (educationQualifiers.length && !eligibleEducations.length) return;

      let score = 0;
      for (const [termIndex, term] of terms.entries()) {
        const exactField = searchable.findIndex((field) => field.includes(term));
        if (exactField >= 0) {
          score += searchable[exactField] === term ? 0 : .1;
        } else if (context.includes(term)) {
          score += .8;
        } else if (phrases.has(term)) {
          return;
        } else {
          let fuzzyScore = Infinity;
          for (const field of searchable) fuzzyScore = Math.min(fuzzyScore, fuzzy[termIndex].get(field) ?? Infinity);
          if (!Number.isFinite(fuzzyScore)) return;
          score += 1 + fuzzyScore;
        }
      }
      if (terms.length > 1 && searchable.some((field) => field.includes(terms.join(" ")))) score -= .25;

      const related = state.text.relatedEducation === "include";
      const matchLevel = (actual: string, wanted: string) => actual === wanted || (related && relatedLevel(actual, wanted));
      const matchProgram = (actual: string, wanted: string) => actual === wanted || (related && relatedProgram(actual, wanted));
      const failed = facetKeys.filter((key, facetIndex) =>
        (!isEducationFacet(key) && includeLabels[key].length > 0 && !includeLabels[key].some((value) => labels[key].includes(value))) ||
        excludes[facetIndex].some((value) => labels[key].includes(value)),
      );
      const allPrograms = state.text.educationMode === "all";
      const entryMatches = (entry: (typeof educationPairs)[number], omitted?: Facet) =>
        educationFacets.every((key) => key === omitted || (allPrograms && key === "program") ||
          !includeLabels[key].length || includeLabels[key].some(value =>
            key === "level" ? matchLevel(entry.level, value) : key === "program" ? matchProgram(entry.program, value) :
            entry[key] === value));
      const educationMatches = !educationFacets.some((key) => includeLabels[key].length) ||
        (allPrograms && includeLabels.program.length
          ? includeLabels.program.every(program => eligibleEducations.some(entry => matchProgram(entry.program, program) && entryMatches(entry)))
          : eligibleEducations.some((entry) => entryMatches(entry)));
      const educationFiltered = includeLabels.level.length > 0 || includeLabels.program.length > 0 || educationQualifiers.length > 0;
      const exactEducation = eligibleEducations.filter(entry =>
        (!includeLabels.level.length || includeLabels.level.includes(entry.level)) &&
        (!includeLabels.program.length || includeLabels.program.includes(entry.program)) &&
        (!includeLabels.educationMatch.length || includeLabels.educationMatch.includes(entry.educationMatch)));
      const allExact = !allPrograms || includeLabels.program.every(program => exactEducation.some(entry => entry.program === program));
      const educationRank = !educationFiltered ? null : exactEducation.length && allExact
        ? (exactEducation.some(entry => entry.educationMatch === "exact") ? 3 : 2) : 1;
      if (educationMatches && related && educationRank === 1) score += 2;
      if (failed.length === 0 && educationMatches) matches.push({
        row, score, education: educationRank,
        profile: profileRank?.(row) ?? null,
      });
      if (failed.length > 1) return;
      for (const [i, key] of facetKeys.entries()) {
        if (failed.length === 1 && key !== failed[0]) continue;
        if (!isEducationFacet(key) && !educationMatches) continue;
        for (const label of new Set(display[key])) {
          if (isEducationFacet(key) && !eligibleEducations.some((entry) => entry[key] === normalize(label) && entryMatches(entry, key))) continue;
          counts[i].set(label, (counts[i].get(label) ?? 0) + 1);
        }
      }
    });

    const ordering = [state.sort, ...(state.sortThen ?? [])].map(value => value.split("."));
    const grouping = (row: ListingRow) => state.group === "agency" ? row.agency : state.group === "position" ? row.position :
      state.group === "province" ? row.province : state.group === "category" ? row.need_type.raw :
      state.group === "level" ? [...new Set(row.education.flatMap(entry => entry.level ? [entry.level] : []))].sort().join(" / ") || null : null;
    matches.sort((left, right) => {
      if (state.group !== "none") {
        const a = grouping(left.row);
        const b = grouping(right.row);
        const comparison = a == null ? b == null ? 0 : 1 : b == null ? -1 : collator.compare(a, b);
        if (comparison) return comparison;
      }
      for (const [sortKey, direction] of ordering) {
        const a = sortKey === "education" || sortKey === "profile" ? left[sortKey] : sortValue(left.row, sortKey);
        const b = sortKey === "education" || sortKey === "profile" ? right[sortKey] : sortValue(right.row, sortKey);
        if (a == null && b != null) return 1;
        if (b == null && a != null) return -1;
        if (a != null && b != null) {
          const result = typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a), String(b));
          if (result) return direction === "desc" ? -result : result;
        }
      }
      return left.score - right.score || collator.compare(left.row.agency ?? "", right.row.agency ?? "") ||
        collator.compare(left.row.position ?? "", right.row.position ?? "") || collator.compare(left.row.id, right.row.id);
    });
    const rows = matches.map(({ row }) => row);
    const options = Object.fromEntries(facetKeys.map((key, i) => [
      key, [...counts[i]].map(([value, count]) => ({ value, count })).sort((a, b) => collator.compare(a.value, b.value)),
    ])) as FacetOptions;
    return { rows, options };
  };
}

export function paginate<T>(rows: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  return { rows: rows.slice((current - 1) * size, current * size), count: rows.length, page: current, pages };
}







