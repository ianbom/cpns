import type { ListingRow } from "@/lib/data/schema";
import { relatedLevel, relatedProgram } from "@/lib/data/education";
import type { Profile } from "./store";

export type ProfileRow = Pick<ListingRow, "id" | "position" | "agency" | "agency_id" | "agency_short" | "education" | "province" | "city" | "placement" | "alternative_provinces" | "need_type" | "minimum_age" | "maximum_age" | "minimum_gpa" | "compensation_min" | "compensation_max" | "field_status">;
export type ProfileIndex = {
  next: string | null;
  qualifications: ProfileRow["education"][];
  rows: (Omit<ProfileRow, "education" | "field_status"> & { education: number; gpaNotApplicable?: true })[];
};
const same = (a: string, b: string | null) => !!b && a.trim().toLocaleLowerCase("id") === b.trim().toLocaleLowerCase("id");
const amount = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const validNumber = (value: string) => value.trim() && Number.isFinite(Number(value));

export function assessProfile(row: ProfileRow, profile: Profile) {
  const reasons: string[] = [];
  const unconfirmed: string[] = [];
  if (profile.level || profile.program || profile.education) {
    const match = row.education.find((item) => (
      profile.level || profile.program
        ? (!profile.level || same(profile.level, item.level)) && (!profile.program || same(profile.program, item.program))
        : [item.key, item.raw, item.level].some((value) => same(profile.education, value))
    ));
    const similar = !match && profile.relatedEducation && (profile.level || profile.program) &&
      row.education.find(item =>
        (!profile.level || same(profile.level, item.level) || (item.level && relatedLevel(profile.level, item.level))) &&
        (!profile.program || same(profile.program, item.program) || (item.program && relatedProgram(profile.program, item.program))));
    if (!match && !similar && row.education.length) return null;
    if (match) {
      reasons.push(`${match.match === "explicit" ? "Diterima berdasarkan ketentuan tertulis" : "Sesuai kualifikasi pendidikan"} · ${match.raw}`);
      if (match.condition) unconfirmed.push(match.condition);
    } else if (similar) unconfirmed.push(`Perlu verifikasi pendidikan · ${similar.raw}`);
    else unconfirmed.push("Informasi pendidikan tidak tersedia");
  }
  if (validNumber(profile.age)) {
    const age = Number(profile.age);
    if ((row.minimum_age != null && age < row.minimum_age) || (row.maximum_age != null && age > row.maximum_age)) return null;
    if (row.minimum_age != null && row.maximum_age != null) reasons.push(`Usia sesuai batas ${row.minimum_age}–${row.maximum_age} tahun`);
    else unconfirmed.push("Batas usia belum tercatat lengkap");
  }
  if (validNumber(profile.gpa)) {
    if (row.minimum_gpa != null && Number(profile.gpa) < row.minimum_gpa) return null;
    if (row.minimum_gpa != null) reasons.push(`IPK memenuhi ambang ${row.minimum_gpa}`);
    else if (row.field_status.minimum_gpa === "not_applicable") reasons.push("Syarat IPK tidak berlaku");
    else unconfirmed.push("Ambang IPK belum tercatat");
  }
  if (profile.location) {
    if ([row.province, row.city, row.placement].some((value) => same(profile.location, value))) reasons.push(`Lokasi: ${profile.location}`);
    else if (row.alternative_provinces.some((value) => same(profile.location, value))) unconfirmed.push(`Lokasi alternatif: ${profile.location}`);
    else if (row.province || row.alternative_provinces.length) return null;
    else unconfirmed.push("Provinsi belum tercatat");
  }
  if (profile.category) {
    if (![row.need_type.raw, row.need_type.normalized].some((value) => same(profile.category, value))) return null;
    reasons.push(`Jenis kebutuhan: ${row.need_type.raw}`);
  }
  if (profile.agency) {
    if (![row.agency_id, row.agency, row.agency_short].some((value) => same(profile.agency, value))) return null;
    reasons.push(`Instansi: ${row.agency}`);
  }
  if (validNumber(profile.minimumCompensation)) {
    const target = Number(profile.minimumCompensation);
    if (row.compensation_max != null && row.compensation_max < target) return null;
    if (row.compensation_min != null && row.compensation_min >= target) reasons.push(`Penghasilan minimum tercatat: ${amount.format(row.compensation_min)}`);
    else if (row.compensation_max != null) unconfirmed.push(`Batas atas penghasilan mencapai ${amount.format(row.compensation_max)}; periksa kisarannya`);
    else unconfirmed.push("Batas atas penghasilan belum tercatat");
  }
  return { reasons, unconfirmed };
}
