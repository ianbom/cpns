import type { ListingRow } from "../data/schema";
import type { Profile } from "../local/store";
import { assessProfile } from "../local/profile-match";
import { createSearch, paginate } from "./engine";
import { listingPreview, loadListings } from "./preview";
import { parseSearch, pdfArchive } from "./state";

export type PrivateFilters = { profile: Profile | null; filterProfile: boolean; bookmarks: string[] | null };
export type WorkerRequest =
  | { id: number; kind: "filter"; query: string; privateFilters: PrivateFilters }
  | { id: number; kind: "export"; query: string; privateFilters: PrivateFilters; selection?: string[]; all?: boolean };

let archive = false;
let dataset: Promise<ListingRow[]> | undefined;
let search: ReturnType<typeof createSearch> | undefined;

self.onmessage = async ({ data: request }: MessageEvent<WorkerRequest>) => {
  try {
    const params = new URLSearchParams(request.query);
    if (archive !== pdfArchive(params)) {
      archive = !archive;
      dataset = search = undefined;
    }
    const pending = dataset ??= loadListings(archive);
    const data = await pending;
    if (pending !== dataset) throw new Error("Indeks pencarian berganti");
    const { id, kind, privateFilters } = request;
    const { profile, filterProfile, bookmarks } = privateFilters;
    const selected = kind === "export" && request.selection ? new Set(request.selection) : null;
    if (kind === "export" && (selected || request.all)) {
      self.postMessage({ id, value: selected ? data.filter((row) => selected.has(row.id)) : data });
      return;
    }

    const state = parseSearch(params);
    const bookmarked = bookmarks ? new Set(bookmarks) : null;
    const assessments = new Map<string, ReturnType<typeof assessProfile>>();
    const assess = (row: ListingRow) => {
      if (!profile) return null;
      if (!assessments.has(row.id)) assessments.set(row.id, assessProfile(row, profile));
      return assessments.get(row.id) ?? null;
    };
    const run = bookmarked ? createSearch(data.filter(row => bookmarked.has(row.id))) : (search ??= createSearch(data));
    const result = run(state, (row) => {
      if (!profile || !filterProfile) return true;
      const assessment = assess(row);
      return assessment !== null && assessment.unconfirmed.length === 0;
    }, profile ? (row) => {
      const assessment = assess(row);
      if (!assessment) return null;
      return assessment.unconfirmed.length ? assessment.reasons.length : 100 + assessment.reasons.length;
    } : undefined);
    const page = paginate(result.rows, state.page, state.size);
    self.postMessage({ id, value: kind === "export" ? result.rows : { ...page, rows: page.rows.map(listingPreview), options: result.options } });
  } catch {
    if (archive === pdfArchive(new URLSearchParams(request.query))) dataset = search = undefined;
    self.postMessage({ id: request.id, error: "Data formasi gagal dimuat. Coba lagi." });
  }
};



