import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getData } from "@/lib/data/server";
import { date, Facts, Heading, linkClass, number, Panel } from "@/components/support/ui";
import { statusLabel } from "@/components/support/sources";
import PdfViewer from "@/components/support/pdf-viewer";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { documents, agencies } = getData();
  const document = documents.find((item) => item.id === id);
  if (!document) notFound();
  const agency = agencies.find((item) => item.id === document.agency_id);
  const announcement = documents.find((item) => item.id === document.appendix_of);
  const appendices = documents.filter((item) => item.appendix_of === document.id);
  const relatedRows: [string, ReactNode][] = announcement ? [
    ["Pengumuman induk", <Link key={announcement.id} className={linkClass} href={"/dokumen/"+announcement.id}>{announcement.file_name}</Link>],
    ["Rincian terkait", <Link key="formasi" className={linkClass} href={"/formasi?" + new URLSearchParams({document: document.file_name})}>Lihat formasi dari lampiran ini</Link>],
  ] : [
    ["Kuota resmi", number(document.official_quota)], ["Kuota terurai", number(document.extracted_quota)],
  ];
  if (appendices.length) relatedRows.push(["Lampiran", <ul className="space-y-1" key="appendices">
    {appendices.map(item => <li key={item.id}><Link className={linkClass} href={"/dokumen/"+item.id}>{item.file_name}</Link></li>)}
  </ul>]);
  const page = Number(query.page);

  return <div className="page-content">
    <Heading title={document.title} description={document.file_name} back={{ href: "/dokumen", label: "Dokumen sumber" }} />
    <Panel title="Pratinjau PDF">
      <PdfViewer key={`${id}:${query.page ?? ""}`} url={document.pdf_url} total={document.total_pages} initialPage={Number.isSafeInteger(page) ? page : 1} />
    </Panel>
    <Panel title="Informasi dokumen"><Facts rows={[
      ["Instansi", document.issuer ?? (agency && <Link className={linkClass} href={`/instansi/${agency.id}`}>{agency.name}</Link>)],
      ["Nomor pengumuman", document.number], ["Tanggal pengumuman", date(document.announcement_date)],
      ["Penandatangan", document.signatory], ["Tahun pengadaan", document.recruitment_year],
      ["Jumlah halaman", number(document.total_pages)], ["Tanggal revisi", date(document.revision_date)],
      ["Status verifikasi", statusLabel[document.verification_status]],
      ["Pemakaian dalam dataset", document.active ? "Aktif" : "Tidak aktif"],
      ...relatedRows,
      ["Tautan sumber resmi", document.source_url && <a className={linkClass} href={document.source_url}>{document.source_url}</a>],
      ["SHA-256", <span className="break-all font-mono text-xs" key="sha">{document.checksum}</span>],
    ]} /></Panel>
  </div>;
}
