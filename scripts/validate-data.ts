import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { z } from 'zod';
import { coverageSchema, dataSchemas, issueSchema, reconciliationSchema } from '../lib/data/schema';

const root = resolve(process.argv[2] ?? 'data/generated');
const read = (name: string): unknown => JSON.parse(readFileSync(join(root, name), 'utf8'));
const load = <N extends keyof typeof dataSchemas>(name: N) =>
  dataSchemas[name].parse(read(name)) as z.infer<(typeof dataSchemas)[N]>;
const catalogs = {
  documents: load('documents.json'), agencies: load('agencies.json'), positions: load('positions.json'),
  quals: load('education-qualifications.json'), groups: load('education-groups.json'), placements: load('placements.json'),
  allocations: load('vacancies.json'), requirements: load('requirements.json'), forms: load('required-documents.json'),
  selection: load('selection-stages.json'), rules: load('selection-rules.json'), schedules: load('schedules.json'),
  pay: load('compensations.json'), other: load('additional-information.json'), listing: load('search-index.json'),
};
const stats = load('statistics.json');
const manifest = load('manifest.json');
const coverage = z.array(coverageSchema).parse(read('reports/page-coverage.json'));
const reconciliation = z.array(reconciliationSchema).parse(read('reports/quota-reconciliation.json'));
const issues = z.array(issueSchema).parse(read('reports/unresolved-issues.json'));
const knownIds = new Map<string, Set<string>>();
function requireValue(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
for (const [key, rows] of Object.entries(catalogs)) {
  const ids = new Set(rows.map(row => row.id));
  requireValue(ids.size === rows.length, 'ID ganda di ' + key);
  knownIds.set(key, ids);
}
function verifyRef(catalog: keyof typeof catalogs, id: string | null, source: string) {
  requireValue(id === null || knownIds.get(catalog)?.has(id), source + ' referensi rusak ' + catalog + ': ' + id);
}
const docs = new Map(catalogs.documents.map(document => [document.id, document]));
for (const doc of catalogs.documents) {
  if (doc.issuer) requireValue(doc.agency_id === 'bkn' && doc.official_quota === null, 'Penerbit surat salah');
  verifyRef('documents', doc.duplicate_of, doc.id);
  for (const id of doc.supersedes) verifyRef('documents', id, doc.id);
  if (doc.appendix_of) {
    const parent = docs.get(doc.appendix_of);
    requireValue(parent && parent.id !== doc.id && !parent.appendix_of && parent.agency_id === doc.agency_id &&
      parent.number === doc.number && parent.announcement_date === doc.announcement_date &&
      doc.official_quota === null && doc.extracted_quota === 0,
      'Relasi lampiran atau kuota tidak valid ' + doc.id);
  }
}
for (const rows of Object.values(catalogs)) {
  for (const row of rows) {
    if ('document_id' in row && typeof row.document_id === 'string') verifyRef('documents', row.document_id, row.id);
    if ('agency_id' in row && typeof row.agency_id === 'string' && !(rows === catalogs.documents && 'issuer' in row)) verifyRef('agencies', row.agency_id, row.id);
    if (!('source_references' in row) || !Array.isArray(row.source_references)) continue;
    for (const ref of row.source_references) {
      const document = docs.get(ref.document_id);
      if (ref.page_number == null) {
        requireValue(ref.url === 'https://sscasn.bkn.go.id/daftar-formasi', 'Sumber SSCASN tidak sah');
        continue;
      }
      requireValue(document && ref.file_name === document.file_name && ref.page_number <= document.total_pages,
        row.id + ' memiliki halaman sumber tidak sah');
    }
  }
}
for (const group of catalogs.groups) for (const id of group.qualification_ids) verifyRef('quals', id, group.id);
for (const pay of catalogs.pay) verifyRef('positions', pay.position_id, pay.id);
for (const row of [...catalogs.requirements, ...catalogs.forms, ...catalogs.selection, ...catalogs.rules, ...catalogs.other]) {
  verifyRef('positions', row.position_id, row.id);
}
const allocationMap = new Map(catalogs.allocations.map(row => [row.id, row]));
for (const row of catalogs.allocations) {
  verifyRef('positions', row.position_id, row.id);
  verifyRef('placements', row.placement_id, row.id);
  verifyRef('groups', row.education_group_id, row.id);
  verifyRef('allocations', row.parent_id, row.id);
  verifyRef('pay', row.compensation_id, row.id);
  verifyRef('schedules', row.schedule_id, row.id);
  for (const id of row.requirement_ids) verifyRef('requirements', id, row.id);
  for (const id of row.required_document_ids) verifyRef('forms', id, row.id);
  const ancestors = new Set([row.id]);
  let parent = row.parent_id;
  while (parent !== null) {
    requireValue(!ancestors.has(parent), 'Siklus alokasi ' + row.id);
    ancestors.add(parent);
    const linked = allocationMap.get(parent);
    requireValue(linked && linked.document_id === row.document_id && linked.allocation_role !== 'leaf',
      'Induk alokasi salah ' + row.id);
    parent = linked.parent_id;
  }
}
const seenPages = new Set<string>();
for (const page of coverage) {
  const doc = docs.get(page.document_id);
  const id = page.document_id + ':' + page.page_number;
  requireValue(doc && !seenPages.has(id) && page.page_number <= doc.total_pages, 'Coverage invalid ' + id);
  seenPages.add(id);
}
requireValue(coverage.length === catalogs.documents.reduce((total, row) => total + row.total_pages, 0), 'Coverage belum lengkap');
requireValue(coverage.length === manifest.pages && docs.size === manifest.documents, 'Manifest tidak cocok dengan data');
const queues = new Map<string, number>();
let quota = 0;
let leaves = 0;
for (const row of catalogs.listing) {
  const source = allocationMap.get(row.id);
  requireValue(source && docs.get(source.document_id)?.active && source.allocation_role === 'leaf' &&
    source.quota === row.quota && row.quota > 0,
    'Listing tidak cocok dengan leaf ' + row.id);
  if (row.verification_status === 'verified') {
    quota += row.quota;
    leaves++;
    queues.set(row.document_id, (queues.get(row.document_id) ?? 0) + row.quota);
  }
}
const national = dataSchemas['search-index.json'].parse(JSON.parse(
  gunzipSync(readFileSync(join(root, 'national.json.gz'))).toString('utf8')));
const ids = new Set<string>();
const sources = new Set<string>();
for (const row of national) {
  requireValue(row.sscasn_id && !sources.has(row.sscasn_id) && !ids.has(row.id), 'ID SSCASN ganda atau kosong');
  ids.add(row.id);
  sources.add(row.sscasn_id);
  verifyRef('agencies', row.agency_id, row.id);
  requireValue(row.verification_status === 'verified' && row.quota > 0 && row.recruitment_year === 2026 &&
    row.source_references.some(ref => ref.section === row.sscasn_id && ref.url === stats.source_url),
    'Alokasi nasional tidak sah ' + row.id);
  for (const ref of row.source_references) {
    const doc = docs.get(ref.document_id);
    if (ref.page_number != null) requireValue(doc?.active && doc.agency_id === row.agency_id &&
      doc.file_name === ref.file_name && ref.page_number <= doc.total_pages, 'Halaman tidak sah ' + row.id);
  }
}
for (const agency of catalogs.agencies) {
  const group = national.filter(row => row.agency_id === agency.id);
  requireValue(group.reduce((n, row) => n + row.quota, 0) === agency.sscasn_quota &&
    group.filter(row => !row.education.length).length === agency.missing_education, 'Selisih ' + agency.id);
}
requireValue(stats.quota === national.reduce((n, row) => n + row.quota, 0) &&
  stats.allocations === national.length && stats.agencies === catalogs.agencies.length, 'Agregat nasional tidak cocok');
for (const row of reconciliation) {
  requireValue((queues.get(row.document_id) ?? 0) === row.extracted_quota, 'Rekonsiliasi leaf tidak cocok');
  requireValue(row.official_quota === null || row.official_quota - row.extracted_quota === row.difference, 'Selisih salah');
}
const schemaDir = resolve('data/schemas');
if (!existsSync(schemaDir)) mkdirSync(schemaDir, {recursive:true});
for (const [name, schema] of Object.entries(dataSchemas)) {
  writeFileSync(join(schemaDir, name.replace('.json', '.schema.json')), JSON.stringify(z.toJSONSchema(schema), null, 2) + '\n');
}
console.log('Validasi lulus', {documents: docs.size, coverage: coverage.length, pdfLeaves: leaves, pdfQuota: quota, national: national.length, quota: stats.quota, issues: issues.length});
