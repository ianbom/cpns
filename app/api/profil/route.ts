import { getData } from "@/lib/data/server";
import type { ProfileIndex } from "@/lib/local/profile-match";

export function GET(request: Request) {
  const { listing, manifest } = getData();
  const params = new URL(request.url).searchParams;
  const offset = Number(params.get("offset") ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset >= listing.length) return new Response(null, { status: 400 });
  if (params.has("snapshot") && params.get("snapshot") !== manifest.snapshot) return new Response(null, { status: 409 });
  const end = offset + 2500;
  const qualifications: ProfileIndex["qualifications"] = [];
  const indexes = new Map<string, number>();
  const rows = listing.slice(offset, end).map((row): ProfileIndex["rows"][number] => {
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
  const next = end < listing.length ? `/api/profil?offset=${end}&snapshot=${manifest.snapshot}` : null;
  return Response.json({ qualifications, rows, next } satisfies ProfileIndex, {
    headers: { "Cache-Control": "public, max-age=300" },
  });
}
