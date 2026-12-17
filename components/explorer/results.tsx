"use client";

import { Fragment, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, Bookmark, ChevronDown, Columns3, Copy, GitCompareArrows, MapPin } from "lucide-react";
import { flexRender, getCoreRowModel, useReactTable, type Column, type ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import type { ListingPreview } from "@/lib/search/preview";
import { type Group, type SearchState, type Sort } from "@/lib/search/state";
import { registrationStates } from "@/lib/search/state";
import { registrationDate, registrationStatus } from "@/lib/search/registration";
import { facetValue } from "./filters";

const integer = new Intl.NumberFormat("id-ID");
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const displayDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const input = "rounded-md border border-input bg-card p-1.5 text-xs";
const dash = "—";
const recordLink = (row: ListingPreview) => `/formasi/${encodeURIComponent(row.id)}`;

function income(row: ListingPreview) {
  const values = [...new Set([row.compensation_min, row.compensation_max])].filter((value) => value != null);
  return values.length ? values.map((value) => rupiah.format(value)).join(" – ") : dash;
}
function deadline(row: ListingPreview) {
  if (!row.registration_end) return row.tentative ? "Tentatif" : dash;
  return `${displayDate.format(new Date(row.registration_end))}${row.tentative ? " · Tentatif" : ""}`;
}
function title(row: ListingPreview) {
  return (
    <Link className="font-semibold text-foreground underline-offset-2 hover:text-primary hover:underline" prefetch={false} href={recordLink(row)}>{row.position}</Link>
  );
}
function education(row: ListingPreview) {
  const raw = [...new Set(row.education.map((entry) => entry.raw))];
  return raw.length ? raw.slice(0, 2).join("; ") + (raw.length > 2 ? ` (+${raw.length - 2})` : "") : dash;
}
function quality(row: ListingPreview) {
  return <span className={`inline-flex rounded px-1.5 py-0.5 text-xs ${row.verification_status === "verified" ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}>{facetValue("status", row.verification_status)}</span>;
}

interface RowProps {
  selection: Set<string>;
  bookmarks: Record<string, unknown>;
  compare: string[];
  onSelect: (id: string) => void;
  onSelectPage: () => void;
  onBookmark: (id: string) => void;
  onCompare: (id: string) => void;
}

function RowActions({ row, expanded, onExpand, bookmarks, compare, onBookmark, onCompare }: Pick<RowProps, "bookmarks" | "compare" | "onBookmark" | "onCompare"> & {
  row: ListingPreview; expanded: boolean; onExpand: () => void;
}) {
  const saved = Object.hasOwn(bookmarks, row.id);
  const compared = compare.includes(row.id);
  return (
    <div className="flex items-center justify-end gap-1">
      <Button size="icon-sm" variant="ghost" aria-label={saved ? "Hapus dari simpanan" : "Simpan formasi"} aria-pressed={saved} title={saved ? "Hapus dari simpanan" : "Simpan formasi"} onClick={() => onBookmark(row.id)}><Bookmark className={saved ? "fill-primary text-primary" : "text-muted-foreground"} /></Button>
      <Button size="icon-sm" variant="ghost" aria-label={compared ? "Hapus dari perbandingan" : "Bandingkan formasi"} aria-pressed={compared} title={compared ? "Hapus dari perbandingan" : "Bandingkan formasi"} onClick={() => onCompare(row.id)}><GitCompareArrows className={compared ? "text-primary" : "text-muted-foreground"} /></Button>
      <Button size="icon-sm" variant="ghost" aria-label={expanded ? "Tutup rincian" : "Lihat rincian"} aria-expanded={expanded} title={expanded ? "Tutup rincian" : "Lihat rincian"} onClick={onExpand}><ChevronDown className={expanded ? "rotate-180" : ""} /></Button>
    </div>
  );
}

function RowDetails({ row }: { row: ListingPreview }) {
  return (
    <div className="space-y-3 py-1">
      <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
        <div><dt className="text-xs font-medium text-muted-foreground">Pendidikan</dt><dd className="mt-1 break-words">{[...new Set(row.education.map((entry) => [entry.raw, entry.condition].filter(Boolean).join(" · ")))].join("; ") || dash}</dd></div>
        <div><dt className="text-xs font-medium text-muted-foreground">Penempatan</dt><dd className="mt-1">{row.placement ?? dash}</dd></div>
        <div><dt className="text-xs font-medium text-muted-foreground">Penghasilan</dt><dd className="mt-1">{income(row)}</dd></div>
        <div><dt className="text-xs font-medium text-muted-foreground">Tenggat</dt><dd className="mt-1">{deadline(row)}</dd></div>
      </dl>
      {row.requirements_text && <p className="line-clamp-3 whitespace-pre-line text-muted-foreground">{row.requirements_text}</p>}
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {row.source_references.map((ref, i) => <li key={`${ref.document_id}-${ref.page_number}-${i}`}>{ref.page_number === null ? <a className="text-primary underline" href={ref.url}>{ref.file_name}</a> : <Link className="text-primary underline underline-offset-2" prefetch={false} href={`/dokumen/${encodeURIComponent(ref.document_id)}?page=${ref.page_number}`}>{ref.file_name} · hal. {ref.page_number}</Link>}</li>)}
      </ul>
      <Button asChild size="sm" variant="outline"><Link prefetch={false} href={recordLink(row)}>Buka detail formasi</Link></Button>
    </div>
  );
}

const labels: Record<string, string> = {
  selection: "Pilihan", position: "Jabatan", agency: "Instansi", placement: "Penempatan",
  education: "Pendidikan", category: "Kebutuhan", quota: "Kuota", compensation: "Penghasilan",
  deadline: "Tenggat", status: "Verifikasi", actions: "Aksi", province: "Provinsi", city: "Kabupaten/kota",
  level: "Jenjang", match: "Bukti kualifikasi", gpa: "IPK min.", age: "Usia maks.", registration: "Pendaftaran", source: "PDF sumber",
};
const sortable = new Set(["position", "agency", "quota", "compensation", "deadline", "placement", "status", "age", "gpa"]);
const coreRowModel = getCoreRowModel();

function pinStyle(column: Column<ListingPreview>, header = false): CSSProperties {
  const pinned = column.getIsPinned();
  return {
    width: column.getSize(),
    position: pinned ? "sticky" : undefined,
    left: pinned === "left" ? column.getStart("left") : undefined,
    right: pinned === "right" ? column.getAfter("right") : undefined,
    zIndex: pinned ? header ? 4 : 2 : undefined,
    boxShadow: pinned ? `inset ${pinned === "left" ? "-1px" : "1px"} 0 var(--border)` : undefined,
  };
}

function groupLabel(row: ListingPreview, group: Group) {
  return (group === "category" ? row.need_type.raw : group === "agency" ? row.agency : group === "province" ? row.province :
    group === "position" ? row.position : group === "level"
      ? [...new Set(row.education.flatMap(entry => entry.level ? [entry.level] : []))].sort().join(" / ") || null : null) ?? "Belum diketahui";
}

export type View = "auto" | "table" | "cards";
export function Results({ rows, view, group, sort, sortThen, onSort, onNotice, educationFilter, ...props }: RowProps & {
  rows: ListingPreview[]; view: View; group: Group; sort: Sort; sortThen: Sort[]; onSort: (sort: Sort, add?: boolean) => void;
  onNotice: (message: string) => void;
  educationFilter: Pick<SearchState, "include" | "text">;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const toggleExpand = (id: string) => setExpanded((previous) => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const check = (row: ListingPreview) => <input type="checkbox" className="size-4 accent-primary" aria-label={`Pilih ${row.position} · ${row.agency_short}`} checked={props.selection.has(row.id)} onChange={() => props.onSelect(row.id)} />;
  const actions = (row: ListingPreview) => <RowActions row={row} expanded={expanded.has(row.id)} onExpand={() => toggleExpand(row.id)} {...props} />;
  const titleWithMatch = (row: ListingPreview) => {
    const { level = [], program = [], educationMatch = [] } = educationFilter.include;
    if (!level.length && !program.length) return title(row);
    const contains = (values: string[], value: string | null) => !values.length || values.some(entry =>
      entry.localeCompare(value ?? "", "id", { sensitivity: "base" }) === 0);
    const eligible = row.education.filter(q => contains(level, q.level) && contains(program, q.program) && contains(educationMatch, q.match));
    const match = educationFilter.text.educationMode !== "all" || program.every(p => eligible.some(q => contains([p], q.program)));
    const label = !match || !eligible.length ? "Perlu verifikasi" :
      eligible.every(q => q.match === "explicit") ? "Diterima berdasarkan ketentuan tertulis" : "Sesuai kualifikasi pendidikan";
    return <>{title(row)}<span className="mt-1 block text-xs text-muted-foreground">{label}</span></>;
  };
  const columns: ColumnDef<ListingPreview>[] = [
    { id: "selection", size: 49, enableHiding: false, enableResizing: false, cell: ({ row }) => check(row.original) },
    { id: "position", size: 218, enableHiding: false, accessorKey: "position", cell: ({ row }) => titleWithMatch(row.original) },
    { id: "agency", size: 115, accessorKey: "agency", cell: ({ row }) => row.original.agency_short || row.original.agency },
    { id: "placement", size: 147, accessorKey: "placement", cell: ({ row }) => <span className="line-clamp-2">{row.original.province ?? row.original.placement ?? dash}</span> },
    { id: "education", size: 185, cell: ({ row }) => <span className="line-clamp-2">{education(row.original)}</span> },
    { id: "level", size: 94, cell: ({ row }) => [...new Set(row.original.education.flatMap(q => q.level ? [q.level] : []))].join(", ") || dash },
    { id: "match", size: 152, cell: ({ row }) => row.original.education.some(q => q.match === "explicit") ? "Memuat ketentuan tertulis" : row.original.education.length ? "Tercantum di sumber" : dash },
    { id: "category", size: 119, cell: ({ row }) => row.original.need_type.raw },
    { id: "quota", size: 79, accessorKey: "quota", cell: ({ row }) => <span className="font-semibold tabular-nums">{integer.format(row.original.quota)}</span> },
    { id: "compensation", size: 173, cell: ({ row }) => income(row.original) },
    { id: "deadline", size: 128, cell: ({ row }) => deadline(row.original) },
    { id: "province", size: 142, accessorKey: "province", cell: ({ row }) => row.original.province ?? dash },
    { id: "city", size: 138, accessorKey: "city", cell: ({ row }) => row.original.city ?? dash },
    { id: "gpa", size: 88, cell: ({ row }) => row.original.minimum_gpa?.toLocaleString("id-ID") ?? dash },
    { id: "age", size: 88, cell: ({ row }) => row.original.maximum_age ?? dash },
    { id: "registration", size: 130, cell: ({ row }) => registrationStates[registrationStatus(row.original, registrationDate(new Date(), row.original.timezone))] },
    { id: "source", size: 140, cell: ({ row }) => {
      const ref = row.original.source_references[0];
      if (ref?.page_number === null) return <a className="text-primary underline" href={ref.url}>{ref.file_name}</a>;
      return ref ? <Link className="text-primary underline underline-offset-2" prefetch={false}
        href={`/dokumen/${encodeURIComponent(ref.document_id)}?page=${ref.page_number}`}>{ref.file_name} · {ref.page_number}</Link> : dash;
    } },
    { id: "status", size: 145, cell: ({ row }) => quality(row.original) },
    { id: "actions", size: 120, enableHiding: false, enableResizing: false, cell: ({ row }) => actions(row.original) },
  ];
  // ponytail: keep the v8 table local. Remove this suppression when the table uses a compiler-compatible adapter.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    columns, data: rows, getRowId: (row) => row.id, getCoreRowModel: coreRowModel, columnResizeMode: "onChange",
    initialState: { columnVisibility: { compensation: false, deadline: false, status: false, province: false,
      city: false, level: false, match: false, gpa: false, age: false, registration: false, source: false },
    columnPinning: { left: ["selection"], right: ["quota", "actions"] } },
    defaultColumn: { minSize: 65, maxSize: 520 },
  });
  const [sortKey, direction] = sort.split(".");
  function header(column: Column<ListingPreview>): ReactNode {
    if (column.id === "selection") {
      const all = rows.every((row) => props.selection.has(row.id));
      const partial = !all && rows.some((row) => props.selection.has(row.id));
      return <input type="checkbox" className="size-4 accent-primary" aria-label="Pilih semua di halaman ini" checked={all}
        ref={(input) => { if (input) input.indeterminate = partial; }} onChange={props.onSelectPage} />;
    }
    if (!sortable.has(column.id)) return labels[column.id];
    const order = [sort, ...sortThen].findIndex(value => value.startsWith(`${column.id}.`));
    const active = order < 0 ? undefined : [sort, ...sortThen][order].endsWith(".asc");
    const Icon = active === undefined ? ArrowUpDown : active ? ArrowUp : ArrowDown;
    return <button type="button" title="Tahan Shift untuk menambah urutan" className="inline-flex min-h-7 items-center gap-1 text-left hover:text-foreground"
      onClick={(event) => onSort(`${column.id}.${active ? "desc" : "asc"}` as Sort, event.shiftKey)}>
      {labels[column.id]} <Icon className="size-3 shrink-0" aria-hidden />{order > 0 ? <span aria-label={`Urutan ${order + 1}`}>{order + 1}</span> : null}
    </button>;
  }

  return (
    <>
      <div className={view === "cards" ? "hidden" : view === "auto" ? "hidden md:block" : ""}>
        <details className="group relative mb-2 w-fit">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium [&::-webkit-details-marker]:hidden"><Columns3 className="size-4 text-muted-foreground" aria-hidden /> Kolom <ChevronDown className="size-3 group-open:rotate-180" aria-hidden /></summary>
          <div className="absolute left-0 z-20 mt-1 w-64 space-y-1 rounded-lg border border-border bg-popover p-2 shadow-lg">
            {table.getAllLeafColumns().filter((column) => column.id !== "selection" && column.id !== "actions").map((column) => (
              <div key={column.id} className="flex items-center justify-between gap-2 px-1 py-0.5 text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" checked={column.getIsVisible()} disabled={!column.getCanHide()} onChange={column.getToggleVisibilityHandler()} className="size-3.5 accent-primary" /> {labels[column.id]}</label>
                <select aria-label={`Sematkan kolom ${labels[column.id]}`} className={input} value={column.getIsPinned() || ""} onChange={(event) => column.pin(event.target.value === "left" ? "left" : event.target.value === "right" ? "right" : false)}>
                  <option value="">Lepas</option><option value="left">Kiri</option><option value="right">Kanan</option>
                </select>
              </div>
            ))}
          </div>
        </details>
        <div className="max-h-[min(65vh,52rem)] overflow-auto rounded-xl border border-border bg-card">
          <table className="table-fixed border-separate border-spacing-0 text-sm" style={{ width: table.getTotalSize(), minWidth: "100%" }}>
            <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
              {table.getHeaderGroups().map((headerGroup) => <tr key={headerGroup.id}>{headerGroup.headers.map((item) => (
                <th key={item.id} scope="col" aria-sort={sortKey === item.column.id ? direction === "asc" ? "ascending" : "descending" : undefined}
                  style={pinStyle(item.column, true)} className="relative border-b border-border bg-muted px-3 py-2 text-left font-semibold">
                  {header(item.column)}
                  {item.column.getCanResize() && <button type="button" aria-label={`Ubah lebar kolom ${labels[item.column.id]}`} title="Seret untuk mengubah lebar kolom"
                    className="absolute inset-y-0 -right-1 z-10 w-2 touch-none cursor-col-resize hover:bg-primary/40"
                    onMouseDown={item.getResizeHandler()} onTouchStart={item.getResizeHandler()} onDoubleClick={() => item.column.resetSize()}
                    onKeyDown={(event) => {
                      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                      event.preventDefault();
                      const size = Math.min(520, Math.max(65, item.column.getSize() + (event.key === "ArrowRight" ? 12 : -12)));
                      table.setColumnSizing((current) => ({ ...current, [item.column.id]: size }));
                    }} />}
                </th>
              ))}</tr>)}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((entry, i, entries) => {
                const row = entry.original;
                const cells = entry.getVisibleCells();
                return <Fragment key={row.id}>
                  {group !== "none" && (i === 0 || groupLabel(entries[i - 1].original, group) !== groupLabel(row, group)) && <tr><th colSpan={cells.length} scope="rowgroup" className="border-b border-border bg-muted/75 px-3 py-2 text-left text-xs font-semibold">{groupLabel(row, group)}</th></tr>}
                  <tr className="group">
                    {cells.map((cell) => <td key={cell.id} style={pinStyle(cell.column)} className="border-b border-border bg-card px-3 py-2 align-middle group-hover:bg-muted">
                      {cell.column.id === "actions" || cell.column.id === "selection" ? flexRender(cell.column.columnDef.cell, cell.getContext()) :
                        <div className="group/cell relative">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          <button type="button" className="absolute -right-1 top-0.5 grid size-6 place-items-center rounded bg-card text-primary opacity-0 shadow-sm group-hover/cell:opacity-100 focus-visible:opacity-100"
                            aria-label={`Salin ${labels[cell.column.id]}`} title="Salin nilai sel" onClick={async (event) => {
                              const value = event.currentTarget.parentElement?.innerText.trim();
                              if (!value) return;
                              try {
                                await navigator.clipboard.writeText(value);
                                onNotice("Nilai disalin.");
                              } catch {
                                onNotice("Browser tidak dapat menyalin nilai.");
                              }
                            }}><Copy size={13} aria-hidden /></button>
                        </div>}
                    </td>)}
                  </tr>
                  {expanded.has(row.id) && <tr><td colSpan={cells.length} className="border-b border-border bg-muted/50 px-4 py-3"><RowDetails row={row} /></td></tr>}
                </Fragment>;
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className={view === "table" ? "hidden" : view === "auto" ? "space-y-2 md:hidden" : "space-y-2"}>
        {rows.map((row, i) => (
          <Fragment key={row.id}>
            {group !== "none" && (i === 0 || groupLabel(rows[i - 1], group) !== groupLabel(row, group)) && <h3 className="rounded-md bg-muted px-3 py-2 text-sm font-semibold">{groupLabel(row, group)}</h3>}
            <article className="space-y-2 rounded-xl border border-border bg-card p-3.5 text-sm">
              <div className="flex items-start gap-3">
                <div className="mt-1">{check(row)}</div>
                <div className="min-w-0 flex-1">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">{row.agency_short}</p>
                  {titleWithMatch(row)}
                </div>
                <span className="whitespace-nowrap rounded-md bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">{integer.format(row.quota)} kuota</span>
              </div>
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5 shrink-0" aria-hidden /> {row.province ?? row.placement ?? "Penempatan belum diketahui"}</p>
              <p className="line-clamp-2 text-xs">{education(row)}</p>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex flex-wrap gap-1 text-xs text-muted-foreground"><span className="rounded bg-muted px-1.5 py-0.5">{row.need_type.raw}</span>{quality(row)}</div>{actions(row)}
              </div>
              {expanded.has(row.id) && <div className="border-t border-border pt-2"><RowDetails row={row} /></div>}
            </article>
          </Fragment>
        ))}
      </div>
    </>
  );
}







