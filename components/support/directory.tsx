import Link from "next/link";
import type { ListingRow } from "@/lib/data/schema";
import { actionClass, Empty, fieldClass, linkClass, number, Panel, scopeLabel } from "./ui";

type Entry = { key: string; label: string; filters: Record<string, string> };
type Group = Entry & { rows: Map<string, ListingRow> };
export type DirectoryQuery = { q?: string; jenis?: string; pilih?: string; halaman?: string };

const collator = new Intl.Collator("id", { sensitivity: "base", numeric: true });

function aggregate(rows: ListingRow[], entries: (row: ListingRow) => Entry[]): Group[] {
  const groups = new Map<string, Group>();
  for (const row of rows) {
    for (const entry of entries(row)) {
      const group = groups.get(entry.key) ?? { ...entry, rows: new Map() };
      group.rows.set(row.id, row);
      groups.set(entry.key, group);
    }
  }
  return [...groups.values()].sort((a, b) => collator.compare(a.label, b.label));
}

function totals(rows: Iterable<ListingRow>) {
  let quota = 0;
  let allocations = 0;
  for (const row of rows) { quota += row.quota; allocations++; }
  return `${number(allocations)} formasi · ${number(quota)} kuota`;
}

function entry(value: string | null, key: string): Entry[] {
  return value?.trim() ? [{ key: value, label: value, filters: { [key]: value } }] : [];
}

function entriesFor(type: string): (row: ListingRow) => Entry[] {
  const kinds: Record<string, (row: ListingRow) => Entry[]> = {
    jenjang: (row) => row.education.flatMap((item) => entry(item.level, "level")),
    prodi: (row) => row.education.map(({ key, program, level, raw }) => ({
      key, label: [level, program].filter(Boolean).join(" ") || raw,
      filters: { ...(level ? { level } : {}), ...(program ? { program } : {}), ...(!level && !program ? { q: raw } : {}) },
    })),
    provinsi: (row) => [...new Set([row.province, ...row.alternative_provinces])].flatMap((province) => entry(province, "province")),
    kota: (row) => entry(row.city, "city"),
    pulau: (row) => entry(row.island, "island"),
    wilayah: (row) => entry(row.region, "region"),
    cakupan: (row) => entry(row.placement_scope, "scope").map((item) => ({ ...item, label: scopeLabel(item.label) })),
    unit: (row) => entry(row.unit, "unit"),
    instansi: (row) => entry(row.agency, "agency"),
    jabatan: (row) => entry(row.position, "position"),
  };
  return kinds[type];
}

const directories = {
  pendidikan: { prodi: "Program studi", jenjang: "Jenjang" },
  lokasi: { provinsi: "Provinsi", kota: "Kabupaten/kota", pulau: "Pulau", wilayah: "Wilayah", unit: "Unit penempatan", cakupan: "Cakupan penempatan" },
};

function Breakdown({ title, parent, filters, type }: { title: string; parent: ListingRow[]; filters: Record<string, string>; type: string }) {
  const groups = aggregate(parent, entriesFor(type)).sort((a, b) => b.rows.size - a.rows.size || collator.compare(a.label, b.label));
  return <Panel title={title}>
    {!groups.length && <p className="text-sm text-muted-foreground">Belum tercatat.</p>}
    <ul className="max-h-72 divide-y divide-border overflow-y-auto border-border">
      {groups.map((group) => <li key={group.key} className="py-2 text-sm">
        <Link className={linkClass} href={`/formasi?${new URLSearchParams({ ...filters, ...group.filters })}`}>{group.label}</Link>
        <p className="text-muted-foreground">{totals(group.rows.values())}</p>
      </li>)}
    </ul>
  </Panel>;
}

export default function Directory({ mode, rows, query }: { mode: keyof typeof directories; rows: ListingRow[]; query: DirectoryQuery }) {
  const options = Object.entries(directories[mode]);
  const type = options.find(([key]) => key === query.jenis)?.[0] ?? options[0][0];
  const groups = aggregate(rows, entriesFor(type));
  const selected = groups.find((group) => group.key === query.pilih);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 300) : "";
  const filtered = groups.filter((group) => !q || group.label.toLocaleLowerCase("id").includes(q.toLocaleLowerCase("id")));
  const size = 24;
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const page = Math.max(1, Math.min(pages, Math.floor(Number(query.halaman)) || 1));
  const href = (newParams: Record<string, string>) => `/${mode}?${new URLSearchParams({ jenis: type, ...(q ? { q } : {}), ...newParams })}`;
  const covered = new Map(filtered.flatMap((group) => [...group.rows]));
  const separate = mode === "pendidikan" ? "Program pendidikan dapat berbagi satu kuota." : "Penempatan alternatif dapat tercantum di beberapa provinsi.";

  if (selected) {
    const parent = [...selected.rows.values()];
    return <div className="space-y-4">
      <Link className={linkClass} href={href({ halaman: String(page) })}>← Kembali ke daftar</Link>
      <Panel title={selected.label}>
        <p className="text-sm">{totals(parent)}</p>
        <Link className={actionClass} href={`/formasi?${new URLSearchParams(selected.filters)}`}>Telusuri formasi</Link>
      </Panel>
      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        <Breakdown title="Instansi" parent={parent} type="instansi" filters={selected.filters} />
        <Breakdown title="Jabatan" parent={parent} type="jabatan" filters={selected.filters} />
        <Breakdown title={mode === "pendidikan" ? "Provinsi" : "Pendidikan"} parent={parent} type={mode === "pendidikan" ? "provinsi" : "prodi"} filters={selected.filters} />
      </div>
    </div>;
  }

  return <div className="space-y-4">
    <form className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Kelompok<select className={fieldClass} name="jenis" defaultValue={type}>
        {options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="grid gap-1 text-sm">Cari<input className={fieldClass} name="q" type="search" defaultValue={q} maxLength={300} /></label>
      <button className={actionClass} type="submit">Tampilkan</button>
    </form>
    <p className="text-sm text-muted-foreground">{number(filtered.length)} kelompok · {totals(covered.values())} di kelompok ini. {separate} Total menghitung tiap formasi sekali.</p>
    {!filtered.length ? <Empty>Tidak ada kelompok yang cocok dengan pencarian.</Empty> :
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.slice((page - 1) * size, page * size).map((group) => <li key={group.key} className="space-y-1 rounded-lg border border-border bg-card p-4">
          <Link className={linkClass} href={href({ pilih: group.key, halaman: String(page) })}>{group.label}</Link>
          <p className="text-sm text-muted-foreground">{totals(group.rows.values())}</p>
        </li>)}
      </ul>
    }
    {pages > 1 && <nav className="flex items-center gap-3" aria-label="Halaman kelompok">
      {page > 1 && <Link className={actionClass} href={href({ halaman: String(page - 1) })}>Sebelumnya</Link>}
      <span className="text-sm">Halaman {number(page)} dari {number(pages)}</span>
      {page < pages && <Link className={actionClass} href={href({ halaman: String(page + 1) })}>Berikutnya</Link>}
    </nav>}
  </div>;
}
