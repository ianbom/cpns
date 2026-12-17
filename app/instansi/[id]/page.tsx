import Link from "next/link";
import { notFound } from "next/navigation";
import { getData } from "@/lib/data/server";
import { actionClass, date, Facts, Heading, linkClass, number, Panel } from "@/components/support/ui";
import { documentHref, Sources } from "@/components/support/sources";
import { ScopedPanel } from "@/components/support/scoped-panel";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const data = getData();
  const { id } = await params;
  const agency = data.agencies.find((item) => item.id === id);
  if (!agency) notFound();

  const rows = [...new Map(data.listing.filter((row) => row.agency_id === id).map((row) => [row.id, row])).values()];
  const documents = data.documents.filter((item) => item.agency_id === id);
  const schedules = data.schedules.filter((item) => item.agency_id === id);
  const scoped = (items: typeof data.requirements) => items.filter((item) => item.agency_id === id);

  return <div className="page-content">
    <Heading title={agency.name} description={[agency.abbreviation, agency.kind].filter(Boolean).join(" · ")} back={{ href: "/instansi", label: "Daftar instansi" }}>
      <div className="flex flex-wrap gap-2">
        <Link className={actionClass} href={`/formasi?agency=${encodeURIComponent(agency.name)}`}>Telusuri formasi</Link>
        <Link className={actionClass} href={`/jadwal?instansi=${encodeURIComponent(id)}`}>Lihat jadwal</Link>
      </div>
    </Heading>
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Pengadaan">
        {["bpk","bpkp"].includes(id) && <Link className={linkClass} href={`/formasi?document=${id === "bpk" ? "BPK.pdf" : "BPKP-1.pdf"}`}>Rincian penempatan dari PDF</Link>}
        <Facts rows={[
          ["Kuota resmi", number(agency.official_quota)], ["Kuota terurai", number(rows.reduce((sum, row) => sum + row.quota, 0))],
          ["Formasi terurai", number(rows.length)], ["Tanggal pengumuman", [...new Set(documents.filter(item =>
            !item.appendix_of).map(item => date(item.announcement_date)))].join(" · ")],
        ]} />
        <Sources references={agency.source_references} documents={documents} />
      </Panel>
      <Panel title="Kontak">
        <Facts rows={[
          ["Alamat", agency.address], ["Telepon", agency.phone], ["Email", agency.email],
          ["Situs instansi", agency.website && <a className={linkClass} href={agency.website}>{agency.website}</a>],
          ["Situs pengadaan", agency.recruitment_website && <a className={linkClass} href={agency.recruitment_website}>{agency.recruitment_website}</a>],
        ]} />
      </Panel>
      <Panel title="Dokumen pengumuman">
        {documents.length ? <ul className="space-y-2">{documents.map((document) => <li key={document.id}>
          <Link className={linkClass} href={documentHref(document.id)}>{document.title}</Link>
          <p className="text-sm text-muted-foreground">{[document.number, date(document.announcement_date)].filter(Boolean).join(" · ")}</p>
        </li>)}</ul> : <p className="text-sm text-muted-foreground">Belum tercatat.</p>}
      </Panel>
      <Panel title="Jadwal seleksi">
        {schedules.length ? <ul className="divide-y divide-border">{schedules.map((schedule) => <li className="py-2 text-sm" key={schedule.id}>
          <div className="font-medium">{schedule.stage}</div>
          <p>{schedule.start_date ? date(schedule.start_date) : schedule.raw_text}{schedule.end_date && schedule.end_date !== schedule.start_date ? ` – ${date(schedule.end_date)}` : ""}{schedule.tentative ? " · Tentatif" : ""}</p>
          <Sources references={schedule.source_references} documents={documents} />
        </li>)}</ul> : <p className="text-sm text-muted-foreground">Belum tercatat.</p>}
      </Panel>
      <ScopedPanel title="Persyaratan" items={scoped(data.requirements)} documents={documents} />
      <ScopedPanel title="Dokumen yang diperlukan" items={scoped(data.requiredDocuments)} documents={documents} />
      <ScopedPanel title="Tahapan seleksi" items={scoped(data.selectionStages)} documents={documents} />
      <ScopedPanel title="Ketentuan seleksi" items={scoped(data.selectionRules)} documents={documents} />
      <ScopedPanel title="Informasi tambahan" items={scoped(data.additionalInformation)} documents={documents} />
    </div>
  </div>;
}
