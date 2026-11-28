"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ListingRow, ScopedRecord } from "@/lib/data/schema";
import { appliesToListing } from "@/lib/data/commitments";
import { downloadListings } from "@/lib/search/export";
import { toggleBookmark, toggleCompare, updateBookmark, useLocal, type Bookmark } from "@/lib/local/store";
import { actionClass, date, Empty, fieldClass, linkClass, number } from "./ui";
import { Sources } from "./sources";

type Form = "csv" | "xlsx" | "json";
const formats: Form[] = ["csv", "xlsx", "json"];

export function PersonalLists({ kind, clauses = [] }: { kind: "compare" | "saved"; clauses?: ScopedRecord[] }) {
  const { bookmarks, compare } = useLocal();
  const selected = kind === "compare" ? compare.length > 0 : Object.keys(bookmarks).length > 0;
  const [result, setResult] = useState<ListingRow[] | "error" | null>(null);
  const fetchRows = selected && result === null;

  useEffect(() => {
    if (!fetchRows) return;
    const controller = new AbortController();
    fetch("/api/formasi?all=1", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Gagal memuat formasi");
        return response.json() as Promise<ListingRow[]>;
      })
      .then((rows) => {
        if (!Array.isArray(rows)) throw new Error("Format formasi tidak dikenal");
        setResult(rows);
      })
      .catch(() => { if (!controller.signal.aborted) setResult("error"); });
    return () => controller.abort();
  }, [fetchRows]);

  if (selected && result === "error") return <Empty>
    Formasi gagal dimuat. <button type="button" className={linkClass}
      onClick={() => setResult(null)}>Coba lagi</button>
  </Empty>;
  if (fetchRows) return <Empty>Memuat formasi…</Empty>;
  const rows = Array.isArray(result) ? result : [];
  return kind === "compare" ? <CompareList rows={rows} clauses={clauses} /> : <SavedList rows={rows} />;
}

function SelectedExport({ rows, bookmarks }: { rows: ListingRow[]; bookmarks?: Record<string, Bookmark> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function download(format: Form) {
    setBusy(true);
    setError("");
    try {
      await downloadListings(rows, format, bookmarks);
    } catch {
      setError("Ekspor gagal. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="flex flex-wrap items-center gap-2">
    <span className="text-sm text-muted-foreground">Ekspor {number(rows.length)} formasi</span>
    {formats.map((format) => <button key={format} type="button" className={actionClass} disabled={busy || rows.length === 0}
      onClick={() => void download(format)}>{format.toUpperCase()}</button>)}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </div>;
}

function SavedList({ rows }: { rows: ListingRow[] }) {
  const { bookmarks } = useLocal();
  const [group, setGroup] = useState("");
  const [priority, setPriority] = useState("");
  const saved = [...new Map(rows.filter(({ id }) => Object.hasOwn(bookmarks, id)).map((row) => [row.id, row])).values()];
  const savedIds = new Set(saved.map(({ id }) => id));
  const missing = Object.keys(bookmarks).filter((id) => !savedIds.has(id));
  const groups = [...new Set(saved.map(({ id }) => bookmarks[id].group.trim()).filter(Boolean))].sort();
  const visible = saved.filter(({ id }) => (!group || bookmarks[id].group.trim() === group) && (!priority || bookmarks[id].priority === priority));

  if (!saved.length && !missing.length) return <Empty>Belum ada formasi tersimpan. <Link href="/formasi" className={linkClass}>Jelajahi formasi</Link> untuk menyusun daftar.</Empty>;

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-wrap gap-2">
        <label className="grid gap-1 text-sm">Kategori<select className={fieldClass} value={group} onChange={(event) => setGroup(event.target.value)}>
          <option value="">Semua kategori</option>{groups.map((label) => <option key={label}>{label}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm">Prioritas<select className={fieldClass} value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">Semua prioritas</option><option value="tinggi">Tinggi</option><option value="sedang">Sedang</option><option value="rendah">Rendah</option>
        </select></label>
      </div>
      <SelectedExport rows={visible} bookmarks={bookmarks} />
    </div>
    {!visible.length && <Empty>Tidak ada formasi dalam kategori atau prioritas ini.</Empty>}
    <ul className="grid gap-3">
      {visible.map((row) => <li key={row.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><Link className={linkClass} href={`/formasi/${encodeURIComponent(row.id)}`}>{row.position}</Link>
            <p className="text-sm text-muted-foreground">{row.agency} · {row.placement || "Penempatan belum tercatat"} · {number(row.quota)} alokasi</p></div>
          <button type="button" className={actionClass} onClick={() => toggleBookmark(row.id)}>Hapus</button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Kategori pribadi<input className={fieldClass} defaultValue={bookmarks[row.id].group} maxLength={100}
            onBlur={(event) => updateBookmark(row.id, { group: event.target.value })} /></label>
          <label className="grid gap-1 text-sm">Prioritas<select className={fieldClass} value={bookmarks[row.id].priority}
            onChange={(event) => updateBookmark(row.id, { priority: event.target.value as Bookmark["priority"] })}>
            <option value="tinggi">Tinggi</option><option value="sedang">Sedang</option><option value="rendah">Rendah</option>
          </select></label>
          <label className="grid gap-1 text-sm sm:col-span-2">Catatan<textarea className={fieldClass} rows={2} value={bookmarks[row.id].notes} maxLength={4000}
            onChange={(event) => updateBookmark(row.id, { notes: event.target.value })} /></label>
        </div>
      </li>)}
    </ul>
    <MissingRows ids={missing} remove={toggleBookmark} />
  </div>;
}

function MissingRows({ ids, remove }: { ids: string[]; remove: (id: string) => void }) {
  if (!ids.length) return null;
  return <ul className="space-y-2 rounded-lg border border-border bg-card p-4">
    {ids.map((id) => <li key={id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>Formasi {id} belum tersedia di data saat ini.</span>
      <button type="button" className={actionClass} onClick={() => remove(id)}>Hapus pilihan</button>
    </li>)}
  </ul>;
}

function CompareList({ rows, clauses }: { rows: ListingRow[]; clauses: ScopedRecord[] }) {
  const { compare } = useLocal();
  const byId = new Map(rows.map((row) => [row.id, row]));
  const visible = compare.flatMap((id) => byId.get(id) ?? []);

  if (!visible.length && !compare.length) return <Empty>Belum ada formasi yang dipilih. <Link href="/formasi" className={linkClass}>Pilih hingga 4 formasi</Link> untuk membandingkan.</Empty>;

  const fields: [string, (row: ListingRow) => React.ReactNode][] = [
    ["Instansi", (row) => row.agency],
    ["Kode formasi", (row) => row.official_formation_code],
    ["Jenis / tingkat jabatan", (row) => [row.position_type, row.position_level].filter(Boolean).join(" · ")],
    ["Penempatan", (row) => row.placement],
    ["Lokasi alternatif", (row) => row.alternative_locations.join(" · ")],
    ["Jenis kebutuhan", (row) => row.need_type.raw],
    ["Alokasi", (row) => number(row.quota)],
    ["Pendidikan", (row) => row.education.map((item) => item.raw).join(" · ")],
    ["Usia", (row) => (row.minimum_age ?? row.maximum_age) == null ? null : `${row.minimum_age ?? "—"}–${row.maximum_age ?? "—"} tahun`],
    ["IPK minimum", (row) => row.minimum_gpa],
    ["Persyaratan", (row) => row.requirements_text],
    ["Informasi tambahan", (row) => row.additional_text],
    ["Masa kerja / mutasi", (row) => {
      const applicable = clauses.filter((item) => appliesToListing(item, row));
      if (!applicable.length) return null;
      return <ul className="space-y-2">{applicable.map((item) => <li key={item.id}>
        <p>{item.raw_text}</p><Sources references={item.source_references} documents={[]} />
      </li>)}</ul>;
    }],
    ["Kompensasi", (row) => (row.compensation_min ?? row.compensation_max) == null ? null : `Rp ${number(row.compensation_min)}–${number(row.compensation_max)}`],
    ["Sumber kompensasi", (row) => row.compensation_url && <a className={linkClass} href={row.compensation_url}>{row.compensation_url}</a>],
    ["Pendaftaran", (row) => row.registration_start || row.registration_end ? `${date(row.registration_start)} – ${date(row.registration_end)}` : null],
    ["Jadwal tentatif", (row) => row.tentative ? "Tentatif" : null],
    ["Situs pendaftaran", (row) => row.application_url && <a className={linkClass} href={row.application_url}>{row.application_url}</a>],
    ["Sumber", (row) => <ul className="space-y-1">{row.source_references.map((reference, i) => <li key={i}><Link className={linkClass}
      href={`/dokumen/${encodeURIComponent(reference.document_id)}?page=${reference.page_number}`}>{reference.file_name}, hlm. {reference.page_number}</Link></li>)}</ul>],
  ];

  return <div className="space-y-4">
    <div className="flex flex-wrap justify-between gap-3"><Link href="/formasi" className={actionClass}>Jelajahi formasi ({compare.length}/4)</Link><SelectedExport rows={visible} /></div>
    {visible.length > 0 && <div className="overflow-x-auto rounded-lg border border-border bg-card" tabIndex={0} role="region" aria-label="Tabel perbandingan">
      <table className="w-full border-collapse text-sm">
        <thead><tr><th scope="col" className="p-3 text-left">Atribut</th>{visible.map((row) => <th scope="col" key={row.id} className="min-w-56 space-y-2 border-l border-border p-3 text-left align-top">
          <Link className={linkClass} href={`/formasi/${encodeURIComponent(row.id)}`}>{row.position}</Link>
          <div><button className={actionClass} type="button" onClick={() => toggleCompare(row.id)}>Hapus</button></div>
        </th>)}</tr></thead>
        <tbody>{fields.map(([label, value]) => <tr key={label} className="border-t border-border">
          <th scope="row" className="p-3 text-left align-top font-medium">{label}</th>
          {visible.map((row) => {
            const cell = value(row);
            return <td key={row.id} className="max-w-2xl whitespace-pre-wrap break-words border-l border-border p-3 align-top">{cell == null || cell === "" ? "—" : cell}</td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>}
    <MissingRows ids={compare.filter((id) => !byId.has(id))} remove={toggleCompare} />
  </div>;
}
