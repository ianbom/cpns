import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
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
  verifyRef('agencies', doc.agency_id, doc.id);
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
    if ('agency_id' in row && typeof row.agency_id === 'string') verifyRef('agencies', row.agency_id, row.id);
    if (!('source_references' in row) || !Array.isArray(row.source_references)) continue;
    for (const ref of row.source_references) {
      const document = docs.get(ref.document_id);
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
requireValue(stats.quota === quota && stats.allocations === leaves, 'Agregat kuota tidak cocok');
for (const row of reconciliation) {
  requireValue((queues.get(row.document_id) ?? 0) === row.extracted_quota, 'Rekonsiliasi leaf tidak cocok');
  requireValue(row.official_quota === null || row.official_quota - row.extracted_quota === row.difference, 'Selisih salah');
}
const schemaDir = resolve('data/schemas');
if (!existsSync(schemaDir)) mkdirSync(schemaDir, {recursive:true});
for (const [name, schema] of Object.entries(dataSchemas)) {
  writeFileSync(join(schemaDir, name.replace('.json', '.schema.json')), JSON.stringify(z.toJSONSchema(schema), null, 2) + '\n');
}
console.log('Validasi lulus', {documents: docs.size, coverage: coverage.length, leaves, quota, issues: issues.length});
