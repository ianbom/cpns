import Link from "next/link";
import { getData } from "@/lib/data/server";
import { Empty, Heading, linkClass, number } from "@/components/support/ui";

export default function Page() {
  const { agencies, listing, reports } = getData();
  const pending = reports.issues.find(issue => issue.code === "missing_sscasn_agency");
  return <div className="page-content">
    <Heading title="Instansi" description="Lihat formasi, tahapan seleksi, persyaratan, dan sumber pengumuman tiap instansi." />
    {!agencies.length && <Empty>Belum ada instansi yang tercatat.</Empty>}
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {agencies.map((agency) => {
        const rows = listing.filter(row => row.agency_id === agency.id);
        const quota = rows.reduce((sum, row) => sum + row.quota, 0);
        return <li key={agency.id} className="space-y-2 rounded-lg border border-border bg-card p-4">
          <p className="text-sm font-semibold text-muted-foreground">{agency.abbreviation}</p>
          <Link href={`/instansi/${encodeURIComponent(agency.id)}`} className={linkClass}>{agency.name}</Link>
          <p className="text-sm">{number(rows.length)} formasi · {number(quota)} kuota terurai</p>
          <p className="text-xs text-muted-foreground">Cakupan kuota SSCASN · {!rows.length ? "Belum tersedia" :
            quota === agency.official_quota ? "Lengkap" : "Sebagian"}</p>
          {agency.missing_education > 0 && <p className="text-xs">{number(agency.missing_education)} formasi tanpa rincian jurusan di SSCASN</p>}
          {!!agency.official_quota && agency.official_quota > quota && <p className="text-sm text-muted-foreground">
            {number(agency.official_quota)} kebutuhan diumumkan
          </p>}
        </li>;
      })}
    </ul>
    {pending && <section className="space-y-2 rounded-lg border border-border p-4 text-sm">
      <h2 className="font-semibold">Kementerian Pemuda dan Olahraga · Rincian belum tersedia</h2>
      <p>{pending.message}</p>
      <div className="flex flex-wrap gap-4">
        <Link className={linkClass} href={`/dokumen/${pending.document_id}?page=2`}>Surat BKN, halaman 2</Link>
        <a className={linkClass} href="https://www.kemenpora.go.id/pengumuman">Pengumuman Kemenpora</a>
      </div>
    </section>}
  </div>;
}
