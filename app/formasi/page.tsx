import { Suspense } from "react";
import { Explorer } from "@/components/explorer/explorer";
import { pdfArchive, parseSearch, searchParams as canonical } from "@/lib/search/state";
import { searchPublic } from "@/lib/search/server";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Jelajah Formasi" };

export default async function FormasiPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const entry of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, entry);
  }
  return (
    <div className="page-content">
      <header className="mb-5">
        <h1 className="page-title">Jelajah Formasi</h1>
        <p className="page-description">{pdfArchive(params) ? "Rincian penempatan dari arsip PDF. Kuota sudah tercakup dalam agregat nasional." : "Telusuri jabatan, penempatan, dan persyaratan CPNS di SSCASN."}</p>
      </header>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Explorer initial={searchPublic(params)} initialQuery={canonical(parseSearch(params)).toString()} />
      </Suspense>
    </div>
  );
}


