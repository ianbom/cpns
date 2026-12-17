import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { getData } from '../../lib/data/server';
import { documentSchema, vacancySchema } from '../../lib/data/schema';

const national = getData();
const data = { ...national, listing: national.pdfListing };

it('mencakup setiap ID CPNS nasional sekali dan memisahkan rincian PDF', () => {
  const { listing, agencies, statistics } = national;
  expect(statistics).toMatchObject({ agencies: 23, allocations: 28683, quota: 142954, official_quota: 154052 });
  const raw = JSON.parse(gunzipSync(readFileSync('data/sources/sscasn-2026.json.gz')).toString('utf8'));
  const quotas = new Map<string, number>(raw.rows.map((r: { id: string; jumlah: number }) => [r.id, r.jumlah]));
  expect(quotas.size).toBe(28683);
  expect(listing.every(row => row.sscasn_id && quotas.get(row.sscasn_id) === row.quota && quotas.delete(row.sscasn_id))).toBe(true);
  expect(quotas.size).toBe(0);
  expect(new Set(listing.map(row => row.id)).size).toBe(listing.length);
  expect(listing.filter(row => !row.education.length)).toHaveLength(263);
  expect(listing.every(row => row.source_references.some(ref => ref.url === statistics.source_url && ref.section === row.sscasn_id))).toBe(true);
  for (const agency of agencies) {
    const rows = listing.filter(row => row.agency_id === agency.id);
    expect(rows.reduce((sum, row) => sum + row.quota, 0)).toBe(agency.sscasn_quota);
  }
  expect(listing.filter(row => row.agency_id === 'bpkp')).toHaveLength(27);
  expect(listing.filter(row => row.agency_id === 'kemenkum' && row.position === 'PENGADMINISTRASI PERKANTORAN')
    .every(row => row.minimum_gpa === null)).toBe(true);
  expect(national.reports.issues.find(i => i.code === 'missing_sscasn_agency')?.agency_id).toBe('kemenpora');
  expect(agencies.find(a => a.id === 'kemenkes')?.sscasn_quota).toBe(12612);
});

describe('snapshot sumber CPNS', () => {
  it('covers every page and retains source-backed active leaves', () => {
    expect(data.reports.coverage).toHaveLength(data.documents.reduce((n, doc) => n + doc.total_pages, 0));
    const documents = new Map(data.documents.map(doc => [doc.id, doc]));
    expect(documents.size).toBe(data.manifest.documents);
    const leafIds = new Set(data.listing.map(row => row.id));
    expect(leafIds.size).toBe(data.listing.length);
    for (const { id, source_references } of data.listing) {
      expect(vacancySchema.safeParse(data.vacancies.find(row => row.id === id)).success).toBe(true);
      for (const ref of source_references) {
        expect(ref.page_number).toBeGreaterThan(0);
        expect(ref.page_number).toBeLessThanOrEqual(documents.get(ref.document_id)!.total_pages);
      }
    }
  });

  it('keeps reported and extracted quotas separate', () => {
    expect(national.statistics.official_quota - national.statistics.quota).toBe(11098);
    expect(national.statistics.quota).toBe(national.listing.filter(row => row.verification_status === 'verified')
      .reduce((n, row) => n + row.quota, 0));
    expect(data.reports.reconciliation.find(row => row.agency_id === 'bpkp')).toMatchObject({
      official_quota: 2_007, extracted_quota: 2_007, difference: 0,
    });
    expect(data.listing.filter(row => row.agency_id === 'bpk').reduce((n, row) => n + row.quota, 0)).toBe(952);
  });

  it('reconciles new official web and PDF allocations without counting annexes twice', () => {
    for (const [agency, quota] of [['kementan', 2364], ['kemenhut', 70000], ['kemlu', 285]] as const) {
      const rows = data.listing.filter(row => row.agency_id === agency);
      expect(rows.reduce((n, row) => n + row.quota, 0)).toBe(quota);
      expect(data.reports.reconciliation.find(row => row.agency_id === agency)).toMatchObject({
        official_quota: quota, extracted_quota: quota, difference: 0,
      });
      expect(rows.every(row => row.source_references.some(ref =>
        agency === 'kementan' ? ref.url?.startsWith('https://casn.pertanian.go.id/2026/formasi?page=') :
          ref.file_name === (agency === 'kemenhut' ? 'KEMENHUT-1.pdf' : 'KEMLU.pdf')))).toBe(true);
      if (agency === 'kementan') expect(rows).toHaveLength(1013);
    }
    expect(data.reports.reconciliation.find(row => row.agency_id === 'kemenkes')).toMatchObject({
      official_quota: 12612, extracted_quota: 0, difference: 12612,
    });
  });

  it('links BPKP appendices to one announcement and counts all placement leaves once', () => {
    const parent = data.documents.find(doc => doc.file_name === 'BPKP.pdf')!;
    const appendices = data.documents.filter(doc => doc.appendix_of === parent.id);
    expect(parent.id).toBe('doc-ff0446db590d002f39');
    expect(appendices.map(doc => [doc.file_name, doc.total_pages])).toEqual([['BPKP-1.pdf',6],['BPKP-2.pdf',35]]);
    expect(appendices.every(doc => doc.official_quota === null && doc.extracted_quota === 0)).toBe(true);
    const rows = data.listing.filter(row => row.agency_id === 'bpkp');
    expect(rows).toHaveLength(554);
    expect(new Set(rows.map(row => row.placement_id)).size).toBe(52);
    expect(rows.reduce((total, row) => total + row.quota, 0)).toBe(2_007);
    expect(rows.filter(row => row.need_type.normalized === 'disability').reduce((total, row) => total + row.quota, 0)).toBe(41);
    expect(rows.every(row => row.document_id === parent.id && appendices.every(doc =>
      row.source_references.some(ref => ref.document_id === doc.id)))).toBe(true);
    const tech = rows.filter(row => row.job_field === 'Rumpun Teknologi Informasi');
    expect(tech.reduce((total, row) => total + row.quota, 0)).toBe(225);
    expect(tech.every(row => row.education.some(q => q.level === 'D4' && q.program === 'Teknik Informatika'))).toBe(true);
    expect(tech[0]).toMatchObject({ compensation_min: 9_600_000, compensation_max: 11_500_000, minimum_gpa: 3 });
    const general = data.vacancies.find(row => row.agency_id === 'bpkp' && row.need_type?.normalized === 'general')!;
    const disability = data.vacancies.find(row => row.agency_id === 'bpkp' && row.need_type?.normalized === 'disability')!;
    expect(general.required_document_ids).toHaveLength(3);
    expect(disability.required_document_ids).toHaveLength(5);
    expect(disability.requirement_ids).toHaveLength(general.requirement_ids.length + 1);
  });

  it('counts a BSSN location and education group once per leaf', () => {
    const allocations = data.listing.filter(row => row.agency_id === 'bssn');
    expect(allocations).toHaveLength(2);
    expect(allocations.reduce((n, row) => n + row.quota, 0)).toBe(200);
    expect(new Set(allocations.map(r => r.education_group_id)).size).toBe(1);
    expect(allocations.every(r => r.alternative_locations.length === 5)).toBe(true);
    expect(allocations[0].education.some(q => q.match === 'explicit' && q.condition)).toBe(true);
  });

  it('retains need-specific documents and link-only compensation', () => {
    const general = data.vacancies.find(r => r.agency_id === 'bpk' && r.need_type?.normalized === 'general');
    const generalDocs = data.requiredDocuments.filter(d => general?.required_document_ids.includes(d.id));
    expect(generalDocs.length).toBeGreaterThan(0);
    expect(generalDocs.every(d => d.need_type == null || d.need_type === 'general')).toBe(true);
    const pay = data.compensations.find(row => row.url);
    expect(pay?.min).toBeNull();
    expect(pay?.max).toBeNull();
  });

  it('rejects negative quotas and impossible calendar dates', () => {
    const doc = data.documents[0];
    const row = data.vacancies[0];
    expect(documentSchema.safeParse({ ...doc, announcement_date: '2026-02-31' }).success).toBe(false);
    expect(vacancySchema.safeParse({ ...row, quota: -1 }).success).toBe(false);
  });
});
