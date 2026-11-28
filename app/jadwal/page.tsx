import { getData } from "@/lib/data/server";
import ScheduleView from "@/components/support/schedule";
import { Heading } from "@/components/support/ui";

export default async function Page({ searchParams }: { searchParams: Promise<{ instansi?: string }> }) {
  const { schedules, agencies } = getData();
  const { instansi } = await searchParams;
  const today = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date());
  return <div className="page-content">
    <Heading title="Jadwal seleksi" description="Tanggal berdasarkan dokumen pengumuman. Periksa pembaruan melalui instansi terkait." />
    <ScheduleView rows={schedules} agencies={agencies.map(({ id, name }) => ({ id, name }))} initialAgency={agencies.some(({ id }) => id === instansi) ? instansi! : ""} today={today} />
  </div>;
}
