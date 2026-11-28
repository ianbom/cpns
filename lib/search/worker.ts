import type { ListingRow } from "../data/schema";
import type { Profile } from "../local/store";
import { assessProfile } from "../local/profile-match";
import { createSearch, paginate } from "./engine";
import { listingPreview } from "./preview";
import { parseSearch } from "./state";

export type PrivateFilters = { profile: Profile | null; filterProfile: boolean; bookmarks: string[] | null };
export type WorkerRequest =
  | { id: number; kind: "filter"; query: string; privateFilters: PrivateFilters }
  | { id: number; kind: "export"; query: string; privateFilters: PrivateFilters; selection?: string[]; all?: boolean };

let dataset: Promise<ListingRow[]> | undefined;
let search: ReturnType<typeof createSearch> | undefined;

self.onmessage = async ({ data: request }: MessageEvent<WorkerRequest>) => {
  try {
    dataset ??= fetch("/api/formasi?all=1").then((response) => {
      if (!response.ok) throw new Error("Data formasi gagal dimuat");
      return response.json() as Promise<ListingRow[]>;
    });
    const data = await dataset;
    const { id, kind, privateFilters } = request;
    const { profile, filterProfile, bookmarks } = privateFilters;
    const selected = kind === "export" && request.selection ? new Set(request.selection) : null;
    if (kind === "export" && (selected || request.all)) {
      self.postMessage({ id, value: selected ? data.filter((row) => selected.has(row.id)) : data });
      return;
    }

    search ??= createSearch(data);
    const state = parseSearch(new URLSearchParams(request.query));
    const bookmarked = bookmarks ? new Set(bookmarks) : null;
    const assessments = new Map<string, ReturnType<typeof assessProfile>>();
    const assess = (row: ListingRow) => {
      if (!profile) return null;
      if (!assessments.has(row.id)) assessments.set(row.id, assessProfile(row, profile));
      return assessments.get(row.id) ?? null;
    };
    const result = search(state, (row) => {
      if (bookmarked && !bookmarked.has(row.id)) return false;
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
    dataset = undefined;
    self.postMessage({ id: request.id, error: "Data formasi gagal dimuat. Coba lagi." });
  }
};



