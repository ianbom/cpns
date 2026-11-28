import type { ListingRow, ScopedRecord } from "@/lib/data/schema";

export function appliesToListing(item: ScopedRecord, row: ListingRow) {
  return item.agency_id === row.agency_id && item.document_id === row.document_id
    && (!item.position_id || item.position_id === row.position_id)
    && (!item.need_type || [row.need_type.normalized, row.need_type.raw].some((type) => type.toLowerCase() === item.need_type?.toLowerCase()));
}

const pattern = /ikatan(?:\s+wajib)?\s+kerja|masa\s+kerja|\bmutasi\b|\b(?:pindah|pemindahan)\b/i;

export function commitments(items: ScopedRecord[]) {
  return items.flatMap((item) => {
    const structured = item.structured as { tenure_or_transfer?: { raw: string; years: number }[] } | undefined;
    const parsed = structured?.tenure_or_transfer?.map(({ raw }) => raw) ?? [];
    const excerpts = item.raw_text
      .split(/\n\s*\n|(?<=[.;])\s+(?=[A-Z\p{Lu}])/u)
      .map((part) => part.trim())
      .filter((part) => pattern.test(part));
    const passages = excerpts.length ? excerpts : parsed;
    return passages.length ? [{ ...item, raw_text: [...new Set(passages)].join("\n\n") }] : [];
  });
}
