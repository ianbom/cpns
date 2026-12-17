import Link from "next/link";
import { getData } from "@/lib/data/server";
import { date, Empty, Heading, linkClass, number } from "@/components/support/ui";
import { documentHref, PdfLink, statusLabel } from "@/components/support/sources";

export default function Page() {
  const { documents, agencies } = getData();
  const names = new Map(agencies.map((agency) => [agency.id, agency.name]));
  return <div className="page-content">
    <Heading title="Dokumen sumber" description="Pengumuman pengadaan dan lampiran yang menjadi sumber data formasi." />
    {!documents.length && <Empty>Belum ada dokumen yang tercatat.</Empty>}
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
      {documents.map((document) => <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 space-y-1">
          <Link href={documentHref(document.id)} className={linkClass}>{document.title}</Link>
          <p className="text-sm text-muted-foreground">{[document.issuer ?? names.get(document.agency_id), document.number, document.announcement_date && date(document.announcement_date)].filter(Boolean).join(" · ")}</p>
          <p className="text-sm">{document.file_name} · {number(document.total_pages)} halaman · {statusLabel[document.verification_status]}
            {document.appendix_of && <> · <Link className={linkClass} href={documentHref(document.appendix_of)}>Pengumuman induk</Link></>}
          </p>
        </div>
        <PdfLink document={document} />
      </li>)}
    </ul>
  </div>;
}
