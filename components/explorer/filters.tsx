"use client";

import { useId, useState } from "react";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { FacetOption, FacetOptions } from "@/lib/search/engine";
import { facetKeys, facets, numericFilters, numericKeys, registrationStates, textFilters, type Facet, type SearchState } from "@/lib/search/state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const primary = new Set<Facet>(["agency", "province", "level", "category"]);
const verification: Record<string, string> = { verified: "Terverifikasi", needs_review: "Perlu tinjauan", unresolved: "Belum terverifikasi" };
const educationMatch: Record<string, string> = { exact: "Sesuai kualifikasi pendidikan", explicit: "Diterima berdasarkan ketentuan tertulis" };
export const facetValue = (key: Facet, value: string) => (key === "status" ? verification[value] : key === "educationMatch" ? educationMatch[value] : value) ?? value;

function FacetField({ facet, options, include, exclude, onChange }: {
  facet: Facet; options: FacetOption[]; include: string[]; exclude: string[];
  onChange: (facet: Facet, value: string, exclude: boolean) => void;
}) {
  const [filter, setFilter] = useState("");
  const [omit, setOmit] = useState(false);
  const [limit, setLimit] = useState(12);
  const id = useId();
  const active = [...new Set([...include, ...exclude])];
  const possible = [...active.map((value) => options.find((entry) => entry.value === value) ?? { value, count: 0 }),
    ...options.filter((entry) => !active.includes(entry.value))];
  const available = possible.filter(({ value }) => facetValue(facet, value).toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <details className="group border-b border-border last:border-0" open={primary.has(facet) || active.length > 0 || undefined}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-2.5 text-sm font-medium lg:min-h-0 [&::-webkit-details-marker]:hidden">
        {facets[facet]} {active.length > 0 && <span className="ml-auto text-primary">{active.length}</span>}
        <ChevronDown className="size-3.5 text-muted-foreground group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pb-2">
        {possible.length > 9 && (
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" aria-hidden />
            <Input className="h-8 pl-8 text-xs" aria-label={`Cari ${facets[facet].toLowerCase()}`} placeholder="Cari pilihan" value={filter} onChange={(event) => { setFilter(event.target.value); setLimit(12); }} />
          </div>
        )}
        <div className="max-h-48 overflow-y-auto pr-1">
          {available.length === 0 && <p className="py-2 text-xs text-muted-foreground">Tidak ada pilihan</p>}
          {available.slice(0, limit).map(({ value, count }, index) => {
            const checked = (omit ? exclude : include).includes(value);
            return (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded px-0.5 py-1 text-xs hover:bg-muted/60 lg:min-h-8" key={value} htmlFor={`${id}-${index}`}>
                <input id={`${id}-${index}`} type="checkbox" checked={checked} onChange={() => onChange(facet, value, omit)} className="size-3.5 shrink-0 accent-primary" />
                <span className="min-w-0 flex-1 break-words">{facetValue(facet, value)}</span>
                <span className="tabular-nums text-muted-foreground">{count.toLocaleString("id-ID")}</span>
              </label>
            );
          })}
          {available.length > limit && <button type="button" className="my-1 text-xs font-medium text-primary underline-offset-2 hover:underline" onClick={() => setLimit(limit + 30)}>Lihat lainnya</button>}
        </div>
        {possible.length > 0 && <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2 text-xs text-muted-foreground lg:min-h-8"><input type="checkbox" checked={omit} onChange={(event) => setOmit(event.target.checked)} className="size-3.5 accent-primary" /> Kecualikan pilihan{!omit && exclude.length > 0 ? ` (${exclude.length})` : ""}</label>}
      </div>
    </details>
  );
}

interface FilterProps {
  state: SearchState;
  values: Partial<Record<keyof typeof numericFilters | keyof typeof textFilters, string | null>>;
  options: FacetOptions;
  bookmarked: boolean;
  profile: boolean;
  hasProfile: boolean;
  onPrivate: (key: "bookmarked" | "profile", checked: boolean) => void;
  onFacet: (facet: Facet, value: string, exclude: boolean) => void;
  onValue: (key: string, value: string | null) => void;
  onReset: () => void;
}

export function FilterPanel({ state, values, options, bookmarked, profile, hasProfile, onPrivate, onFacet, onValue, onReset }: FilterProps) {
  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="size-4" aria-hidden /> Filter</h2>
        <button type="button" className="text-xs font-medium text-primary underline-offset-2 hover:underline" onClick={onReset}>Atur ulang</button>
      </div>
      <div className="space-y-1 border-b border-border py-2 text-xs">
        <label className="flex min-h-11 items-center gap-2 lg:min-h-8"><input type="checkbox" className="size-3.5 accent-primary" checked={bookmarked} onChange={(event) => onPrivate("bookmarked", event.target.checked)} /> Hanya formasi tersimpan</label>
        <label className="flex min-h-11 items-center gap-2 lg:min-h-8"><input type="checkbox" className="size-3.5 accent-primary" checked={profile} disabled={!hasProfile} onChange={(event) => onPrivate("profile", event.target.checked)} /> Sesuai profil saya</label>
        {!hasProfile && <p className="pb-1 text-muted-foreground">Isi profil untuk memakai filter ini.</p>}
        {profile && <p className="pb-1 text-muted-foreground">Menampilkan kecocokan yang didukung data sumber.</p>}
      </div>
      {(["agency", "province", "level", "category", ...facetKeys.filter((key) => !primary.has(key))] as Facet[]).map((key) => (
        <FacetField key={key} facet={key} options={options[key] ?? []} include={state.include[key] ?? []} exclude={state.exclude[key] ?? []} onChange={onFacet} />
      ))}
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between pt-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
          Persyaratan dan jadwal <ChevronDown className="size-3.5 text-muted-foreground group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-3 grid gap-2">
          {numericKeys.map((key) => <label key={key} className="text-xs text-muted-foreground">{numericFilters[key]}<Input className="mt-1 h-8" type="number" min={0} step={key.startsWith("gpa") ? ".01" : "1"} value={values[key] ?? ""} onChange={(event) => onValue(key, event.target.value || null)} /></label>)}
          <label className="text-xs text-muted-foreground">Gabungan program studi
            <select className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-foreground" value={values.educationMode ?? ""} onChange={(event) => onValue("educationMode", event.target.value || null)}>
              <option value="">Salah satu pilihan</option><option value="all">Semua pilihan</option>
            </select>
          </label>
          <label className="flex min-h-8 items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" className="size-3.5 accent-primary" checked={values.relatedEducation === "include"}
              onChange={event => onValue("relatedEducation", event.target.checked ? "include" : null)} />
            Sertakan pendidikan terkait yang perlu verifikasi
          </label>
          {(["requirement", "deadlineAfter", "deadlineBefore"] as const).map((key) => <label key={key} className="text-xs text-muted-foreground">{textFilters[key]}<Input className="mt-1 h-8" type={key === "requirement" ? "text" : "date"} value={values[key] ?? ""} onChange={(event) => onValue(key, event.target.value || null)} /></label>)}
          <label className="text-xs text-muted-foreground">Status pendaftaran
            <select aria-label="Status pendaftaran" className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-foreground" value={values.registration ?? ""} onChange={(event) => onValue("registration", event.target.value || null)}>
              <option value="">Semua status</option>
              {Object.entries(registrationStates).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">Jadwal
            <select className="mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-foreground" value={values.schedule ?? ""} onChange={(event) => onValue("schedule", event.target.value || null)}>
              <option value="">Semua jadwal</option><option value="dated">Ada tenggat</option><option value="tentative">Tentatif</option><option value="unknown">Tenggat belum diketahui</option>
            </select>
          </label>
        </div>
      </details>
    </>
  );
}

export function FilterSheet({ count, ...props }: FilterProps & { count: number }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild><Button variant="outline" className="lg:hidden"><SlidersHorizontal className="size-4" /> Filter{count ? ` (${count})` : ""}</Button></Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[min(90vw,22rem)] flex-col border-r border-border bg-background shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <Dialog.Title className="font-semibold">Filter formasi</Dialog.Title>
            <Dialog.Description className="sr-only">Pilih filter untuk mempersempit hasil pencarian.</Dialog.Description>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Tutup filter"><X className="size-4" /></Button></Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-5"><FilterPanel {...props} /></div>
          <div className="border-t border-border p-4"><Dialog.Close asChild><Button className="w-full">Lihat hasil</Button></Dialog.Close></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}





