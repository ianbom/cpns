"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { ArrowDownToLine, Bookmark, ChevronLeft, ChevronRight, GitCompareArrows, SearchX, X } from "lucide-react";
import { parseAsNativeArrayOf, parseAsString, useQueryStates } from "nuqs";
import { Button } from "@/components/ui/button";
import { toggleBookmark, toggleCompare, useLocal } from "@/lib/local/store";
import type { ListingRow } from "@/lib/data/schema";
import type { searchPublic } from "@/lib/search/server";
import { downloadListings } from "@/lib/search/export";
import { facetKeys, facets, groups, numericFilters, numericKeys, parseSearch, pdfArchive, registrationStates, searchParams, sorts, textFilters, textKeys, type Facet, type Sort } from "@/lib/search/state";
import type { PrivateFilters, WorkerRequest } from "@/lib/search/worker";
import { FilterPanel, FilterSheet, facetValue } from "./filters";
import { Results, type View } from "./results";
import { SearchBox } from "./search-box";

type Result = ReturnType<typeof searchPublic>;
type WorkerValue = Result | ListingRow[];
type Request = WorkerRequest extends infer T ? T extends WorkerRequest ? Omit<T, "id"> : never : never;
type ListKey = Facet | `omit_${Facet}` | "sortThen";
type ScalarKey = "q" | "sort" | "group" | "page" | "size" | (typeof numericKeys)[number] | (typeof textKeys)[number];
const listKeys: ListKey[] = [...facetKeys, ...facetKeys.map((key): ListKey => `omit_${key}`), "sortThen"];
const scalarKeys: ScalarKey[] = ["q", "sort", "group", "page", "size", ...numericKeys, ...textKeys];
const listParser = parseAsNativeArrayOf(parseAsString);
const parsers = {
  ...Object.fromEntries(listKeys.map((key) => [key, listParser])) as Record<ListKey, typeof listParser>,
  ...Object.fromEntries(scalarKeys.map((key) => [key, parseAsString])) as Record<ScalarKey, typeof parseAsString>,
};
const formatCount = new Intl.NumberFormat("id-ID");
const dropdown = "h-9 max-w-full rounded-md border border-border bg-card px-2 text-sm";
const emptySelections = new Set<string>();

function useSearchWorker() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, { resolve: (value: WorkerValue) => void; reject: (reason: Error) => void }>());
  const nextId = useRef(0);
  useEffect(() => {
    const requests = pending.current;
    return () => {
      worker.current?.terminate();
      worker.current = null;
      requests.forEach(({ reject }) => reject(new Error("Pencarian dihentikan")));
      requests.clear();
    };
  }, []);
  return useCallback((request: Request) => new Promise<WorkerValue>((resolve, reject) => {
    if (!worker.current) {
      worker.current = new Worker(new URL("../../lib/search/worker.ts", import.meta.url));
      worker.current.onmessage = ({ data }: MessageEvent<{ id: number; value: WorkerValue; error?: string }>) => {
        const callback = pending.current.get(data.id);
        pending.current.delete(data.id);
        if (data.error) callback?.reject(new Error(data.error)); else callback?.resolve(data.value);
      };
      worker.current.onerror = () => {
        pending.current.forEach((callback) => callback.reject(new Error("Pencarian lokal gagal")));
        pending.current.clear();
        worker.current?.terminate();
        worker.current = null;
      };
    }
    const id = nextId.current++;
    pending.current.set(id, { resolve, reject });
    worker.current.postMessage({ ...request, id });
  }), []);
}

export function Explorer({ initial, initialQuery }: { initial: Result; initialQuery: string }) {
  const [params, setParams] = useQueryStates(parsers, { history: "push" });
  const state = useMemo(() => {
    const values = new URLSearchParams();
    for (const key of listKeys) for (const value of params[key]) values.append(key, value);
    for (const key of scalarKeys) if (params[key] != null) values.set(key, params[key]);
    return parseSearch(values);
  }, [params]);
  const serialized = searchParams(state).toString();
  const savedQuery = searchParams({ ...state, page: 1 }).toString();
  const { profile, bookmarks, compare } = useLocal();
  const [bookmarked, setBookmarked] = useState(false);
  const [useProfile, setUseProfile] = useState(false);
  const hasProfile = Object.values(profile).some((value) => typeof value === "string" && value.trim());
  const profileSorting = [state.sort, ...(state.sortThen ?? [])].some(sort => sort.startsWith("profile."));
  const activeProfile = (useProfile || profileSorting) && hasProfile ? profile : null;
  const activeBookmarks = bookmarked ? bookmarks : null;
  const privateFilters: PrivateFilters = useMemo(() => ({
    profile: activeProfile,
    filterProfile: useProfile,
    bookmarks: activeBookmarks ? Object.keys(activeBookmarks) : null,
  }), [activeBookmarks, activeProfile, useProfile]);
  const privateKey = JSON.stringify(privateFilters);
  const privateMode = privateFilters.profile !== null || privateFilters.bookmarks !== null;
  const worker = useSearchWorker();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data: Result; failed?: boolean }>({ key: initialQuery, data: initial });
  const requestKey = privateMode ? `${serialized}:${privateKey}` : serialized;
  useEffect(() => {
    if (attempt === 0 && requestKey === initialQuery) return;
    let current = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const request = privateMode
        ? worker({ kind: "filter", query: serialized, privateFilters }) as Promise<Result>
        : fetch(`/api/formasi?${serialized}`, { signal: controller.signal }).then((response) => {
          if (!response.ok) throw new Error("Pencarian gagal");
          return response.json() as Promise<Result>;
        });
      request.then((data) => { if (current) setResult({ key: requestKey, data }); })
        .catch(() => { if (current) setResult((previous) => ({ ...previous, key: requestKey, failed: true })); });
    }, 160);
    return () => { current = false; controller.abort(); window.clearTimeout(timer); };
  }, [attempt, initialQuery, privateFilters, privateMode, requestKey, serialized, worker]);

  const shown = !privateMode && attempt === 0 && requestKey === initialQuery ? { key: initialQuery, data: initial } : result;
  const busy = shown.key !== requestKey;
  const failed = !busy && shown.failed;
  const { rows, options, count, page, pages } = shown.data;
  const [view, setView] = useState<View>("auto");
  const [selection, setSelection] = useState(emptySelections);
  const [notice, setNotice] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  const [scope, setScope] = useState<"filtered" | "all" | "selected">("filtered");
  const [format, setFormat] = useState<"csv" | "xlsx" | "json">("csv");

  function reset() {
    setBookmarked(false);
    setUseProfile(false);
    void setParams(null);
  }
  function updateQuery(q: string, submit = false) {
    void setParams({ q: (submit ? q.trim() : q) || null, page: null }, { history: submit ? "push" : "replace" });
  }
  function restore(query: string) {
    const values = new URLSearchParams(query);
    void setParams({
      ...Object.fromEntries(listKeys.map((key) => [key, values.getAll(key)])),
      ...Object.fromEntries(scalarKeys.map((key) => [key, values.get(key)])),
      page: null,
    });
  }
  function updateFacet(facet: Facet, value: string, exclude: boolean) {
    const key: ListKey = exclude ? `omit_${facet}` : facet;
    const other: ListKey = exclude ? facet : `omit_${facet}`;
    void setParams((current) => {
      const list = current[key];
      return { [key]: list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value].sort(),
        [other]: current[other].filter((entry) => entry !== value), page: null };
    });
  }
  function updateValue(key: string, value: string | null) {
    void setParams({ [key]: value, page: null }, { history: key === "requirement" || numericKeys.some((field) => field === key) ? "replace" : "push" });
  }
  function updateSort(sort: Sort, add = false) {
    if (!add || state.sort === "relevance") {
      void setParams({sort: sort === "relevance" ? null : sort, sortThen: [], page: null});
      return;
    }
    const column = sort.split(".")[0];
    const secondary = (state.sortThen ?? []).filter(entry => entry.split(".")[0] !== column);
    if (column === state.sort.split(".")[0]) void setParams({sort, sortThen: secondary, page: null});
    else void setParams({sortThen: [...secondary.slice(0, 2), sort], page: null});
  }
  function updatePrivate(key: "bookmarked" | "profile", checked: boolean) {
    if (key === "bookmarked") setBookmarked(checked); else setUseProfile(checked);
    void setParams({ page: null });
  }
  function select(ids: string[]) {
    setSelection((previous) => {
      const next = new Set(previous);
      const remove = ids.every((id) => previous.has(id));
      for (const id of ids) { if (remove) next.delete(id); else next.add(id); }
      return next;
    });
  }
  function saveSelection() {
    for (const id of selection) if (!Object.hasOwn(bookmarks, id)) toggleBookmark(id);
    setNotice(`${formatCount.format(selection.size)} formasi tersimpan.`);
  }
  function compareSelection() {
    let limit = false;
    for (const id of selection) {
      if (!compare.includes(id) && !toggleCompare(id)) { limit = true; break; }
    }
    setNotice(limit ? "Maksimal empat formasi dapat dibandingkan." : "Formasi ditambahkan ke perbandingan.");
  }
  function compareOne(id: string) {
    if (!toggleCompare(id)) setNotice("Maksimal empat formasi dapat dibandingkan.");
  }
  async function exportRows() {
    setExportBusy(true);
    setNotice("");
    try {
      if (format === "json" && scope === "all") {
        const link = document.createElement("a");
        link.href = pdfArchive(new URLSearchParams(serialized)) ? "/api/formasi?all=1&archive=1" : "/api/formasi?all=1";
        link.download = "formasi-cpns.json";
        link.click();
        return;
      }
      const resultRows = await worker({ kind: "export", query: serialized, privateFilters, all: scope === "all",
        selection: scope === "selected" ? Array.from(selection) : undefined }) as ListingRow[];
      if (resultRows.length) {
        await downloadListings(resultRows, format);
        setNotice(`${formatCount.format(resultRows.length)} formasi diekspor.`);
      } else setNotice("Tidak ada formasi untuk diekspor.");
    } catch {
      setNotice("Ekspor gagal. Coba lagi.");
    } finally {
      setExportBusy(false);
    }
  }

  const chips = [
    ...facetKeys.flatMap((key) => [
      ...(state.include[key] ?? []).map((value) => ({ id: `${key}:${value}`, label: `${facets[key]}: ${facetValue(key, value)}`, remove: () => updateFacet(key, value, false) })),
      ...(state.exclude[key] ?? []).map((value) => ({ id: `omit:${key}:${value}`, label: `Kecuali ${facetValue(key, value)}`, remove: () => updateFacet(key, value, true) })),
    ]),
    ...numericKeys.filter((key) => state.numeric[key] !== undefined).map((key) => ({ id: key, label: `${numericFilters[key]}: ${state.numeric[key]}`, remove: () => updateValue(key, null) })),
    ...textKeys.filter((key) => state.text[key]).map((key) => ({ id: key, label: `${textFilters[key]}: ${(key === "registration" ? (registrationStates as Record<string, string>)[state.text[key] ?? ""] : key === "schedule" ? ({ tentative: "Tentatif", dated: "Ada tenggat", unknown: "Tenggat belum diketahui" } as Record<string, string>)[state.text[key] ?? ""] : undefined) ?? state.text[key]}`, remove: () => updateValue(key, null) })),
    ...(bookmarked ? [{ id: "private-bookmarks", label: "Formasi tersimpan", remove: () => updatePrivate("bookmarked", false) }] : []),
    ...(useProfile && hasProfile ? [{ id: "private-profile", label: "Sesuai profil saya", remove: () => updatePrivate("profile", false) }] : []),
  ];
  const filterProps = { state, values: params, options, bookmarked, profile: useProfile && hasProfile, hasProfile, onPrivate: updatePrivate, onFacet: updateFacet, onValue: updateValue, onReset: reset };

  return (
    <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(0,1fr)]">
      <aside aria-label="Filter formasi" className="sticky top-[4.5rem] hidden max-h-[calc(100vh-5.5rem)] self-start overflow-y-auto rounded-xl border border-border bg-card p-3.5 lg:block">
        <FilterPanel {...filterProps} />
      </aside>
      <div className="min-w-0 space-y-3">
        <SearchBox q={params.q ?? ""} options={options} onQuery={updateQuery} onRestore={restore} activeQuery={savedQuery} />
        {chips.length > 0 && <div className="flex flex-wrap gap-1.5" aria-label="Filter aktif">
          {chips.map(({ id, label, remove }) => <button type="button" key={id} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-accent px-2.5 text-left text-xs font-medium text-accent-foreground hover:ring-1 hover:ring-primary" onClick={remove} aria-label={`Hapus filter ${label}`}>{label}<X className="size-3 shrink-0" aria-hidden /></button>)}
        </div>}
        <div className="sticky top-15 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <FilterSheet {...filterProps} count={chips.length} />
            <p className="text-sm text-muted-foreground" role="status">
              {busy ? "Memuat hasil…" : failed ? "Gagal memuat" : <><strong className="font-semibold text-foreground">{formatCount.format(count)}</strong> formasi</>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Urutkan formasi" className={dropdown} value={state.sort} onChange={(event) => updateSort(event.target.value as Sort)}>
              {Object.entries(sorts).map(([key, label]) => <option value={key} key={key}
                disabled={key.startsWith("profile.") && !hasProfile}>{label}</option>)}
            </select>
            <select aria-label="Kelompokkan formasi" className={dropdown} value={state.group} onChange={(event) => updateValue("group", event.target.value === "none" ? null : event.target.value)}>
              {Object.entries(groups).map(([key, label]) => <option value={key} key={key}>{key === "none" ? label : `Grup: ${label}`}</option>)}
            </select>
            <select aria-label="Tampilan hasil" className={dropdown} value={view} onChange={(event) => setView(event.target.value as View)}>
              <option value="auto">Otomatis</option><option value="table">Tabel</option><option value="cards">Kartu</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Popover.Root>
            <Popover.Trigger asChild><Button type="button" variant="outline" size="sm"><ArrowDownToLine className="text-muted-foreground" aria-hidden /> Ekspor</Button></Popover.Trigger>
            <Popover.Portal>
            <Popover.Content align="start" sideOffset={4} aria-label="Ekspor formasi" className="z-40 grid w-60 gap-2 rounded-lg border border-border bg-popover p-3 shadow-lg">
              <label className="grid gap-1 text-xs">Cakupan<select aria-label="Cakupan ekspor" className={dropdown} value={scope} onChange={(event) => setScope(event.target.value as typeof scope)}><option value="filtered">Hasil filter</option><option value="all">Semua formasi</option><option value="selected">Formasi dipilih</option></select></label>
              <label className="grid gap-1 text-xs">Format<select aria-label="Format" className={dropdown} value={format} onChange={(event) => setFormat(event.target.value as typeof format)}><option value="csv">CSV (UTF-8)</option><option value="xlsx">Excel (XLSX)</option><option value="json">JSON</option></select></label>
              <Button size="sm" onClick={() => void exportRows()} disabled={exportBusy || (scope === "selected" ? !selection.size : scope === "filtered" ? busy || !!failed || !count : false)}>{exportBusy ? "Menyiapkan…" : "Unduh"}</Button>
            </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          {compare.length > 0 && <Button asChild variant="outline" size="sm"><Link href="/bandingkan"><GitCompareArrows aria-hidden /> Bandingkan ({compare.length})</Link></Button>}
          {selection.size > 0 && <div className="flex flex-wrap items-center gap-1 text-sm">
            <span className="px-1 text-muted-foreground">{formatCount.format(selection.size)} dipilih</span>
            <Button variant="ghost" size="sm" onClick={saveSelection}><Bookmark aria-hidden /> Simpan</Button>
            <Button variant="ghost" size="sm" onClick={compareSelection}><GitCompareArrows aria-hidden /> Bandingkan pilihan</Button>
            <Button variant="ghost" size="icon-sm" onClick={() => setSelection(emptySelections)} aria-label="Hapus semua pilihan"><X /></Button>
          </div>}
          {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
        </div>
        <section aria-label="Hasil pencarian" aria-busy={busy}>
          {failed ? <div className="space-y-3 rounded-xl border border-border bg-card p-8 text-center"><p>Formasi gagal dimuat.</p><Button variant="outline" onClick={() => setAttempt((current) => current + 1)}>Coba lagi</Button></div>
            : rows.length ? <Results rows={rows} view={view} group={state.group} sort={state.sort} sortThen={state.sortThen ?? []} onSort={updateSort} onNotice={setNotice} educationFilter={state}
              selection={selection} bookmarks={bookmarks} compare={compare} onSelect={(id) => select([id])}
              onSelectPage={() => select(rows.map(({ id }) => id))} onBookmark={toggleBookmark} onCompare={compareOne} />
            : !busy && <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card px-4 py-12 text-center"><SearchX className="size-7 text-muted-foreground" aria-hidden /><h2 className="text-base font-semibold">Formasi tidak ditemukan</h2><p className="text-sm text-muted-foreground">Ubah kata kunci atau kurangi filter.</p><Button variant="outline" size="sm" className="mt-2" onClick={reset}>Atur ulang pencarian</Button></div>}
        </section>
        {!!count && !failed && <nav aria-label="Halaman hasil" className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">Per halaman<select className={dropdown} value={state.size} onChange={(event) => updateValue("size", event.target.value === "25" ? null : event.target.value)}>{[10, 25, 50, 100].map((size) => <option key={size}>{size}</option>)}</select></label>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon-sm" disabled={page <= 1 || busy} onClick={() => { void setParams({ page: page === 2 ? null : String(page - 1) }); }} aria-label="Halaman sebelumnya"><ChevronLeft /></Button>
            <span className="text-xs tabular-nums text-muted-foreground">Halaman {formatCount.format(page)} dari {formatCount.format(pages)}</span>
            <Button variant="outline" size="icon-sm" disabled={page >= pages || busy} onClick={() => { void setParams({ page: String(page + 1) }); }} aria-label="Halaman berikutnya"><ChevronRight /></Button>
          </div>
        </nav>}
      </div>
    </div>
  );
}







