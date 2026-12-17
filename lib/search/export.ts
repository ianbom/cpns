import type { ListingRow } from "../data/schema";

type Format = "csv" | "xlsx" | "json";
type Extras = Record<string, { notes: string; group: string; priority: string }>;

export function csvCell(value: string | number | null | undefined) {
  let text = String(value ?? "");
  if (typeof value === "string" && (/^\s*[=+@-]/u.test(text) || /^[\t\r\n]/u.test(text))) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function exportRecord(row: ListingRow, extras?: Extras) {
  return {
    "ID": row.id,
    "ID SSCASN": row.sscasn_id,
    "Kode jabatan": row.position_code,
    "Kode formasi": row.official_formation_code,
    "Tahun": row.recruitment_year,
    "Instansi": row.agency,
    "Jabatan": row.position,
    "Jenis jabatan": row.position_type,
    "Tingkat jabatan": row.position_level,
    "Bidang": row.job_field,
    "Penempatan": row.placement,
    "Provinsi": row.province,
    "Kabupaten/kota": row.city,
    "Unit": row.unit,
    "Provinsi alternatif": row.alternative_provinces?.join("; "),
    "Lokasi alternatif": row.alternative_locations?.join("; "),
    "Pendidikan": row.education.map(({ raw, condition }) => [raw, condition].filter(Boolean).join(" — ")).join("\n"),
    "Kebutuhan": row.need_type.raw,
    "Kuota": row.quota,
    "Penghasilan minimum": row.compensation_min,
    "Penghasilan maksimum": row.compensation_max,
    "Deskripsi": row.description,
    "Kriteria": row.criteria,
    "Persyaratan": row.requirements_text,
    "Informasi tambahan": row.additional_text,
    "IPK minimum": row.minimum_gpa,
    "Usia minimum": row.minimum_age,
    "Usia maksimum": row.maximum_age,
    "Mulai pendaftaran": row.registration_start,
    "Akhir pendaftaran": row.registration_end,
    "Zona waktu": row.timezone,
    "Verifikasi": row.verification_status,
    "Sumber": row.source_references.map((ref) => [ref.file_name, ref.page_number == null ? "" : `hal. ${ref.page_number}`, ref.section, ref.table_title, ref.url].filter(Boolean).join(" · ")).join("\n"),
    "Teks sumber": row.source_references.map((ref) => ref.raw_text).filter(Boolean).join("\n"),
    ...(extras ? {
      "Catatan pribadi": extras[row.id]?.notes,
      "Grup pribadi": extras[row.id]?.group,
      "Prioritas pribadi": extras[row.id]?.priority,
    } : {}),
  };
}

export async function downloadListings(rows: ListingRow[], format: Format, extras?: Extras) {
  if (!rows.length) return;
  let blob: Blob;
  if (format === "json") {
    const data = rows.map((row) => extras ? { ...row, bookmark: extras[row.id] } : row);
    blob = new Blob([JSON.stringify(data)], { type: "application/json;charset=utf-8" });
  } else {
    const records = rows.map((row) => exportRecord(row, extras));
    const headers = Object.keys(records[0]);
    const values = records.map((row) => Object.values(row).map((value) => Array.isArray(value) ? value.join("\n") : value));
    if (format === "csv") {
      const content = [headers, ...values].map((row) => row.map(csvCell).join(",")).join("\r\n");
      blob = new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" });
    } else {
      const { default: ExcelJS } = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Formasi", { views: [{ state: "frozen", ySplit: 1 }] });
      sheet.addRows([headers, ...values]);
      sheet.getRow(1).font = { bold: true };
      sheet.columns.forEach((column) => { column.width = 24; });
      sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
      const buffer = await workbook.xlsx.writeBuffer();
      blob = new Blob([new Uint8Array(buffer)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `formasi-cpns.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

