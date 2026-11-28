import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return <div className="page-content" aria-busy="true">
    <span className="sr-only" role="status">Memuat halaman…</span>
    <Skeleton className="h-36 w-full" />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-24" />)}
    </div>
    <Skeleton className="h-72 w-full" />
  </div>;
}
