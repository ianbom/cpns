import Link from "next/link";
import { getData } from "@/lib/data/server";
import { Empty, Heading, linkClass, number } from "@/components/support/ui";

export default function Page() {
  const { agencies, listing } = getData();
  return <div className="page-content">
    <Heading title="Instansi" description="Lihat formasi, tahapan seleksi, persyaratan, dan sumber pengumuman tiap instansi." />
    {!agencies.length && <Empty>Belum ada instansi yang tercatat.</Empty>}
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {agencies.map((agency) => {
        const rows = [...new Map(listing.filter((row) => row.agency_id === agency.id).map((row) => [row.id, row])).values()];
        return <li key={agency.id} className="space-y-2 rounded-lg border border-border bg-card p-4">
          <p className="text-sm font-semibold text-muted-foreground">{agency.abbreviation}</p>
          <Link href={`/instansi/${encodeURIComponent(agency.id)}`} className={linkClass}>{agency.name}</Link>
          <p className="text-sm">{number(rows.length)} formasi · {number(rows.reduce((sum, row) => sum + row.quota, 0))} kuota terurai</p>
        </li>;
      })}
    </ul>
  </div>;
}
