import Link from "next/link";
import { getData } from "@/lib/data/server";
import { date, Empty, Heading, linkClass, number } from "@/components/support/ui";
import webAnnouncements from "@/data/sources/web-announcements-2026.json";

export default function Page() {
  const { agencies, listing } = getData();
  return <div className="page-content">
    <Heading title="Instansi" description="Lihat formasi, tahapan seleksi, persyaratan, dan sumber pengumuman tiap instansi." />
    {!agencies.length && <Empty>Belum ada instansi yang tercatat.</Empty>}
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {agencies.map((agency) => {
        const rows = [...new Map(listing.filter((row) => row.agency_id === agency.id).map((row) => [row.id, row])).values()];
        const quota = rows.reduce((sum, row) => sum + row.quota, 0);
        return <li key={agency.id} className="space-y-2 rounded-lg border border-border bg-card p-4">
          <p className="text-sm font-semibold text-muted-foreground">{agency.abbreviation}</p>
          <Link href={`/instansi/${encodeURIComponent(agency.id)}`} className={linkClass}>{agency.name}</Link>
          <p className="text-sm">{number(rows.length)} formasi · {number(quota)} kuota terurai</p>
          {!!agency.official_quota && agency.official_quota > quota && <p className="text-sm text-muted-foreground">
            {number(agency.official_quota)} kebutuhan diumumkan
          </p>}
        </li>;
      })}
    </ul>
    <section className="space-y-3" aria-labelledby="web-announcements">
      <h2 id="web-announcements" className="text-xl font-semibold">Pengumuman web resmi</h2>
      <p className="text-sm text-muted-foreground">Kuota ringkasan. Rincian jabatan dan penempatan tersedia di kanal resmi masing-masing.</p>
      <ul className="grid gap-3 md:grid-cols-2">
        {webAnnouncements.map(item => <li key={item.url} className="space-y-2 rounded-lg border border-border bg-card p-4 text-sm">
          <a href={item.url} className={linkClass}>{item.agency}</a>
          <p>{date(item.date)} · {number(item.quota)} kebutuhan diumumkan</p>
          <p className="text-muted-foreground">{item.summary}</p>
        </li>)}
      </ul>
    </section>
  </div>;
}
