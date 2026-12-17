import { getData } from "../data/server";
import { createSearch, paginate } from "./engine";
import { listingPreview } from "./preview";
import { pdfArchive, parseSearch, searchParams } from "./state";

type Search = ReturnType<typeof createSearch>;
let cached: { snapshot: string; search: Search; archive?: Search; results: Map<string, ReturnType<Search>> } | undefined;

export function searchPublic(params: URLSearchParams) {
  const state = parseSearch(params);
  const data = getData();
  if (cached?.snapshot !== data.manifest.snapshot) {
    cached = { snapshot: data.manifest.snapshot, search: createSearch(data.listing), results: new Map() };
  }
  const key = searchParams({ ...state, page: 1, size: 25 }).toString();
  let result = state.text.registration ? undefined : cached.results.get(key);
  if (!result) {
    const search = pdfArchive(params) ? (cached.archive ??= createSearch(data.pdfListing)) : cached.search;
    result = search(state);
    if (cached.results.size >= 8) {
      const oldest = cached.results.keys().next().value;
      if (oldest !== undefined) cached.results.delete(oldest);
    }
    if (!state.text.registration) cached.results.set(key, result);
  }
  const page = paginate(result.rows, state.page, state.size);
  return { ...page, rows: page.rows.map(listingPreview), options: result.options };
}




