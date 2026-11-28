"use client";

import Link from "next/link";
import { useState } from "react";
import type { Agency, Schedule } from "@/lib/data/schema";
import { documentHref } from "./sources";
import { actionClass, date, Empty, fieldClass, linkClass, number } from "./ui";

type Event = Schedule & { agency: string };
const statusLabels = { upcoming: "Akan datang", active: "Berlangsung", passed: "Selesai", unknown: "Tanggal belum tercatat" };
type Status = keyof typeof statusLabels;
const range = (item: Schedule) => {
  if (item.start_date && item.end_date && item.start_date !== item.end_date) return `${date(item.start_date)} – ${date(item.end_date)}`;
  return item.start_date || item.end_date ? date(item.start_date ?? item.end_date) : "Tanggal belum tercatat";
};

function eventStatus(item: Schedule, today: string): Status {
  const start = item.start_date ?? item.end_date;
  const end = item.end_date ?? item.start_date;
  if (!start || !end) return "unknown";
  if (today < start) return "upcoming";
  if (today > end) return "passed";
  return "active";
}

function Evidence({ item }: { item: Schedule }) {
  return <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
    {item.source_references.map((ref, i) => <Link className={linkClass} key={i} href={documentHref(ref.document_id, ref.page_number)}>{ref.file_name}, hlm. {ref.page_number}</Link>)}
  </div>;
}

function EventList({ items, today, timeline = false }: { items: Event[]; today: string; timeline?: boolean }) {
  if (!items.length) return <Empty>Tidak ada jadwal untuk pilihan ini.</Empty>;
  if (!timeline) return <div className="overflow-x-auto rounded-lg border border-border bg-card" role="region" aria-label="Daftar jadwal seleksi" tabIndex={0}>
    <table className="w-full border-collapse text-left text-sm">
      <thead className="bg-muted"><tr>{["Tahap", "Instansi", "Tanggal", "Status", "Sumber"].map((label) => <th key={label} className="p-3" scope="col">{label}</th>)}</tr></thead>
      <tbody>{items.map((item) => <tr key={item.id} className="border-t border-border">
        <th className="min-w-45 p-3 align-top font-medium" scope="row">{item.stage}</th>
        <td className="min-w-35 p-3 align-top">{item.agency}</td>
        <td className="min-w-40 p-3 align-top">{range(item)} {item.timezone}<p className="text-muted-foreground">{item.raw_text}</p></td>
        <td className="p-3 align-top">{statusLabels[eventStatus(item, today)]}{item.tentative && <p className="font-medium">Tentatif</p>}</td>
        <td className="min-w-35 p-3 align-top"><Evidence item={item} /></td>
      </tr>)}</tbody>
    </table>
  </div>;
  return <ol className="space-y-3 border-l-2 border-border pl-4">
    {items.map((item) => <li key={item.id} className="rounded-lg border border-border bg-card p-3 text-sm">
      <div className="font-semibold">{item.stage}</div>
      <p>{item.agency} · {range(item)} {item.timezone}</p>
      <p className="text-muted-foreground">{statusLabels[eventStatus(item, today)]}{item.tentative ? " · Tentatif" : ""} · {item.raw_text}</p>
      <Evidence item={item} />
    </li>)}
  </ol>;
}

function Calendar({ events, today }: { events: Event[]; today: string }) {
  const fallback = events.find((item) => item.end_date && item.end_date >= today) ?? events.find((item) => item.start_date || item.end_date);
  const first = (fallback?.start_date ?? fallback?.end_date ?? today).slice(0, 7);
  const [month, setMonth] = useState(first);
  const [selection, setSelection] = useState("");
  const [year, monthIndex] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, monthIndex - 1, 1));
  const days = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const lead = (start.getUTCDay() + 6) % 7;
  const byDay = (day: string) => events.filter((item) => {
    const start = item.start_date ?? item.end_date;
    const end = item.end_date ?? item.start_date;
    return start && end && start <= day && end >= day;
  });
  const unknown = events.filter((item) => !item.start_date && !item.end_date);
  const monthEvents = events.filter((item) => {
    const first = (item.start_date ?? item.end_date)?.slice(0, 7);
    const last = (item.end_date ?? item.start_date)?.slice(0, 7);
    return first && last && first <= month && last >= month;
  });
  const shown = selection ? byDay(selection) : monthEvents;

  function advance(offset: number) {
    setMonth(new Date(Date.UTC(year, monthIndex - 1 + offset, 1)).toISOString().slice(0, 7));
    setSelection("");
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={actionClass} onClick={() => advance(-1)} aria-label="Bulan sebelumnya">←</button>
      <h2 className="px-2 text-sm font-semibold">{start.toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
      <button type="button" className={actionClass} onClick={() => advance(1)} aria-label="Bulan berikutnya">→</button>
      {selection && <button type="button" className={actionClass} onClick={() => setSelection("")}>Seluruh bulan</button>}
    </div>
    <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-border bg-card text-center">
      {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((name) => <div key={name} className="bg-muted py-2 text-xs font-semibold sm:text-sm">{name}</div>)}
      {Array.from({ length: lead }, (_, i) => <div key={`leading-${i}`} aria-hidden="true" className="border-t border-border" />)}
      {Array.from({ length: days }, (_, i) => {
        const day = i + 1;
        const iso = `${month}-${String(day).padStart(2, "0")}`;
        const count = byDay(iso).length;
        return <button type="button" key={day} className="grid min-h-12 justify-center gap-0.5 border-t border-border p-1 text-sm hover:bg-muted aria-pressed:bg-accent" aria-pressed={selection === iso} aria-label={`${date(iso)}: ${count} jadwal`} onClick={() => setSelection(iso)}>
          <span>{day}</span><span className="text-xs font-semibold text-primary">{count || ""}</span>
        </button>;
      })}
    </div>
    <h2 className="text-base font-semibold">{selection ? date(selection) : "Jadwal bulan ini"} · {number(shown.length)}</h2>
    <EventList items={shown} today={today} />
    {unknown.length > 0 && <><h2 className="text-base font-semibold">Tanggal belum tercatat · {number(unknown.length)}</h2><EventList items={unknown} today={today} /></>}
  </div>;
}

export default function ScheduleView({ rows, agencies, initialAgency, today }: { rows: Schedule[]; agencies: Pick<Agency, "id" | "name">[]; initialAgency: string; today: string }) {
  const [view, setView] = useState<"timeline" | "calendar" | "list">("timeline");
  const [agency, setAgency] = useState(initialAgency);
  const [stage, setStage] = useState("");
  const [status, setStatus] = useState("");
  const [certainty, setCertainty] = useState("");
  const stages = [...new Map(rows.map((event) => [event.stage_key, event.stage])).entries()].sort((a, b) => a[1].localeCompare(b[1], "id"));
  const names = new Map(agencies.map((item) => [item.id, item.name]));
  const items = rows.filter((row) => (!agency || row.agency_id === agency) && (!stage || row.stage_key === stage) &&
    (!status || eventStatus(row, today) === status) && (!certainty || row.tentative === (certainty === "tentative")))
    .map((item) => ({ ...item, agency: names.get(item.agency_id) ?? item.agency_id }))
    .sort((a, b) => (a.start_date ?? a.end_date ?? "9999").localeCompare(b.start_date ?? b.end_date ?? "9999"));
  const views = { timeline: "Linimasa", calendar: "Kalender", list: "Daftar" } as const;

  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2" aria-label="Tampilan jadwal">
      {Object.entries(views).map(([key, label]) => <button type="button" key={key} className={`${actionClass} aria-pressed:bg-accent`}
        aria-pressed={view === key} onClick={() => setView(key as keyof typeof views)}>{label}</button>)}
    </div>
    <div className="flex flex-wrap gap-3">
      <label className="grid min-w-0 gap-1 text-sm">Instansi<select className={`${fieldClass} max-w-full sm:max-w-64`} value={agency} onChange={(event) => setAgency(event.target.value)}>
        <option value="">Semua instansi</option>{agencies.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
      </select></label>
      <label className="grid min-w-0 gap-1 text-sm">Tahap<select className={`${fieldClass} max-w-full sm:max-w-64`} value={stage} onChange={(event) => setStage(event.target.value)}>
        <option value="">Semua tahap</option>{stages.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="grid gap-1 text-sm">Status tanggal<select className={fieldClass} value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">Semua status</option>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="grid gap-1 text-sm">Kepastian<select className={fieldClass} value={certainty} onChange={(event) => setCertainty(event.target.value)}>
        <option value="">Semua jadwal</option><option value="tentative">Tentatif</option><option value="documented">Tercatat tanpa tanda tentatif</option>
      </select></label>
    </div>
    <p role="status" className="text-sm text-muted-foreground">{number(items.length)} jadwal · {number(items.filter((item) => item.tentative).length)} tentatif</p>
    {view === "calendar" && items.length > 0 ? <Calendar key={[agency, stage, status, certainty].join(":")} events={items} today={today} /> : <EventList items={items} today={today} timeline={view === "timeline"} />}
  </div>;
}
