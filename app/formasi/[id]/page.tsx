import Link from "next/link";
import { notFound } from "next/navigation";
import { getData } from "@/lib/data/server";
import type { ListingRow } from "@/lib/data/schema";
import { appliesToListing, commitments } from "@/lib/data/commitments";
import { date, Facts, Heading, linkClass, number, Panel, scopeLabel } from "@/components/support/ui";
import { Sources, statusLabel } from "@/components/support/sources";
import { ScopedPanel } from "@/components/support/scoped-panel";
import VacancyActions from "@/components/support/vacancy-actions";

function relatedScore(row: ListingRow, current: ListingRow) {
  return Number(row.position_id === current.position_id) * 4
    + Number(row.agency_id === current.agency_id) * 2
    + Number(row.education.some(({ key }) => current.education.some((item) => item.key === key)));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const data = getData();
  const { id } = await params;
  const row = data.listing.find((item) => item.id === id) ?? data.pdfListing.find(item => item.id === id);
  if (!row) notFound();
  const allocation = data.vacancies.find((item) => item.id === id);
  const position = data.positions.find((item) => item.id === row.position_id);
  const placement = data.placements.find((item) => item.id === row.placement_id);
  const education = data.educationGroups.find((item) => item.id === row.education_group_id);
  const compensation = row.sscasn_id ? undefined : data.compensations.find((item) => item.id === allocation?.compensation_id);
  const schedule = data.schedules.find(item => item.agency_id === row.agency_id && item.stage_key === "registration");
  const related = [...new Map(data.listing.filter((item) => item.id !== id).map((item) => [item.id, item])).values()]
    .map((item) => ({ item, score: relatedScore(item, row) })).filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.item.quota - a.item.quota).slice(0, 6);
  const scoped = (items: typeof data.requirements) => items.filter((item) => appliesToListing(item, row));
  const requirements = scoped(data.requirements).filter((item) => !allocation?.requirement_ids.length || allocation.requirement_ids.includes(item.id));
  const tenure = commitments(scoped([...data.requirements, ...data.selectionRules, ...data.additionalInformation]));

  return <div className="page-content">
    <Heading title={row.position} description={row.agency} back={{ href: "/formasi", label: "Jelajahi formasi" }}><VacancyActions id={id} /></Heading>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Panel title="Ringkasan formasi">
        {!row.sscasn_id && <p className="text-sm">Rincian arsip PDF. Kuota ini sudah tercakup dalam agregat SSCASN.</p>}
        <Facts rows={[
          ["Instansi", <Link key={row.agency_id} className={linkClass} href={`/instansi/${row.agency_id}`}>{row.agency}</Link>],
          ["Kode jabatan", row.position_code], ["Kode formasi", row.official_formation_code], ["Kuota", number(row.quota)], ["Jenis kebutuhan", row.need_type.raw],
          ["Jabatan", [row.position_type, row.position_level].filter(Boolean).join(" · ") || null],
          ["Bidang", row.job_field], ["Tahun pengadaan", row.recruitment_year], ["Status verifikasi", statusLabel[row.verification_status]],
        ]} />
        <Sources references={row.source_references} documents={data.documents} quote />
      </Panel>
      <Panel title="Penempatan">
        <Facts rows={[
          ["Penempatan", row.placement], ["Unit", row.unit], ["Cakupan", scopeLabel(row.placement_scope)],
          ["Provinsi", row.province], ["Kabupaten/kota", row.city], ["Wilayah", row.region],
          ["Lokasi alternatif", row.alternative_locations.join(" · ") || null],
        ]} />
        {placement && <Sources references={placement.source_references} documents={data.documents} />}
      </Panel>
      <Panel title="Pendidikan">
        {row.education.length ? <ul className="space-y-2">
          {row.education.map(({ key, raw, condition }, i) => <li key={`${key}-${i}`} className="border-t border-border py-2 text-sm">
            <p className="font-medium">{raw}</p>{condition && <p>{condition}</p>}
          </li>)}
        </ul> : <p className="text-sm text-muted-foreground">Belum tercatat.</p>}
        {(education?.shared_quota || row.education.length > 1) && <p className="text-sm text-muted-foreground">Pilihan pendidikan dalam formasi ini menggunakan kuota yang sama.</p>}
        {education && <Sources references={education.source_references} documents={data.documents} />}
      </Panel>
      <Panel title="Pendaftaran dan kompensasi">
        <Facts rows={[
          ["Pengumuman", date(row.announcement_date)], ["Mulai pendaftaran", date(row.registration_start)],
          ["Akhir pendaftaran", date(row.registration_end)], ["Zona waktu", row.timezone],
          ["Jadwal", schedule?.stage === "Pendaftaran sesuai jadwal nasional" ? "Jadwal nasional, periksa pengumuman instansi" : row.tentative ? "Tentatif" : row.registration_start || row.registration_end ? "Tercantum di dokumen" : "Belum tercatat"],
          ["Kisaran penghasilan", compensation?.raw_text || ((row.compensation_min ?? row.compensation_max) == null ? null : `Rp ${number(row.compensation_min)}–${number(row.compensation_max)}`)],
          ["Situs pendaftaran", row.application_url && <a className={linkClass} href={row.application_url}>{row.application_url}</a>],
          ["Sumber penghasilan", row.compensation_url && <a className={linkClass} href={row.compensation_url}>{row.compensation_url}</a>],
        ]} />
        {schedule && <Sources references={schedule.source_references} documents={data.documents} />}
        {compensation && <Sources references={compensation.source_references} documents={data.documents} />}
      </Panel>
      <Panel title="Uraian jabatan dan kriteria">
        <p className="whitespace-pre-wrap break-words text-sm">{row.description || "Uraian belum tercatat."}</p>
        {row.criteria && <p className="whitespace-pre-wrap break-words text-sm">{row.criteria}</p>}
        <Facts rows={[
          ["Usia minimum", row.minimum_age], ["Usia maksimum", row.maximum_age], ["IPK minimum", row.minimum_gpa],
        ]} />
        {position && <Sources references={position.source_references} documents={data.documents} />}
      </Panel>
      {row.sscasn_id && row.requirements_text && <Panel title="Berkas di SSCASN"><p className="whitespace-pre-wrap break-words text-sm">{row.requirements_text}</p></Panel>}
      {row.sscasn_id || requirements.length > 0 || !row.requirements_text ? <ScopedPanel title="Persyaratan" items={requirements} documents={data.documents} /> :
        <Panel title="Persyaratan"><p className="whitespace-pre-wrap break-words text-sm">{row.requirements_text}</p></Panel>}
      <ScopedPanel title="Dokumen yang diperlukan" items={scoped(data.requiredDocuments).filter((item) => !allocation?.required_document_ids.length || allocation.required_document_ids.includes(item.id))} documents={data.documents} />
      <ScopedPanel title="Tahapan seleksi" items={scoped(data.selectionStages)} documents={data.documents} />
      <ScopedPanel title="Ketentuan seleksi" items={scoped(data.selectionRules)} documents={data.documents} />
      <ScopedPanel title="Masa ikatan kerja dan ketentuan mutasi" items={tenure} documents={data.documents} />
      <ScopedPanel title="Informasi tambahan" items={scoped(data.additionalInformation)} documents={data.documents} />
      {(row.additional_text || allocation?.notes.length) && <Panel title="Catatan formasi">
        {row.additional_text && <p className="whitespace-pre-wrap break-words text-sm">{row.additional_text}</p>}
        {allocation?.notes.map((note, i) => <p key={i} className="whitespace-pre-wrap break-words text-sm">{note}</p>)}
      </Panel>}
    </div>
    {related.length > 0 && <Panel title="Formasi terkait">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {related.map(({ item }) => <li key={item.id} className="border-t border-border pt-2">
          <Link className={linkClass} href={`/formasi/${encodeURIComponent(item.id)}`}>{item.position}</Link>
          <p className="text-sm text-muted-foreground">{item.agency} · {item.placement || "Penempatan belum tercatat"} · {number(item.quota)} kuota</p>
        </li>)}
      </ul>
    </Panel>}
  </div>;
}
