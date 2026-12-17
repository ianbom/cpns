import type { ListingRow } from "../data/schema";

export async function loadListings(archive = false, signal?: AbortSignal): Promise<ListingRow[]> {
  const response = await fetch(archive ? "/api/formasi?all=1&archive=1" : "/api/formasi?all=1&format=gzip", { signal });
  if (!response.ok || !response.body) throw new Error("Gagal memuat formasi");
  if (archive) return response.json();
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).json();
}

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
    source_references: row.source_references.map(({ document_id, file_name, page_number, section, table_title, url }) => (
      { document_id, file_name, page_number, section, table_title, url }
    )),
  };
}
