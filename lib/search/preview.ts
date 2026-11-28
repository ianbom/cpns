import type { ListingRow } from "../data/schema";

export type ListingPreview = ReturnType<typeof listingPreview>;

export function listingPreview(row: ListingRow) {
  const {
    id, document_id, agency_id, agency, agency_short, position, placement, province, alternative_provinces, education,
    need_type, quota, compensation_min, compensation_max, registration_start, registration_end, tentative, timezone,
    verification_status, requirements_text, minimum_gpa, maximum_age, city,
  } = row;
  return {
    id, document_id, agency_id, agency, agency_short, position, placement, province, alternative_provinces, education,
    need_type, quota, compensation_min, compensation_max, registration_start, registration_end, tentative, timezone,
    verification_status, minimum_gpa, maximum_age, city,
    requirements_text: requirements_text && requirements_text.length > 440 ? `${requirements_text.slice(0, 439).trimEnd()}…` : requirements_text,
    source_references: row.source_references.map(({ document_id, file_name, page_number, section, table_title }) => (
      { document_id, file_name, page_number, section, table_title }
    )),
  };
}
