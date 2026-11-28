"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, GitCompareArrows } from "lucide-react";
import { toggleBookmark, toggleCompare, useLocal } from "@/lib/local/store";
import { actionClass } from "./ui";

export default function VacancyActions({ id }: { id: string }) {
  const { compare, bookmarks } = useLocal();
  const [limit, setLimit] = useState(false);
  const saved = Object.hasOwn(bookmarks, id);
  const compared = compare.includes(id);
  return <div className="flex flex-wrap gap-2">
    <button type="button" className={actionClass} aria-pressed={saved} onClick={() => toggleBookmark(id)}>
      <Bookmark size={16} className="mr-2" aria-hidden="true" />{saved ? "Tersimpan" : "Simpan"}
    </button>
    <button type="button" className={actionClass} aria-pressed={compared} onClick={() => setLimit(!toggleCompare(id))}>
      <GitCompareArrows size={16} className="mr-2" aria-hidden="true" />{compared ? "Hapus dari perbandingan" : "Bandingkan"}
    </button>
    {compare.length > 0 && <Link className={actionClass} href="/bandingkan">Lihat perbandingan ({compare.length})</Link>}
    {limit && compare.length >= 4 && <p role="status" className="w-full text-sm">Maksimal 4 formasi. Hapus satu pilihan untuk menambah formasi.</p>}
  </div>;
}
