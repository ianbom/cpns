import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { z } from 'zod';
import { coverageSchema, dataSchemas, issueSchema, manifestSchema, reconciliationSchema } from './schema';

const generated = join(process.cwd(), 'data', 'generated');
const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
let cached: { snapshot: string; data: ReturnType<typeof load> } | undefined;

function load(manifest: z.infer<typeof manifestSchema>) {
  const root = join(generated, 'snapshots', manifest.snapshot);
  const file = <F extends keyof typeof dataSchemas>(name: F): z.infer<(typeof dataSchemas)[F]> =>
    dataSchemas[name].parse(read(join(root, name))) as z.infer<(typeof dataSchemas)[F]>;
  const compressed = readFileSync(join(root, 'national.json.gz'));
  const listing = dataSchemas['search-index.json'].parse(JSON.parse(gunzipSync(compressed).toString('utf8')));
  return {
    manifest, compressed, listing, documents: file('documents.json'), agencies: file('agencies.json'),
    positions: file('positions.json'), educationQualifications: file('education-qualifications.json'),
    educationGroups: file('education-groups.json'), placements: file('placements.json'),
    vacancies: file('vacancies.json'), requirements: file('requirements.json'),
    requiredDocuments: file('required-documents.json'), selectionStages: file('selection-stages.json'),
    selectionRules: file('selection-rules.json'), schedules: file('schedules.json'),
    compensations: file('compensations.json'), additionalInformation: file('additional-information.json'),
    statistics: file('statistics.json'), pdfListing: file('search-index.json'),
    reports: {
      coverage: z.array(coverageSchema).parse(read(join(root, 'reports', 'page-coverage.json'))),
      reconciliation: z.array(reconciliationSchema).parse(read(join(root, 'reports', 'quota-reconciliation.json'))),
      issues: z.array(issueSchema).parse(read(join(root, 'reports', 'unresolved-issues.json'))),
    },
  };
}
export function getData() {
  const manifest = manifestSchema.parse(read(join(generated, 'manifest.json')));
  if (cached?.snapshot !== manifest.snapshot) {
    cached = { snapshot: manifest.snapshot, data: load(manifest) };
  }
  return cached.data;
}
