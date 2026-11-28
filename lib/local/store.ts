"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

const profileSchema = z.object({
  relatedEducation: z.boolean().default(false),
  education: z.string().default(""), location: z.string().default(""), category: z.string().default(""),
  age: z.string().default(""),
  gpa: z.string().default(""),
  level: z.string().default(""), program: z.string().default(""),
  agency: z.string().default(""), minimumCompensation: z.string().default(""),
});
const bookmarkSchema = z.object({ notes: z.string(), group: z.string(), priority: z.enum(["rendah", "sedang", "tinggi"]) });
const stateSchema = z.object({
  profile: profileSchema.default(profileSchema.parse({})),
  bookmarks: z.record(z.string(), bookmarkSchema).default({}),
  compare: z.array(z.string()).default([]),
});
export type Profile = z.infer<typeof profileSchema>;
export type Bookmark = z.infer<typeof bookmarkSchema>;
type LocalState = { compare: string[]; bookmarks: Record<string, Bookmark>; profile: Profile };

const key = "cpns-formasi.local.v1";
export const emptyProfile = profileSchema.parse({});
const empty: LocalState = { compare: [], bookmarks: {}, profile: emptyProfile };
const newBookmark: Bookmark = { notes: "", group: "", priority: "sedang" };
let raw: string | null | undefined;
let snapshot = empty;
const listeners = new Set<() => void>();

function read() {
  try {
    const value = localStorage.getItem(key);
    if (value === raw) return snapshot;
    raw = value;
    const parsed = value ? stateSchema.safeParse(JSON.parse(value)) : undefined;
    snapshot = parsed?.success ? { ...parsed.data, compare: [...new Set(parsed.data.compare)].slice(0, 4) } : empty;
  } catch {
    // Local state can still be used when browser storage is blocked.
  }
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function write(value: LocalState) {
  const serialized = JSON.stringify(value);
  try {
    localStorage.setItem(key, serialized);
  } catch {
    // ponytail: retain changes in this tab if storage is unavailable.
    try { raw = localStorage.getItem(key); } catch { raw = undefined; }
    snapshot = value;
    listeners.forEach((listener) => listener());
    return;
  }
  raw = serialized;
  snapshot = value;
  listeners.forEach((listener) => listener());
}

export function useLocal() {
  return useSyncExternalStore(subscribe, read, () => empty);
}

export function toggleCompare(id: string) {
  const state = read();
  const exists = state.compare.includes(id);
  if (!exists && state.compare.length >= 4) return false;
  write({ ...state, compare: exists ? state.compare.filter((item) => item !== id) : [...state.compare, id] });
  return true;
}

export function toggleBookmark(id: string) {
  const state = read();
  const bookmarks = { ...state.bookmarks };
  if (Object.hasOwn(bookmarks, id)) delete bookmarks[id];
  else bookmarks[id] = newBookmark;
  write({ ...state, bookmarks });
}

export function updateBookmark(id: string, partial: Partial<Bookmark>) {
  const state = read();
  if (!Object.hasOwn(state.bookmarks, id)) return;
  write({ ...state, bookmarks: { ...state.bookmarks, [id]: { ...state.bookmarks[id], ...partial } } });
}

export function updateProfile(partial: Partial<Profile>) {
  const state = read();
  write({ ...state, profile: { ...state.profile, ...partial } });
}

