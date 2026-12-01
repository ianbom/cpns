import { getData } from "@/lib/data/server";
import type { ProfileIndex } from "@/lib/local/profile-match";

export function GET() {
  const qualifications: ProfileIndex["qualifications"] = [];
  const indexes = new Map<string, number>();
  const rows = getData().listing.map((row): ProfileIndex["rows"][number] => {
    const { id, position, agency, agency_id, agency_short, education, province, city, placement,
      alternative_provinces, need_type, minimum_age, maximum_age, minimum_gpa, compensation_min,
      compensation_max, field_status } = row;
    const key = JSON.stringify(education);
    let index = indexes.get(key);
    if (index === undefined) {
      index = qualifications.length;
      indexes.set(key, index);
      qualifications.push(education);
    }
    return { id, position, agency, agency_id, agency_short, education: index, province, city, placement,
      alternative_provinces, need_type, minimum_age, maximum_age, minimum_gpa, compensation_min,
      compensation_max, gpaNotApplicable: field_status.minimum_gpa === "not_applicable" ? true : undefined };
  });
  return Response.json({ qualifications, rows } satisfies ProfileIndex, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
