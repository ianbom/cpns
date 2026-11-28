import { getData } from "@/lib/data/server";
import Directory, { type DirectoryQuery } from "@/components/support/directory";
import { Heading } from "@/components/support/ui";

export default async function Page({ searchParams }: { searchParams: Promise<DirectoryQuery> }) {
  return <div className="page-content">
    <Heading title="Pendidikan" description="Telusuri formasi menurut program studi atau jenjang yang tercantum pada pengumuman." />
    <Directory mode="pendidikan" rows={getData().listing} query={await searchParams} />
  </div>;
}
