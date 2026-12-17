export function pdfArchive(params: URLSearchParams) {
  return params.getAll("document").some(name => /^(BPKP(?:-1|-2)?|BPK)\.pdf$/i.test(name));
}

export const facets = {
  agency: "Instansi",
  agencyKind: "Jenis instansi",
  document: "Dokumen pengumuman",
  position: "Jabatan",
  type: "Jenis jabatan",
  positionLevel: "Tingkat jabatan",
  field: "Bidang",
  scope: "Cakupan penempatan",
  island: "Pulau",
  region: "Wilayah",
  province: "Provinsi",
  city: "Kabupaten/kota",
  unit: "Unit penempatan",
  level: "Jenjang",
  program: "Program studi",
  category: "Jenis kebutuhan",
  educationMatch: "Kecocokan pendidikan",
  requirementTag: "Persyaratan tercantum",
  status: "Status verifikasi",
  incomeInfo: "Informasi penghasilan",
  incomeRange: "Rentang penghasilan sumber",
  descriptionInfo: "Deskripsi pekerjaan",
} as const;
export const facetKeys = Object.keys(facets) as (keyof typeof facets)[];
export type Facet = keyof typeof facets;

export const sorts = {
  "relevance": "Relevansi",
  "position.asc": "Jabatan A–Z",
  "position.desc": "Jabatan Z–A",
  "agency.asc": "Instansi A–Z",
  "agency.desc": "Instansi Z–A",
  "quota.desc": "Kuota terbesar",
  "quota.asc": "Kuota terkecil",
  "compensation.desc": "Penghasilan tertinggi",
  "compensation.asc": "Penghasilan terendah",
  "incomeMin.desc": "Batas bawah penghasilan tertinggi",
  "incomeMin.asc": "Batas bawah penghasilan terendah",
  "gpa.asc": "IPK minimum terendah",
  "gpa.desc": "IPK minimum tertinggi",
  "age.desc": "Batas usia tertinggi",
  "age.asc": "Batas usia terendah",
  "announced.desc": "Pengumuman terbaru",
  "announced.asc": "Pengumuman terlama",
  "placement.asc": "Penempatan A–Z",
  "placement.desc": "Penempatan Z–A",
  "status.asc": "Status dengan verifikasi tertinggi",
  "status.desc": "Status yang perlu ditinjau",
  "coverage.desc": "Informasi terlengkap",
  "coverage.asc": "Informasi paling terbatas",
  "education.desc": "Kecocokan pendidikan tertinggi",
  "education.asc": "Kecocokan pendidikan terendah",
  "profile.desc": "Kecocokan profil tertinggi",
  "profile.asc": "Kecocokan profil terendah",
  "deadline.asc": "Tenggat terdekat",
  "deadline.desc": "Tenggat terjauh",
} as const;
export type Sort = keyof typeof sorts;
export const groups = { none: "Tanpa grup", agency: "Instansi", position: "Jabatan", province: "Provinsi",
  level: "Jenjang pendidikan", category: "Jenis kebutuhan" } as const;
export type Group = keyof typeof groups;

export const numericFilters = {
  quotaMin: "Kuota minimum",
  quotaMax: "Kuota maksimum",
  incomeMin: "Penghasilan minimum",
  incomeMax: "Penghasilan maksimum",
  gpa: "IPK pelamar",
  gpaMin: "Batas bawah IPK yang disyaratkan",
  gpaMax: "Batas atas IPK yang disyaratkan",
  age: "Usia pelamar",
  year: "Tahun pengadaan",
} as const;
export const textFilters = {
  requirement: "Kata dalam persyaratan",
  deadlineAfter: "Tenggat mulai",
  deadlineBefore: "Tenggat sampai",
  schedule: "Jadwal",
  registration: "Status pendaftaran",
  educationMode: "Gabungan program studi",
  relatedEducation: "Sertakan pendidikan terkait",
} as const;
export const numericKeys = Object.keys(numericFilters) as (keyof typeof numericFilters)[];
export const registrationStates = {
  scheduled: "Belum dibuka", open: "Sedang dibuka", closing: "Segera tutup",
  closed: "Sudah tutup", unknown: "Belum diketahui",
} as const;
export type RegistrationState = keyof typeof registrationStates;

export const textKeys = Object.keys(textFilters) as (keyof typeof textFilters)[];

export interface SearchState {
  q: string;
  include: Partial<Record<Facet, string[]>>;
  exclude: Partial<Record<Facet, string[]>>;
  sort: Sort;
  sortThen?: Sort[];
  group: Group;
  numeric: Partial<Record<keyof typeof numericFilters, number>>;
  text: Partial<Record<keyof typeof textFilters, string>>;
  page: number;
  size: number;
}

export function parseSearch(params: URLSearchParams): SearchState {
  const include: SearchState["include"] = {};
  const exclude: SearchState["exclude"] = {};
  for (const key of facetKeys) {
    const values = params.getAll(key).map((value) => value.trim()).filter(Boolean);
    const omitted = params.getAll(`omit_${key}`).map((value) => value.trim()).filter(Boolean);
    if (values.length) include[key] = [...new Set(values)].slice(0, 100).sort();
    if (omitted.length) exclude[key] = [...new Set(omitted)].slice(0, 100).sort();
  }
  const numeric: SearchState["numeric"] = {};
  const searchText: SearchState["text"] = {};
  for (const key of numericKeys) {
    const value = params.get(key)?.trim();
    if (value && Number.isFinite(Number(value)) && Number(value) >= 0) numeric[key] = Number(value);
  }
  for (const key of textKeys) {
    const value = params.get(key)?.trim();
    if (!value) continue;
    if (key === "registration" && !Object.hasOwn(registrationStates, value)) continue;
    if (key === "schedule" && !["tentative", "dated", "unknown"].includes(value)) continue;
    if (key === "educationMode" && value !== "all") continue;
    if (key === "relatedEducation" && value !== "include") continue;
    if ((key === "deadlineAfter" || key === "deadlineBefore") && !/^\d{4}-\d{2}-\d{2}$/.test(value)) continue;
    searchText[key] = value.slice(0, 240);
  }
  const sort = params.get("sort");
  const sortThen = params.getAll("sortThen").filter((value): value is Sort =>
    value !== "relevance" && value !== sort && Object.hasOwn(sorts, value));
  const group = params.get("group");
  const page = Number(params.get("page"));
  const size = Number(params.get("size"));
  return {
    q: (params.get("q") ?? "").slice(0, 300).trim(),
    include, exclude, numeric, text: searchText,
    sort: sort && Object.hasOwn(sorts, sort) ? sort as Sort : "relevance",
    sortThen: [...new Set(sortThen)].slice(0, 3),
    group: group && Object.hasOwn(groups, group) ? group as Group : "none",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    size: [10, 25, 50, 100].includes(size) ? size : 25,
  };
}


export function searchParams(state: SearchState) {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  for (const key of facetKeys) {
    (state.include[key] ?? []).forEach((value) => params.append(key, value));
    (state.exclude[key] ?? []).forEach((value) => params.append(`omit_${key}`, value));
  }
  for (const key of numericKeys) {
    const value = state.numeric[key];
    if (value !== undefined) params.set(key, String(value));
  }
  for (const key of textKeys) {
    const value = state.text[key];
    if (value) params.set(key, value);
  }
  if (state.sort !== "relevance") params.set("sort", state.sort);
  for (const value of state.sortThen ?? []) params.append("sortThen", value);
  if (state.group !== "none") params.set("group", state.group);
  if (state.page !== 1) params.set("page", String(state.page));
  if (state.size !== 25) params.set("size", String(state.size));
  return params;
}



