import { getData } from "@/lib/data/server";
import Directory, { type DirectoryQuery } from "@/components/support/directory";
import { Heading } from "@/components/support/ui";

export default async function Page({ searchParams }: { searchParams: Promise<DirectoryQuery> }) {
  return <div className="page-content">
    <Heading title="Lokasi penempatan" description="Telusuri formasi berdasarkan wilayah, provinsi, kota, unit, atau cakupan penempatan." />
    <Directory mode="lokasi" rows={getData().listing} query={await searchParams} />
  </div>;
}
