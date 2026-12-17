"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { assessProfile, type ProfileIndex, type ProfileRow } from "@/lib/local/profile-match";
import { emptyProfile, updateProfile, useLocal } from "@/lib/local/store";
import { actionClass, Empty, fieldClass, linkClass, number, Panel } from "./ui";

export default function ProfileForm() {
  const [rows, setRows] = useState<ProfileRow[] | null>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const result: ProfileRow[] = [];
      let url: string | null = "/api/profil";
      while (url) {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Data profil gagal dimuat.");
        const index: ProfileIndex = await response.json();
        for (const { education, gpaNotApplicable, ...row } of index.rows) {
          result.push({ ...row, education: index.qualifications[education],
            field_status: gpaNotApplicable ? { minimum_gpa: "not_applicable" } : {} });
        }
        url = index.next;
      }
      return result;
    }
    load()
      .then(loaded => { if (!controller.signal.aborted) setRows(loaded); })
      .catch(() => { if (!controller.signal.aborted) setRows(null); });
    return () => controller.abort();
  }, [retry]);

  if (!rows) return <Panel title="Kriteria pribadi">
    {rows === null ? <div className="space-y-2 text-sm">
      <p role="alert">Data formasi gagal dimuat.</p>
      <button type="button" className={actionClass} onClick={() => {
        setRows(undefined);
        setRetry(value => value + 1);
      }}>Coba lagi</button>
    </div> : <p role="status" className="text-sm text-muted-foreground">Memuat data formasi…</p>}
  </Panel>;
  return <ProfileFields rows={rows} />;
}

function ProfileFields({ rows }: { rows: ProfileRow[] }) {
  const { profile } = useLocal();
  const [limit, setLimit] = useState(20);
  const qualifications = useMemo(() => {
    const unique = new Map<string, ProfileRow["education"][number]>();
    for (const row of rows) for (const entry of row.education) unique.set(entry.key, entry);
    return [...unique.values()];
  }, [rows]);
  const education = qualifications.find(entry => entry.key === profile.education);
  const byLabel = ([, a]: [string, string], [, b]: [string, string]) => a.localeCompare(b, "id");
  const locations = [...new Set(rows.flatMap((row) => [row.province ?? "", ...row.alternative_provinces]).filter(Boolean))].sort();
  const categories = [...new Set(rows.map((row) => row.need_type.normalized))].sort();
  const configured = Object.values(profile).some(value => typeof value === "string" && value.trim());
  const levels = [...new Set(qualifications.flatMap(({ level }) => level ?? []))].sort((a, b) => a.localeCompare(b, "id"));
  const programs = [...new Set(qualifications.flatMap(({ level, program }) =>
    program && (!profile.level || level === profile.level) ? [program] : []))].sort((a, b) => a.localeCompare(b, "id"));
  const agencies = [...new Map(rows.map(({ agency_id, agency }) => [agency_id, agency])).entries()].sort(byLabel);
  const matches = !configured ? [] : rows.flatMap((row) => {
    const result = assessProfile(row, profile);
    return result ? [{ row, ...result }] : [];
  }).sort((a, b) => Number(Boolean(a.unconfirmed.length)) - Number(Boolean(b.unconfirmed.length)) || b.reasons.length - a.reasons.length);

  return <div className="space-y-4">
    <Panel title="Kriteria pribadi">
      <form className="grid gap-3 md:grid-cols-2" onSubmit={(event) => event.preventDefault()}>
        {profile.education && <div className="flex flex-wrap items-center gap-2 text-sm md:col-span-2">
          <span>Pendidikan tersimpan: {education?.raw ?? profile.education}</span>
          <button type="button" className={actionClass} onClick={() => updateProfile({ education: "" })}>Hapus pilihan lama</button>
        </div>}
        <label className="grid min-w-0 gap-1 text-sm">Jenjang pendidikan<select className={fieldClass} value={profile.level}
          onChange={(event) => updateProfile({ level: event.target.value, program: "", education: "" })}>
          <option value="">Semua jenjang</option>{levels.map((level) => <option key={level}>{level}</option>)}
        </select></label>
        <label className="grid min-w-0 gap-1 text-sm">Program studi<select className={fieldClass} value={profile.program}
          onChange={(event) => updateProfile({ program: event.target.value, education: "" })}>
          <option value="">Semua program studi</option>{programs.map((program) => <option key={program}>{program}</option>)}
        </select></label>
        <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={profile.relatedEducation}
          onChange={event => updateProfile({ relatedEducation: event.target.checked })} />
          Sertakan jenjang atau program studi terkait yang perlu verifikasi
        </label>
        <label className="grid min-w-0 gap-1 text-sm">Instansi pilihan<select className={fieldClass} value={profile.agency}
          onChange={(event) => updateProfile({ agency: event.target.value })}>
          <option value="">Semua instansi</option>{agencies.map(([id, agency]) => <option key={id} value={id}>{agency}</option>)}
        </select></label>
        <label className="grid min-w-0 gap-1 text-sm">Penghasilan minimum (Rp)<input className={fieldClass} type="number" min={1} step={1} value={profile.minimumCompensation}
          onChange={(event) => { if (event.target.validity.valid) updateProfile({ minimumCompensation: event.target.value }); }} /></label>
        <label className="grid gap-1 text-sm">Usia saat melamar<input className={fieldClass} type="number" min={1} max={100} value={profile.age}
          onChange={(event) => { if (event.target.validity.valid) updateProfile({ age: event.target.value }); }} /></label>
        <label className="grid gap-1 text-sm">IPK<input className={fieldClass} type="number" min={0} max={4} step="0.01" value={profile.gpa}
          onChange={(event) => { if (event.target.validity.valid) updateProfile({ gpa: event.target.value }); }} /></label>
        <label className="grid gap-1 text-sm">Provinsi pilihan<select className={fieldClass} value={profile.location}
          onChange={(event) => updateProfile({ location: event.target.value })}>
          <option value="">Semua provinsi</option>{locations.map((item) => <option key={item}>{item}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm">Jenis kebutuhan<select className={fieldClass} value={profile.category}
          onChange={(event) => updateProfile({ category: event.target.value })}>
          <option value="">Semua kebutuhan</option>{categories.map((item) => <option key={item}>{item}</option>)}
        </select></label>
        <div className="self-end"><button type="button" className={actionClass} disabled={!configured}
          onClick={() => { updateProfile(emptyProfile); setLimit(20); }}>Hapus profil</button></div>
      </form>
    </Panel>
    <Panel title={configured ? `Hasil pencocokan (${number(matches.length)})` : "Hasil pencocokan"}>
      <p className="text-sm text-muted-foreground">Cocokkan hasil dengan ketentuan lengkap pada PDF resmi sebelum melamar.</p>
      {!configured && <Empty>Isi minimal satu kriteria untuk melihat hasil.</Empty>}
      {configured && !matches.length && <Empty>Tidak ada formasi yang memenuhi kriteria terisi.</Empty>}
      <ul className="divide-y divide-border">
        {matches.slice(0, limit).map(({ row, reasons, unconfirmed }) => <li key={row.id} className="space-y-1 py-3">
          <Link className={linkClass} href={`/formasi/${encodeURIComponent(row.id)}`}>{row.position}</Link><p className="text-sm text-muted-foreground">{row.agency}</p>
          <p className="text-sm font-medium">{unconfirmed.length ? "Perlu diperiksa" : "Sesuai kriteria terisi"}</p>
          {reasons.length > 0 && <p className="text-sm">{reasons.join(" · ")}</p>}
          {unconfirmed.length > 0 && <p className="text-sm text-muted-foreground">{unconfirmed.join(" · ")}</p>}
        </li>)}
      </ul>
      {matches.length > limit && <button type="button" className={actionClass} onClick={() => setLimit(limit + 20)}>Muat lebih banyak</button>}
    </Panel>
  </div>;
}

