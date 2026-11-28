"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { BookmarkPlus, Clock3, Search, X } from "lucide-react";
import type { FacetOptions } from "@/lib/search/engine";
import { facetKeys, facets, parseSearch, sorts } from "@/lib/search/state";
import { facetValue } from "./filters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const storageKey = "cpns-formasi.searches.v1";
const empty = { recent: [] as string[], saved: [] as string[] };

function readSearches(): typeof empty {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    const valid = (list: unknown) => Array.isArray(list) ? list.filter((entry): entry is string => typeof entry === "string").slice(0, 12) : [];
    return { recent: valid(value?.recent), saved: valid(value?.saved) };
  } catch {
    return empty;
  }
}

function savedLabel(query: string) {
  const state = parseSearch(new URLSearchParams(query));
  const labels = facetKeys.flatMap((key) => [
    ...(state.include[key] ?? []).map((value) => `${facets[key]} ${facetValue(key, value)}`),
    ...(state.exclude[key] ?? []).map((value) => `Kecuali ${facetValue(key, value)}`),
  ]);
  return [state.q, ...labels].filter(Boolean).join(" · ") || (state.sort === "relevance" ? "Pencarian dengan filter" : sorts[state.sort]);
}

export function SearchBox({ q, options, onQuery, onRestore, activeQuery }: {
  q: string; options: FacetOptions; onQuery: (q: string, submit?: boolean) => void;
  onRestore: (query: string) => void; activeQuery: string;
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const [stored, setStored] = useState<typeof empty | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const searches = stored ?? empty;

  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      const target = event.target;
      if (event.key === "/" && !(target instanceof HTMLElement && (target.matches("input, textarea, select") || target.isContentEditable))) {
        event.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const presets = [
    { label: "Teknik Informatika", value: "Teknik Informatika" },
    { label: "D4 · Kemenkum", value: "jenjang:D4 instansi:Kemenkum" },
    { label: "BPK · Jawa Timur", value: 'instansi:BPK provinsi:"Jawa Timur"' },
  ];
  const term = q.trim().toLowerCase();
  const candidates = (["position", "program", "agency", "province"] as const).flatMap((key) =>
    (options[key] ?? []).filter(({ value }) => value.toLowerCase().includes(term))
      .slice(0, 3).map(({ value }) => ({ label: value, value })));
  const matches = term ? [...new Map(candidates.map((entry) => [entry.value, entry])).values()].slice(0, 7) : [
    ...searches.recent.slice(0, 4).map((value) => ({ label: value, value })),
    ...presets.filter(({ value }) => !searches.recent.includes(value)),
  ];

  const update = (key: keyof typeof empty, values: string[]) => {
    const next = { ...(stored ?? readSearches()), [key]: values };
    setStored(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep this tab usable. */ }
  };

  const submit = (value: string) => {
    const search = value.trim();
    if (search) update("recent", [search, ...(stored ?? readSearches()).recent.filter((item) => item !== search)].slice(0, 8));
    onQuery(search, true);
    setOpen(false);
    setIndex(-1);
  };

  function choose(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") { setOpen(false); setIndex(-1); }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!matches.length) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setIndex((current) => current < 0 && step < 0 ? matches.length - 1 : (current + step + matches.length) % matches.length);
    }
    if (event.key === "Enter" && open && matches[index]) {
      event.preventDefault();
      submit(matches[index].value);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); submit(q); }}>
        <div className="relative min-w-48 flex-[1_1_18rem]" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" aria-hidden />
          <Input ref={input} className="h-10 border-input bg-background pl-9 pr-12" aria-label="Cari formasi" placeholder="Cari jabatan, instansi, atau jurusan…" role="combobox" aria-autocomplete="list" aria-expanded={open && matches.length > 0}
            aria-controls={`${id}-options`} aria-activedescendant={open && matches[index] ? `${id}-option-${index}` : undefined}
            value={q} maxLength={300} onFocus={() => { setOpen(true); setStored((current) => current ?? readSearches()); }}
            onChange={(event) => { onQuery(event.target.value); setOpen(true); setIndex(-1); }} onKeyDown={choose} />
          {q ? <button type="button" aria-label="Kosongkan pencarian" className="absolute right-1 top-0.5 grid size-9 place-items-center rounded text-muted-foreground hover:text-foreground" onClick={() => { onQuery("", true); setIndex(-1); input.current?.focus(); }}><X className="size-4" /></button>
             : <kbd className="pointer-events-none absolute right-3 top-2.5 hidden rounded border border-border px-1.5 text-xs text-muted-foreground sm:inline">/</kbd>}
          <ul id={`${id}-options`} role="listbox" aria-label="Saran pencarian" hidden={!open || !matches.length}
            className="absolute top-full z-30 mt-1 w-full overflow-hidden rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
            {matches.map(({ label, value }, i) => <li id={`${id}-option-${i}`} key={value} role="option" aria-selected={index === i} className={`cursor-pointer rounded px-3 py-2 text-sm hover:bg-muted ${index === i ? "bg-muted" : ""}`} onMouseDown={(event) => event.preventDefault()} onClick={() => submit(value)}>{label}</li>)}
          </ul>
        </div>
        <Button type="submit" className="h-10">Cari</Button>
        <Button type="button" variant="outline" size="icon" className="size-10" aria-label="Pencarian tersimpan dan terbaru" aria-expanded={showHistory}
          onClick={() => { setStored((current) => current ?? readSearches()); setShowHistory(!showHistory); }}><Clock3 className="size-4" /></Button>
        <Button type="button" variant="outline" size="icon" className="size-10" disabled={!activeQuery} aria-label={searches.saved.includes(activeQuery) ? "Hapus pencarian tersimpan" : "Simpan pencarian ini"}
          aria-pressed={searches.saved.includes(activeQuery)} onClick={() => {
            const values = (stored ?? readSearches()).saved;
            update("saved", values.includes(activeQuery) ? values.filter((entry) => entry !== activeQuery) : [activeQuery, ...values].slice(0, 12));
          }}><BookmarkPlus className={`size-4 ${searches.saved.includes(activeQuery) ? "fill-primary text-primary" : ""}`} /></Button>
      </form>
      {showHistory && <div className="mt-3 space-y-2 border-t border-border pt-3 text-xs">
        <div className="flex flex-wrap items-center gap-2"><strong>Tersimpan</strong>{searches.saved.length === 0 && <span className="text-muted-foreground">Belum ada pencarian tersimpan.</span>}
          {searches.saved.map((value) => <button type="button" key={value} className="rounded-md border border-border px-2 py-1.5 text-left hover:bg-muted" onClick={() => { onRestore(value); setShowHistory(false); }}>{savedLabel(value)}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2"><strong>Terbaru</strong>{searches.recent.length === 0 && <span className="text-muted-foreground">Belum ada pencarian terbaru.</span>}
          {searches.recent.map((value) => <button type="button" key={value} className="rounded-md border border-border px-2 py-1.5 text-left hover:bg-muted" onClick={() => { submit(value); setShowHistory(false); }}>{value}</button>)}
        </div>
      </div>}
      <p className="mt-2.5 text-xs text-muted-foreground">Contoh <code className="wrap-anywhere">instansi:BPK provinsi:&quot;Jawa Timur&quot; kuota:&gt;=5</code></p>
    </div>
  );
}


