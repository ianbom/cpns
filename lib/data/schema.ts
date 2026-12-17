import { z } from 'zod';

const id = z.string().min(1);
const text = z.string().nullable();
const number = z.number().nullable();
const date = z.iso.date().nullable();
const count = z.int().nonnegative();

export const statusSchema = z.enum(['verified', 'needs_review', 'unresolved']);
export const sourceSchema = z.object({
  document_id: id, file_name: id, page_number: z.int().positive().nullable(),
  section: text, table_title: text, raw_text: text,
  bbox: z.array(z.number()).nullable().optional(),
  url: z.url({ protocol: /^https$/ }).optional(),
});
export const needSchema = z.object({ raw: id, normalized: id });
export const educationMatchSchema = z.object({
  level: text, program: text, raw: id, key: id,
  match: z.enum(['exact', 'explicit']), condition: text,
});

const evidence = { id, source_references: z.array(sourceSchema).min(1) };
export const documentSchema = z.looseObject({
  issuer: id.optional(), id, file_name: id, relative_path: id, agency_id: id, number: text, title: id,
  announcement_date: date, recruitment_year: z.int().nullable(), total_pages: z.int().positive(),
  checksum: z.string().regex(/^[a-f0-9]{64}$/), pdf_url: id, official_quota: count.nullable(),
  extracted_quota: count, verification_status: statusSchema, signatory: text,
  source_url: text, extracted_at: z.iso.datetime(), revision_date: date,
  supersedes: z.array(id), duplicate_of: text, active: z.boolean(),
  appendix_of: id.nullable().optional(),
});
export const agencySchema = z.looseObject({
  sscasn_quota: count, missing_education: count,
  ...evidence, name: id, abbreviation: id, kind: text, address: text, website: text,
  recruitment_website: text, email: text, phone: text, official_quota: count.nullable(),
});
export const positionSchema = z.looseObject({
  ...evidence, name: id, raw_name: id, type: text, level: text, description: text, criteria: text,
});
export const placementSchema = z.looseObject({
  ...evidence, name: id, unit: text, region: text, island: text, province: text, city: text,
  scope: id, alternative_locations: z.array(z.string()),
});
export const qualificationSchema = z.looseObject({ ...evidence, ...educationMatchSchema.shape });
export const educationGroupSchema = z.looseObject({
  ...evidence, raw: id, qualification_ids: z.array(id).min(1), shared_quota: z.boolean(),
});
export const vacancySchema = z.looseObject({
  ...evidence, document_id: id, agency_id: id, position_id: id.nullable(), placement_id: id.nullable(),
  education_group_id: id.nullable(), official_formation_code: text, recruitment_year: z.int().nullable(),
  need_type: needSchema.nullable(), quota: count.nullable(), quota_scope: id,
  allocation_group_id: id, parent_id: text, allocation_role: z.enum(['leaf', 'subtotal', 'grand_total']),
  requirement_ids: z.array(id), required_document_ids: z.array(id), compensation_id: text,
  schedule_id: text, application_url: text, notes: z.array(z.string()), verification_status: statusSchema,
});
export const scopedSchema = z.looseObject({
  ...evidence, agency_id: id, document_id: id, position_id: text, need_type: text,
  title: id, raw_text: id, condition: text,
  structured: z.object({
    cutoffs: z.array(z.object({ test: id, minimum: count, context: text, raw: id })).optional(),
    weights: z.array(z.object({ test: id, percent: count.max(100), raw: id })).optional(),
    tenure_or_transfer: z.array(z.object({ years: count, raw: id })).optional(),
    penalties: z.array(z.object({ amount: count, currency: id, raw: id })).optional(),
  }).optional(),
});
export const compensationSchema = z.looseObject({
  ...evidence, position_id: id, min: count.nullable(), max: count.nullable(), currency: text,
  period: text, raw_text: id, url: text,
});
export const scheduleSchema = z.looseObject({
  ...evidence, agency_id: id, document_id: id, stage: id, stage_key: id,
  start_date: date, end_date: date, timezone: text, tentative: z.boolean(), raw_text: id,
});
export const listingSchema = z.looseObject({
  sscasn_id: z.uuid().optional(), recruitment_id: z.uuid().optional(), position_code: id.optional(),
  ...evidence, document_id: id, agency_id: id, agency: id, agency_short: id, agency_kind: text,
  position_id: id, position: id, position_type: text, position_level: text, job_field: text,
  placement_id: text, placement: text, placement_scope: id,
  island: text, region: text, province: text, city: text, unit: text,
  education_group_id: id, education: z.array(educationMatchSchema),
  need_type: needSchema, quota: count, verification_status: statusSchema, official_formation_code: text,
  recruitment_year: z.int().nullable(), description: text, criteria: text, additional_text: text,
  requirements_text: text, requirement_tags: z.array(z.string()),
  compensation_min: count.nullable(), compensation_max: count.nullable(), compensation_url: text,
  minimum_gpa: number, minimum_age: number, maximum_age: number, announcement_date: date,
  registration_start: date, registration_end: date, timezone: text, tentative: z.boolean(),
  application_url: text,
  alternative_locations: z.array(z.string()), alternative_provinces: z.array(z.string()),
  field_status: z.record(z.string(), z.enum(['not_available', 'not_applicable', 'unverified', 'unextractable'])),
});
const bucket = z.object({ key: id, label: id, quota: count, allocations: count });
export const statisticsSchema = z.looseObject({
  retrieved: z.iso.datetime(), source_url: z.url(), source_checksum: id, missing_education: count,
  agencies: count, documents: count, positions: count, programs: count, placements: count,
  allocations: count, quota: count, official_quota: count, pages: count, verified_pages: count,
  by_agency: z.array(bucket), by_province: z.array(bucket), by_need: z.array(bucket),
  by_level: z.array(bucket), by_position: z.array(bucket), by_program: z.array(bucket),
  by_compensation: z.array(bucket), by_registration: z.array(bucket),
});
export const manifestSchema = z.looseObject({
  schema_version: z.int().positive(), snapshot: z.string().regex(/^[a-f0-9]{24}$/), files: z.array(id),
  documents: count, pages: count, generated_at: z.iso.datetime(),
});
export const coverageSchema = z.looseObject({
  document_id: id, file_name: id, page_number: z.int().positive(), sections: z.array(id),
  text_method: id, table_count: count, image_count: count, verification_status: statusSchema,
});
export const issueSchema = z.looseObject({
  id, document_id: id, agency_id: id, code: id, message: id, verification_status: statusSchema,
  source_references: z.array(sourceSchema),
});
export const reconciliationSchema = z.looseObject({
  document_id: id, agency_id: id, official_quota: count.nullable(), extracted_quota: count,
  difference: z.int().nullable(), status: statusSchema, by_need: z.array(bucket),
});

export const dataSchemas = {
  'documents.json': z.array(documentSchema), 'agencies.json': z.array(agencySchema),
  'positions.json': z.array(positionSchema), 'education-qualifications.json': z.array(qualificationSchema),
  'education-groups.json': z.array(educationGroupSchema), 'placements.json': z.array(placementSchema),
  'vacancies.json': z.array(vacancySchema), 'requirements.json': z.array(scopedSchema),
  'required-documents.json': z.array(scopedSchema), 'selection-stages.json': z.array(scopedSchema),
  'selection-rules.json': z.array(scopedSchema), 'schedules.json': z.array(scheduleSchema),
  'compensations.json': z.array(compensationSchema), 'additional-information.json': z.array(scopedSchema),
  'statistics.json': statisticsSchema, 'search-index.json': z.array(listingSchema), 'manifest.json': manifestSchema,
};
export type SourceReference = z.infer<typeof sourceSchema>;
export type ListingRow = z.infer<typeof listingSchema>;
export type DocumentRecord = z.infer<typeof documentSchema>;
export type Agency = z.infer<typeof agencySchema>;
export type Vacancy = z.infer<typeof vacancySchema>;
export type Schedule = z.infer<typeof scheduleSchema>;
export type Statistics = z.infer<typeof statisticsSchema>;
export type ScopedRecord = z.infer<typeof scopedSchema>;
export type Placement = z.infer<typeof placementSchema>;
export type Position = z.infer<typeof positionSchema>;
export type Compensation = z.infer<typeof compensationSchema>;
export type ValidationIssue = z.infer<typeof issueSchema>;
