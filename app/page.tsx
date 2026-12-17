import {
  ArrowRight, ArrowUpRight, BriefcaseBusiness, Building2, CalendarDays, Database, FileText,
  GraduationCap, MapPin, Search, ShieldCheck, UsersRound,
} from "lucide-react";
import Link from "next/link";
import { AgencyChart, NeedChart, type Breakdown } from "@/components/dashboard/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getData } from "@/lib/data/server";
import { registrationDate, registrationStatus } from "@/lib/search/registration";

export const dynamic = "force-dynamic";

const number = new Intl.NumberFormat("id-ID");
const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" });
const breakdowns = [
  ["Provinsi", "/lokasi", "province", "by_province"],
  ["Jenjang pendidikan", "/pendidikan", "level", "by_level"],
  ["Jabatan", "/formasi", "position", "by_position"],
  ["Program studi", "/pendidikan", "program", "by_program"],
  ["Penghasilan tercantum", "/formasi?sort=compensation.desc", "incomeRange", "by_compensation"],
  ["Pendaftaran", "/jadwal", "registration", "by_registration"],
] as const;

function top(rows: Breakdown[], count: number) {
  return [...rows].sort((a, b) => b.quota - a.quota || b.allocations - a.allocations).slice(0, count);
}

function EmptyBreakdown() {
  return <p className="rounded-md bg-muted px-4 py-5 text-sm text-muted-foreground">Belum ada rincian pada dokumen terindeks.</p>;
}

function breakdownLink(fallback: string, facet: string, row: Breakdown) {
  return facet && row.key ? "/formasi?" + new URLSearchParams({ [facet]: row.key }).toString() : fallback;
}

export default function Dashboard() {
  const data = getData();
  const now = new Date();
  const registrationLabels = {
    scheduled: "Belum dibuka", open: "Sedang berlangsung", closing: "Segera berakhir",
    closed: "Selesai", unknown: "Jadwal belum tersedia",
  };
  const registration = new Map<string, Breakdown>();
  for (const row of data.listing) {
    if (row.verification_status !== "verified") continue;
    const key = registrationStatus(row, registrationDate(now, row.timezone));
    const group = registration.get(key) ?? { key, label: registrationLabels[key], quota: 0, allocations: 0 };
    group.quota += row.quota;
    group.allocations++;
    registration.set(key, group);
  }
  const stats = { ...data.statistics, by_registration: [...registration.values()] };
  const agencies = top(stats.by_agency, 5).map((row, index) => ({ ...row, rank: String(index + 1) }));
  const need = top(stats.by_need, stats.by_need.length);
  const needQuota = need.reduce((sum, row) => sum + row.quota, 0);
  const verified = stats.pages ? percent.format(stats.verified_pages / stats.pages) : "0%";
  const years = [...new Set(data.documents.flatMap((document) => document.recruitment_year ? [document.recruitment_year] : []))].sort((a, b) => a - b);
  const archiveYear = years.length ? " " + years.join(", ") : "";
  const updatedDate = date.format(new Date(data.manifest.generated_at));
  const registrations = data.schedules.filter((stage) => stage.stage_key === "registration" && stage.end_date);
  const upcoming = registrations.filter((stage) => stage.end_date! >= registrationDate(now, stage.timezone));
  const schedules = [...(upcoming.length ? upcoming : registrations)].sort((a, b) =>
    (a.end_date ?? "").localeCompare(b.end_date ?? "")).slice(0, 4);
  const agencyShortNames = new Map(data.agencies.map((agency) => [agency.id, agency.abbreviation]));
  const metrics = [
    { name: "Instansi", value: stats.agencies, icon: Building2, href: "/instansi", detail: "Dalam arsip" },
    { name: "Jabatan", value: stats.positions, icon: BriefcaseBusiness, href: "/formasi", detail: "Jabatan unik" },
    { name: "Program studi", value: stats.programs, icon: GraduationCap, href: "/pendidikan", detail: "Kualifikasi pendidikan" },
    { name: "Penempatan", value: stats.placements, icon: MapPin, href: "/lokasi", detail: "Lokasi terindeks" },
  ];

  return <div className="page-content">
    <section aria-labelledby="dashboard-title" className="overflow-hidden rounded-xl bg-[#163444] text-white">
      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(230px,31%)]">
        <div className="p-5 sm:p-7 xl:px-8 xl:py-7">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#b3e3d2]"><CalendarDays size={15} aria-hidden="true" /> Arsip pengadaan CPNS{archiveYear}</p>
          <h1 id="dashboard-title" className="text-[1.85rem] leading-tight font-bold tracking-tight sm:text-4xl">Ringkasan formasi CPNS</h1>
          <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-[#c8dae2]">Telusuri jabatan, kualifikasi pendidikan, dan lokasi penempatan dari SSCASN dan pengumuman resmi tiap instansi.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Button asChild className="bg-[#70e0b7] text-[#11352a] hover:bg-[#9cedcf]"><Link href="/formasi"><Search /> Cari formasi</Link></Button>
            <Button asChild variant="outline" className="border-[#526e7d] bg-transparent text-white hover:bg-[#284b5b] hover:text-white"><Link href="/dokumen"><FileText /> Dokumen sumber</Link></Button>
          </div>
        </div>
        <div className="grid gap-2 border-t border-[#466373] bg-[#102a39] p-5 sm:px-7 md:content-center md:border-t-0 md:border-l xl:px-8">
          <span className="flex items-center gap-2 text-sm font-semibold text-[#b9e6d7]"><UsersRound size={16} aria-hidden="true" /> Kuota terverifikasi</span>
          <strong className="text-4xl leading-none font-bold tracking-[-0.05em] text-[#89e8c6] tabular-nums sm:text-5xl">{number.format(stats.quota)}</strong>
          <span className="text-xs text-[#c8dae2]">{number.format(stats.allocations)} alokasi formasi</span>
          {stats.official_quota > 0 && <span className="mt-1 border-t border-[#3e596a] pt-2 text-xs text-[#c8dae2]">{number.format(stats.official_quota)} kuota pada ringkasan resmi</span>}
          <Link className="text-xs text-[#89e8c6] underline" href="/kualitas-data">Selisih {number.format(stats.official_quota - stats.quota)} kuota · Lihat cakupan</Link>
        </div>
      </div>
    </section>

    <section aria-label="Statistik utama" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map(({ name, value, icon: Icon, href, detail }) => (
        <Link key={name} href={href} className="group min-w-0 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary/50 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Icon size={16} aria-hidden="true" /></span>
            <ArrowUpRight size={15} aria-hidden="true" className="text-muted-foreground group-hover:text-primary" />
          </div>
          <span className="mt-2 block text-[1.65rem] leading-tight font-bold tracking-tight tabular-nums">{number.format(value)}</span>
          <span className="mt-0.5 block text-[13px] font-semibold">{name}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{detail}</span>
        </Link>
      ))}
    </section>

    <section aria-label="Distribusi kuota">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[1.2rem] font-bold tracking-tight">Distribusi kuota</h2>
        <Link className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline" href="/formasi?sort=quota.desc">Lihat seluruh formasi <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader><CardTitle>Instansi dengan kuota terbanyak</CardTitle><CardDescription>Kuota terverifikasi dari lima instansi teratas</CardDescription></CardHeader>
          <CardContent>
            {agencies.length ? <>
              <AgencyChart rows={agencies} />
              <ol className="mt-2 divide-y divide-border border-t border-border">
                {agencies.map((row) => <li key={row.key}>
                  <Link href={breakdownLink("/instansi", "agency", row)} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded px-1 py-2 text-sm hover:bg-muted">
                    <span className="text-xs font-semibold text-muted-foreground tabular-nums">{row.rank}</span>
                    <span className="font-medium">{row.label}</span><strong className="text-xs tabular-nums">{number.format(row.quota)}</strong>
                  </Link>
                </li>)}
              </ol>
            </> : <EmptyBreakdown />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Kuota menurut kebutuhan</CardTitle><CardDescription>Komposisi jenis kebutuhan pelamar</CardDescription></CardHeader>
          <CardContent>
            {need.length ? <>
              {needQuota > 0 && <NeedChart rows={need} quota={needQuota} />}
              <ul className="mt-2 divide-y divide-border border-t border-border">
                {need.map((row, index) => <li key={row.key}>
                  <Link href={breakdownLink("/formasi", "category", row)} className="grid grid-cols-[.75rem_minmax(0,1fr)_auto_auto] items-center gap-2 rounded px-1 py-2 text-sm hover:bg-muted">
                    <span className="size-2.5 rounded-sm" style={{ backgroundColor: "var(--chart-" + (index % 5 + 1) + ")" }} />
                    <span className="font-medium">{row.label}</span>
                    <strong className="text-xs tabular-nums">{number.format(row.quota)}</strong>
                    <span className="min-w-10 text-right text-xs text-muted-foreground tabular-nums">{percent.format(needQuota ? row.quota / needQuota : 0)}</span>
                  </Link>
                </li>)}
              </ul>
            </> : <EmptyBreakdown />}
          </CardContent>
        </Card>
      </div>
    </section>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card>
        <CardHeader><CardTitle>Rincian kuota</CardTitle><CardDescription>Satu formasi dapat muncul dalam beberapa kelompok pendidikan.</CardDescription></CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          {breakdowns.map(([label, href, facet, key]) => {
            const rows = top(stats[key], 3);
            return <section key={key} className="min-w-0 border-t border-border pt-3">
              <h3 className="mb-1 text-sm font-bold"><Link className="hover:text-primary hover:underline" href={href}>{label}</Link></h3>
              {rows.length > 0 && <AgencyChart rows={rows} facet={facet} compactView />}
              {rows.length ? <ul className="space-y-0.5">{rows.map((row) => {
                const rowContent = <>
                  <span className="min-w-0 break-words text-muted-foreground">{row.label}</span>
                  <strong className="shrink-0 tabular-nums">{number.format(row.quota)}</strong>
                </>;
                const className = "flex justify-between gap-2 rounded px-1 py-1.5 text-xs";
                return <li key={row.key}>{facet
                  ? <Link href={breakdownLink(href, facet, row)} className={className + " hover:bg-muted"}>{rowContent}</Link>
                  : <div className={className}>{rowContent}</div>}
                </li>;
              })}</ul> : <EmptyBreakdown />}
            </section>;
          })}
        </CardContent>
      </Card>
      <div className="grid content-start gap-4">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays size={16} aria-hidden="true" /> {upcoming.length ? "Batas pendaftaran terdekat" : "Pendaftaran dalam arsip"}</CardTitle></CardHeader>
          <CardContent>
            {schedules.length ? <ul className="divide-y divide-border">
              {schedules.map((stage) => {
                const label = stage.end_date ? date.format(new Date(stage.end_date)) : "Tanggal belum tercantum";
                return <li key={stage.id} className="py-1">
                  <Link href={"/jadwal?instansi=" + encodeURIComponent(stage.agency_id)} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 rounded px-1 py-1 hover:bg-muted">
                    <span className="text-sm font-medium">
                      {stage.stage}{stage.tentative && <Badge variant="outline" className="ml-1.5">Tentatif</Badge>}
                      <span className="block text-xs font-normal text-muted-foreground">{agencyShortNames.get(stage.agency_id)}</span>
                    </span>
                    <time className="text-xs text-muted-foreground" dateTime={stage.end_date ?? undefined}>{label}</time>
                  </Link>
                </li>;
              })}
            </ul> : <p className="text-sm text-muted-foreground">Belum ada tanggal jadwal yang terindeks.</p>}
            <Link href="/jadwal" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Lihat jadwal <ArrowRight size={15} aria-hidden="true" /></Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Database size={16} aria-hidden="true" /> Cakupan data</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{number.format(stats.documents)} dokumen · {number.format(stats.pages)} halaman terindeks</p>
            <p className="mt-1 text-xs text-muted-foreground">Indeks diperbarui <time dateTime={data.manifest.generated_at}>{updatedDate}</time></p>
            <div className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-accent-foreground"><ShieldCheck size={17} aria-hidden="true" /> {verified} halaman terverifikasi</div>
            <Link href="/kualitas-data" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">Periksa kualitas data <ArrowRight size={15} aria-hidden="true" /></Link>
          </CardContent>
        </Card>
      </div>
    </div>
  </div>;
}
