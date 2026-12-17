import Link from "next/link";
import { getData } from "@/lib/data/server";
import { actionClass, date, Empty, Facts, fieldClass, Heading, linkClass, number, Panel } from "@/components/support/ui";
import { documentHref, Sources, statusLabel } from "@/components/support/sources";

type Query = { dokumen?: string; status?: string; halaman?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { documents, reports, manifest, listing, statistics, agencies, pdfListing } = getData();
  const query = await searchParams;
  const document = documents.find((item) => item.id === query.dokumen);
  const documentId = document?.id ?? "";
  const state = typeof query.status === "string" && Object.hasOwn(statusLabel, query.status) ? query.status : "";
  const docNames = new Map(documents.map((item) => [item.id, item.file_name]));
  const matches = (item: { document_id: string }) => !documentId || item.document_id === documentId;
  const issues = reports.issues.filter((item) => matches(item) && (!state || item.verification_status === state));
  const pages = reports.coverage.filter((item) => matches(item) && (!state || item.verification_status === state));
  const tallies = reports.reconciliation.filter(matches);
  const allocations = documentId ? pdfListing.filter(matches) : listing;
  const availability = (count: number) => `${number(count)} / ${number(allocations.length)} formasi`;
  const size = 30;
  const total = Math.max(1, Math.ceil(pages.length / size));
  const current = Math.max(1, Math.min(total, Math.floor(Number(query.halaman)) || 1));
  const move = (page: number) => `/kualitas-data?${new URLSearchParams({ dokumen: documentId, status: state, halaman: String(page) })}#cakupan`;

  return <div className="page-content">
    <Heading title="Kualitas data" description="Periksa rekonsiliasi kuota, cakupan halaman, dan temuan yang masih memerlukan peninjauan." />
    <Panel title="Seleksi CASN Nasional 2026 · CPNS">
      <Facts rows={[
        ["Tanggal pengambilan", date(statistics.retrieved)],
        ["Instansi dalam surat BKN", number(24)], ["Instansi di SSCASN", number(agencies.length)], ["Formasi unik", number(listing.length)],
        ["Kuota diumumkan BKN", number(statistics.official_quota)], ["Kuota terverifikasi SSCASN", number(statistics.quota)],
        ["Selisih belum terjelaskan", number(statistics.official_quota - statistics.quota)],
        ["Tanpa rincian pendidikan di SSCASN", number(statistics.missing_education)],
      ]} />
      <p className="text-sm">Selisih antara <a className={linkClass} href="https://www.bkn.go.id/dimulai-27-november-bkn-siapkan-proses-pendaftaran-casn-2026-2027-yang-lebih-sederhana-mudah-dan-transparan/">pengumuman BKN</a> dan <a className={linkClass} href={statistics.source_url}>daftar SSCASN</a> belum dapat dikaitkan dengan instansi tertentu. Rincian PDF diperiksa terpisah agar kuota tidak dihitung dua kali.</p>
      <details><summary className="cursor-pointer text-sm">Rincian per instansi</summary>
        <ul>{agencies.map(a => <li key={a.id} className="flex justify-between gap-3 border-b py-2 text-sm">
          <Link className={linkClass} href={`/instansi/${a.id}`}>{a.name}</Link><span>{number(a.sscasn_quota)}</span>
        </li>)}</ul>
      </details>
    </Panel>
    <Panel title="Ringkasan pemeriksaan PDF">
      <Facts rows={[
        ["Dokumen", number(documents.length)], ["Halaman tercatat", number(reports.coverage.length)],
        ["Halaman terverifikasi", number(reports.coverage.filter((item) => item.verification_status === "verified").length)],
        ["Temuan", number(reports.issues.length)], ["Ekstraksi terakhir", date(manifest.generated_at)],
      ]} />
    </Panel>
    <form className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Dokumen<select name="dokumen" className={fieldClass} defaultValue={documentId}>
        <option value="">Semua dokumen</option>{documents.map((item) => <option value={item.id} key={item.id}>{item.file_name}</option>)}
      </select></label>
      <label className="grid gap-1 text-sm">Status halaman dan temuan<select name="status" className={fieldClass} defaultValue={state}>
        <option value="">Semua status</option>{Object.entries(statusLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <button type="submit" className={actionClass}>Terapkan</button>
    </form>
    <Panel title="Cakupan atribut formasi">
      <Facts rows={[
        ["Pendidikan", availability(allocations.filter((row) => row.education.length > 0).length)],
        ["Provinsi utama atau alternatif", availability(allocations.filter((row) => row.province || row.alternative_provinces.length).length)],
        ["Batas usia tercatat lengkap", availability(allocations.filter((row) => row.minimum_age != null && row.maximum_age != null).length)],
        ["Ambang IPK tercatat", availability(allocations.filter((row) => row.minimum_gpa != null).length)],
        ["Syarat IPK tidak berlaku", availability(allocations.filter((row) => row.field_status.minimum_gpa === "not_applicable").length)],
        ["Penghasilan dengan nominal", availability(allocations.filter((row) => row.compensation_min != null || row.compensation_max != null).length)],
        ["Penghasilan dengan tautan rujukan", availability(allocations.filter((row) => row.compensation_url).length)],
        ["Periode pendaftaran tercatat lengkap", availability(allocations.filter((row) => row.registration_start && row.registration_end).length)],
      ]} />
    </Panel>
    <Panel title="Rekonsiliasi ekstraksi PDF saja">
      {!tallies.length ? <Empty>Belum ada hasil rekonsiliasi.</Empty> : <div className="overflow-x-auto" role="region" aria-label="Tabel rekonsiliasi kuota" tabIndex={0}>
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-muted"><tr>{["Dokumen", "Kuota resmi", "Kuota terurai", "Selisih", "Status"].map((label) => <th className="p-2" key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{tallies.map((item) => <tr key={item.document_id} className="border-t border-border">
            <th className="min-w-32 p-2 align-top" scope="row">
              <Link className={linkClass} href={documentHref(item.document_id)}>{docNames.get(item.document_id) ?? item.document_id}</Link>
              {item.by_need.length > 0 && <details className="font-normal"><summary className="cursor-pointer">Jenis kebutuhan</summary>
                <ul>{item.by_need.map(({ key, label, quota }) => <li key={key}>{label} · {number(quota)}</li>)}</ul>
              </details>}
            </th>
            <td className="p-2 align-top">{number(item.official_quota)}</td><td className="p-2 align-top">{number(item.extracted_quota)}</td>
            <td className="p-2 align-top">{number(item.difference)}</td><td className="p-2 align-top">{statusLabel[item.status]}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </Panel>
    <Panel title={`Temuan (${number(issues.length)})`}>
      {!issues.length ? <Empty>Tidak ada temuan untuk pilihan ini.</Empty> : <ul className="divide-y divide-border">
        {issues.map((item) => <li key={item.id} className="space-y-2 py-3 text-sm">
          <p className="font-medium">{docNames.get(item.document_id)} · {statusLabel[item.verification_status]}</p>
          <p className="whitespace-pre-wrap break-words">{item.message}</p>
          {item.source_references.length > 0 && <Sources references={item.source_references} documents={documents} quote />}
        </li>)}
      </ul>}
    </Panel>
    <div id="cakupan">
      <Panel title={`Cakupan halaman (${number(pages.length)})`}>
        {!pages.length ? <Empty>Tidak ada halaman untuk pilihan ini.</Empty> : <div className="overflow-x-auto" role="region" aria-label="Tabel cakupan halaman" tabIndex={0}>
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-muted"><tr>{["Halaman", "Bagian", "Ekstraksi", "Tabel", "Gambar", "Status"].map((label) => <th className="p-2" key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{pages.slice((current - 1) * size, current * size).map((item) => <tr className="border-t border-border" key={`${item.document_id}:${item.page_number}`}>
              <th className="min-w-40 p-2" scope="row"><Link className={linkClass} href={documentHref(item.document_id, item.page_number)}>{item.file_name}, hlm. {item.page_number}</Link></th>
              <td className="min-w-40 p-2">{item.sections.join(" · ") || "—"}</td>
              <td className="p-2">{item.text_method}</td><td className="p-2">{number(item.table_count)}</td>
              <td className="p-2">{number(item.image_count)}</td><td className="p-2">{statusLabel[item.verification_status]}</td>
            </tr>)}</tbody>
          </table>
        </div>}
        {total > 1 && <nav className="flex flex-wrap items-center gap-3" aria-label="Halaman laporan cakupan">
          {current > 1 && <Link className={actionClass} href={move(current - 1)}>Sebelumnya</Link>}
          <span className="text-sm">Halaman {number(current)} dari {number(total)}</span>
          {current < total && <Link className={actionClass} href={move(current + 1)}>Berikutnya</Link>}
        </nav>}
      </Panel>
    </div>
  </div>;
}
