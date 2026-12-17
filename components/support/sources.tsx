import Link from "next/link";
import type { SourceReference, DocumentRecord } from "@/lib/data/schema";
import { actionClass, Empty, linkClass } from "./ui";

export function documentHref(id: string, page?: number | null) {
  return `/dokumen/${encodeURIComponent(id)}${page ? `?page=${page}` : ""}`;
}

export const statusLabel = {
  verified: "Terverifikasi",
  needs_review: "Perlu ditinjau",
  unresolved: "Belum terselesaikan",
};

export function Sources({ references, documents, quote = false }: { references: SourceReference[]; documents: DocumentRecord[]; quote?: boolean }) {
  if (!references.length) return <Empty>Rujukan halaman belum tercatat.</Empty>;
  return <ul className="space-y-2">
    {references.map((reference, i) => {
      if (reference.page_number === null) return <li key={i} className="break-words text-sm">
        <a className={linkClass} href={reference.url} target="_blank" rel="noreferrer">{reference.file_name}</a>
        {quote && <span className="text-muted-foreground"> · {reference.section}</span>}
      </li>;
      const document = documents.find((item) => item.id === reference.document_id);
      return <li key={i} className="space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Link href={documentHref(reference.document_id, reference.page_number)} className={linkClass}>
            {reference.file_name}, hlm. {reference.page_number}
          </Link>
          {document && <a className={linkClass} href={`${document.pdf_url}#page=${reference.page_number}`} target="_blank" rel="noreferrer">PDF asli</a>}
          {reference.url && <a className={linkClass} href={reference.url} target="_blank" rel="noreferrer">Sumber web resmi</a>}
        </div>
        {quote && <>
          {(reference.section || reference.table_title) && <p className="text-sm text-muted-foreground">{[reference.section, reference.table_title].filter(Boolean).join(" · ")}</p>}
          {reference.raw_text && <details className="text-sm"><summary className="cursor-pointer">Teks sumber</summary>
            <blockquote className="mt-1 whitespace-pre-wrap break-words border-l-2 border-border pl-3">{reference.raw_text}</blockquote>
          </details>}
        </>}
      </li>;
    })}
  </ul>;
}

export function PdfLink({ document }: { document: DocumentRecord }) {
  return <a className={actionClass} href={document.pdf_url} target="_blank" rel="noreferrer">PDF asli</a>;
}
