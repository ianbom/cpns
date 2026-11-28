"use client";

import { Dialog } from "radix-ui";
import {
  ArrowLeftRight, ArrowUpRight, Bookmark, BriefcaseBusiness, Building2, CalendarDays,
  ChartNoAxesColumnIncreasing, ClipboardCheck, FileText, GraduationCap, LayoutGrid, MapPin,
  Menu, Moon, Search, Sun, UserRound, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocal } from "@/lib/local/store";
import { cn } from "@/lib/utils";

const groups = [
  { name: "Eksplorasi", links: [
    { href: "/", label: "Ringkasan", icon: LayoutGrid },
    { href: "/formasi", label: "Formasi", icon: BriefcaseBusiness },
    { href: "/instansi", label: "Instansi", icon: Building2 },
    { href: "/pendidikan", label: "Pendidikan", icon: GraduationCap },
    { href: "/lokasi", label: "Lokasi penempatan", icon: MapPin },
    { href: "/jadwal", label: "Jadwal seleksi", icon: CalendarDays },
  ] },
  { name: "Ruang kerja", links: [
    { href: "/bandingkan", label: "Bandingkan", icon: ArrowLeftRight },
    { href: "/tersimpan", label: "Tersimpan", icon: Bookmark },
    { href: "/profil", label: "Profil pelamar", icon: UserRound },
  ] },
  { name: "Referensi", links: [
    { href: "/dokumen", label: "Dokumen sumber", icon: FileText },
    { href: "/kualitas-data", label: "Kualitas data", icon: ClipboardCheck },
  ] },
];

const links = groups.flatMap((group) => group.links);

function Navigation({ pathname, close }: { pathname: string; close?: () => void }) {
  const local = useLocal();
  const counts: Record<string, number> = {
    "/bandingkan": local.compare.length,
    "/tersimpan": Object.keys(local.bookmarks).length,
  };
  return (
    <div className="flex min-h-full flex-col">
      <Link href="/" onClick={close} className="flex items-center gap-3 px-5 py-5 text-white focus-visible:outline-offset-[-4px]">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#54d2a6] text-[#10332a]">
          <ChartNoAxesColumnIncreasing size={21} strokeWidth={2.4} />
        </span>
        <span className="min-w-0">
          <span className="block text-base leading-tight font-bold tracking-tight">CPNS Formasi</span>
          <span className="block text-xs leading-tight text-[#afc2d0]">Explorer</span>
        </span>
      </Link>
      <nav aria-label="Navigasi utama" className="flex-1 space-y-5 px-3 pt-4 pb-4">
        {groups.map((group) => (
          <div key={group.name}>
            <div className="mb-2 px-3 text-[11px] font-bold tracking-wider text-[#a8becd] uppercase">{group.name}</div>
            <ul className="space-y-0.5">
              {group.links.map(({ href, label, icon: Icon }) => {
                const active = href === "/" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
                return (
                  <li key={href}>
                    <Link href={href} onClick={close} aria-current={active ? "page" : undefined}
                      className={cn("flex min-h-11 items-center gap-3 rounded-md border-l-2 border-transparent px-2.5 py-2 text-[13px] font-medium transition-colors lg:min-h-9", active
                        ? "border-l-[#61dfb0] bg-[#203c49] text-[#b5f8de]"
                        : "text-[#d6e0e7] hover:bg-[#203644] hover:text-white")}>
                      <Icon size={16} aria-hidden="true" /><span>{label}</span>
                      {counts[href] > 0 && <span className="ml-auto rounded bg-[#365366] px-1.5 py-0.5 text-[10px] tabular-nums">{counts[href]}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <Link href="/dokumen" onClick={close} className="mx-4 mt-2 mb-5 flex items-center justify-between rounded-lg border border-[#375263] px-3 py-2.5 text-xs text-[#d6e0e7] hover:bg-[#203644]">
        Arsip pengadaan CPNS <ArrowUpRight size={14} aria-hidden="true" />
      </Link>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const title = links.find(({ href }) => href === ("/" + pathname.split("/")[1]))?.label ?? "Ringkasan";

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) return;
    setSearchOpen(false);
    router.push("/formasi?q=" + encodeURIComponent(query.trim()));
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[224px_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-60 focus:rounded focus:bg-card focus:px-3 focus:py-2">Ke konten utama</a>
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto bg-[#142b3b] lg:block">
        <Navigation pathname={pathname} />
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-15 items-center gap-2 border-b border-border bg-card px-4 sm:gap-4 sm:px-7 lg:px-9">
          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger asChild><Button size="icon-sm" variant="ghost" className="-ml-1 size-11 lg:hidden" aria-label="Buka navigasi"><Menu /></Button></Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
              <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-[min(85vw,300px)] overflow-y-auto bg-[#142b3b] lg:hidden">
                <Dialog.Title className="sr-only">Navigasi</Dialog.Title>
                <Dialog.Description className="sr-only">Halaman CPNS Formasi Explorer</Dialog.Description>
                <Dialog.Close asChild><button aria-label="Tutup navigasi" className="absolute top-4 right-4 grid size-10 place-items-center rounded-md text-white hover:bg-[#203644]"><X size={20} /></button></Dialog.Close>
                <Navigation pathname={pathname} close={() => setMenuOpen(false)} />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <span className="mr-auto truncate text-sm font-semibold">{title}</span>
          <Dialog.Root open={searchOpen} onOpenChange={setSearchOpen}>
            <Dialog.Trigger asChild>
              <Button variant="outline" size="sm" aria-label="Cari formasi" className="size-11 px-0 text-muted-foreground sm:h-9 sm:w-56 sm:justify-start sm:px-3">
                <Search /><span className="hidden sm:block">Cari formasi…</span>
                <kbd className="ml-auto hidden rounded border border-border px-1.5 text-[10px] sm:block">Ctrl K</kbd>
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
              <Dialog.Content className="fixed top-[15%] left-1/2 z-50 grid w-[min(calc(100vw-2rem),480px)] -translate-x-1/2 gap-4 rounded-xl border border-border bg-card p-5 shadow-xl" onOpenAutoFocus={(event) => {
                event.preventDefault();
                searchInput.current?.focus();
              }}>
                <div className="pr-9">
                  <Dialog.Title className="text-lg font-bold">Cari formasi</Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-muted-foreground">Masukkan jabatan, instansi, atau kualifikasi pendidikan.</Dialog.Description>
                </div>
                <Dialog.Close asChild><Button variant="ghost" size="icon-sm" aria-label="Tutup pencarian" className="absolute top-3 right-3"><X /></Button></Dialog.Close>
                <form onSubmit={submitSearch} className="flex gap-2">
                  <Input ref={searchInput} aria-label="Kata kunci formasi" type="search" placeholder="Contoh: Ahli Pertama" value={query} onChange={(event) => setQuery(event.target.value)} />
                  <Button type="submit" disabled={!query.trim()}>Cari</Button>
                </form>
                <nav aria-label="Pintasan pencarian" className="flex flex-wrap gap-2">
                  {links.filter(({ href }) => ["/instansi", "/pendidikan", "/lokasi", "/dokumen"].includes(href)).map(({ href, label }) => (
                    <Button key={href} asChild variant="secondary" size="sm">
                      <Link href={href} onClick={() => setSearchOpen(false)}>{label}</Link>
                    </Button>
                  ))}
                </nav>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <Button variant="ghost" size="icon-sm" className="size-11 sm:size-9" aria-label="Ganti tema terang atau gelap" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
            <Moon className="dark:hidden" /><Sun className="hidden dark:block" />
          </Button>
        </header>
        <main id="main" tabIndex={-1} className="scroll-mt-15">{children}</main>
      </div>
    </div>
  );
}
