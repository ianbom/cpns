"""Snapshot publik Seleksi CASN Nasional 2026. Rincian PDF tetap terpisah."""
import gzip
import json
from collections import Counter, defaultdict
from functools import cache
from pathlib import Path

from model import PROVINCES, stats
from semantics import gpa_age
from pdf import digest, education, identifier, key

SOURCE = Path(__file__).resolve().parents[2] / "data/sources/sscasn-2026.json.gz"
URL = "https://sscasn.bkn.go.id/daftar-formasi"
EVENT = "01a1f6d0-b9de-7098-8ffc-ea929f5ad285"
NEEDS = {"UMUM":"general", "PENYANDANG DISABILITAS":"disability", "LULUSAN TERBAIK":"cumlaude", "PUTRA/PUTRI PAPUA":"papua"}
# Nama SSCASN, singkatan, jumlah baris dan kuota pada pengambilan 17 Desember.
AGENCIES = {
    "Badan Gizi Nasional": ("BGN",552,1618),
    "Badan Intelijen Negara": ("BIN",202,300),
    "Badan Pemeriksa Keuangan": ("BPK",51,952),
    "Badan Pengawasan Keuangan dan Pembangunan": ("BPKP",27,2007),
    "Badan Pusat Statistik": ("BPS",135,7285),
    "Badan Siber dan Sandi Negara": ("BSSN",2,200),
    "Kejaksaan Republik Indonesia": ("Kejaksaan",30,1660),
    "Kementerian Agama": ("Kemenag",2319,5840),
    "Kementerian Hak Asasi Manusia": ("KemenHAM",16,1000),
    "Kementerian Hukum": ("Kemenkum",53,1297),
    "Kementerian Imigrasi dan Pemasyarakatan": ("Kemenimipas",206,10629),
    "Kementerian Kehutanan": ("Kemenhut",3782,70000),
    "Kementerian Kelautan dan Perikanan": ("KKP",606,2132),
    "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional": ("BKKBN",173,1049),
    "Kementerian Kesehatan": ("Kemenkes",9922,12612),
    "Kementerian Keuangan": ("Kemenkeu",158,1915),
    "Kementerian Koperasi": ("Kemenkop",274,986),
    "Kementerian Luar Negeri": ("Kemlu",24,285),
    "Kementerian Pendidikan Dasar dan Menengah": ("Kemendikdasmen",1229,3187),
    "Kementerian Pendidikan Tinggi, Sains, dan Teknologi": ("Kemdiktisaintek",7254,10456),
    "Kementerian Pertanian": ("Kementan",1013,2364),
    "Kepolisian Negara": ("Polri",633,750),
    "Mahkamah Agung RI": ("MA",22,4430),
}

@cache
def qualifications(raw):
    return education((raw or "").replace("|", "\n"))

def match_key(aid, title, location, need, quota):
    unit = key(location)
    if aid == "kementan":
        unit = unit.removeprefix("kementerian-pertanian-")
    if aid == "bssn":
        unit = "bssn"
    return aid, key(title), unit, need, quota

def integrate(data, out):
    blob = SOURCE.read_bytes()
    checksum = digest(blob)
    if checksum != "6eb1c06e7d9d4a97f6a7dfc767a1b75b1edb82b73384083435739c11dc29f4b3":
        raise ValueError("Checksum snapshot SSCASN berubah")
    source = json.loads(gzip.decompress(blob))
    rows = source["rows"]
    if source["event"]["event_id"] != EVENT or len({r["id"] for r in rows}) != len(rows):
        raise ValueError("Gelombang SSCASN salah atau ID ganda")
    agencies = {a["id"]:a for a in data["agencies"]}
    docs = {d["agency_id"]:d for d in data["documents"] if d["active"] and d["official_quota"]}
    schedules = {s["agency_id"]:s for s in data["schedules"] if s["stage_key"]=="registration"}
    circular = next(d for d in data["documents"] if d["agency_id"]=="bkn" and d["active"])
    for abbr, _, _ in AGENCIES.values():
        aid = key(abbr)
        if aid not in schedules:
            stage = dict(id=identifier("schedule",circular["id"],aid),agency_id=aid,document_id=circular["id"],
                         stage="Pendaftaran sesuai jadwal nasional",stage_key="registration",start_date="2026-11-27",
                         end_date="2026-12-21",timezone=None,tentative=True,raw_text="27 November s.d. 21 Desember 2026",
                         source_references=[dict(document_id=circular["id"],file_name=circular["file_name"],
                             page_number=3,section="Pendaftaran Seleksi",table_title=None,raw_text=None)])
            data["schedules"].append(stage)
            schedules[aid] = stage
    regional = defaultdict(list)
    archive = defaultdict(list)
    for r in out["listing"]:
        if r["agency_id"] == "bpk":
            regional[r["region"], key(r["position"]), r["need_type"]["normalized"], frozenset(e["key"] for e in r["education"])].append(r)
        archive[match_key(r["agency_id"],r["position"],r["placement"],r["need_type"]["normalized"],r["quota"])].append(r)
    keys = [match_key(key(AGENCIES[r["instansi"]][0]),r["nama_jabatan"],r["lokasi_formasi"],
                      NEEDS[r["jenis_formasi"]],r["jumlah"]) for r in rows]
    counts = Counter(keys)
    listing = []
    grouped = defaultdict(list)
    for r, token in zip(rows,keys,strict=True):
        aid, _, _, need, quota = token
        if r["event_id"] != EVENT or r["jenis_pengadaan"] != "CPNS" or type(quota) is not int or quota <= 0:
            raise ValueError(f"Alokasi SSCASN tidak valid {r['id']}")
        doc = docs.get(aid)
        did = doc["id"] if doc else "sscasn-"+aid
        web = dict(document_id="sscasn-"+aid, file_name="SSCASN 2026", page_number=None, url=URL,
                   section=r["id"], table_title=r["nama_event"], raw_text=None)
        if aid not in agencies:
            agencies[aid] = dict(id=aid, name=r["instansi"], abbreviation=AGENCIES[r["instansi"]][0],
                                 kind="Kementerian" if r["instansi"].startswith("Kementerian") else "Lembaga",
                                 address=None,website=None,recruitment_website=URL,email=None,phone=None,
                                 official_quota=quota,source_references=[dict(web,section=r["rekrutmen_id"])])
        agency = agencies[aid]
        old = archive[token][0] if counts[token]==1 and len(archive[token])==1 else {}
        refs = [*old.get("source_references",[]),web]
        schedule = schedules.get(aid,{})
        title, location = r["nama_jabatan"],r["lokasi_formasi"]
        uid = old.get("id", "sscasn-"+r["id"])
        edu = qualifications(r["nama_pendidikan"])
        if aid=="bssn" and old:
            edu = old["education"]
        levels = {"SLTA"} if r["group_pendidikan"]=="SLTA" else {q["level"] for q in edu}
        family = "Kejaksaan" if aid=="kejaksaan" else aid.upper()
        _, _, gpa, pages = gpa_age(family,title,levels,need)
        provinces = old.get("alternative_provinces",[])
        notes = []
        def cite(record,page):
            refs.append(dict(document_id=record["id"],file_name=record["file_name"],page_number=page,
                             section=None,table_title=None,raw_text=None))
        if doc and not old:
            cite(doc,1)
            for page in pages:
                if page != 1:
                    cite(doc,page)
        if aid=="bpk":
            units = regional[location,key(title),need,frozenset(q["key"] for q in edu)]
            if sum(x["quota"] for x in units)==quota:
                provinces = sorted({x["province"] for x in units if x["province"]})
                for page in sorted({ref["page_number"] for x in units for ref in x["source_references"]}):
                    if page!=1 and page not in pages:
                        cite(doc,page)
        if r["lokasi_formasi"].startswith("5493 |") and aid=="kemdiktisaintek":
            cite(next(d for d in data["documents"] if d["file_name"]=="Kemdiktisaintek-adendum.pdf"),5)
        if aid=="bps":
            gpa = 2.75
            cite(doc,3)
            cite(next(d for d in data["documents"] if d["file_name"]=="BPS-adendum.pdf"),1)
        if not edu and title.lower().startswith("guru ahli pertama") and aid in ("kemendikdasmen","kemdiktisaintek"):
            gpa = 3.25
            if aid=="kemendikdasmen":
                notes.append("S-1 atau D-IV sesuai jabatan. Sertifikat pendidik harus linier dan terdaftar. Periksa halaman 3–4.")
                cite(doc,3)
                cite(doc,4)
            else:
                notes.append("Guru SMA Unggul Garuda Baru. Periksa persyaratan khusus dan perubahan persyaratan bahasa Inggris.")
                cite(doc,15)
                cite(next(d for d in data["documents"] if d["file_name"]=="Kemdiktisaintek-adendum.pdf"),1)
        if r["is_disabilitas"] is not None:
            notes.append("Penanda disabilitas SSCASN · "+("Ya" if r["is_disabilitas"]=="1" else "Tidak")+". Periksa persyaratan instansi.")
        if r["is_butuh_str"]=="1":
            notes.append("Surat Tanda Registrasi (STR) diperlukan.")
        requirements = [("Wajib" if x["mandatory"] else "Bersyarat / opsional")+" · "+x["nama"] for x in r["persyaratan"]]
        province, island = old.get("province"),old.get("island")
        if not province and "provinsi " in location.lower():
            province,island = next(((p,i) for p,i in PROVINCES if location.lower().endswith("provinsi "+p.lower())),(None,None))
        row = dict(id=uid,sscasn_id=r["id"],recruitment_id=r["rekrutmen_id"],document_id=did,
                   agency_id=aid,agency=agency["name"],agency_short=agency["abbreviation"],agency_kind=agency["kind"],
                   position_id=old.get("position_id") or identifier("position",aid,r["jabatan_kode"]),
                   position=title,position_type=old.get("position_type"),position_level=old.get("position_level"),
                   job_field=old.get("job_field"),placement_id=old.get("placement_id") or identifier("placement",aid,location),
                   placement=location,placement_scope=old.get("placement_scope","regional" if location.startswith("Regional ") else "unit"),
                   island=island,region=old.get("region"),province=province,city=old.get("city"),unit=location.split("|")[-1].strip(),
                   alternative_locations=old.get("alternative_locations",[]),alternative_provinces=provinces,
                   education_group_id=identifier("education-group",r["nama_pendidikan"]),education=edu,
                   need_type=dict(normalized=need,raw=r["jenis_formasi"]),quota=quota,verification_status="verified",
                   official_formation_code=old.get("official_formation_code"),position_code=r["jabatan_kode"],recruitment_year=2026,
                   description=r["jobdesc"] or old.get("description"),criteria=old.get("criteria"),additional_text="\n".join(notes) or None,
                   requirements_text="\n".join(requirements) or None,requirement_tags=old.get("requirement_tags",[]),
                   compensation_min=r["penghasilan_min"],compensation_max=r["penghasilan_max"],compensation_url=URL,
                   minimum_gpa=gpa,minimum_age=r["usia_min"],maximum_age=r["usia_max"],announcement_date=doc and doc["announcement_date"],
                   registration_start=schedule.get("start_date"),registration_end=schedule.get("end_date"),timezone=schedule.get("timezone"),
                   tentative=schedule.get("tentative",False),application_url="https://sscasn.bkn.go.id/",source_references=refs,
                   field_status={k:"not_available" for k,v in (("education",edu),("minimum_gpa",gpa)) if not v})
        if aid=="bssn" or levels=={"SLTA"}:
            row["field_status"]["minimum_gpa"]="not_applicable"
        listing.append(row)
        grouped[aid].append(row)
    for name,(abbr,size,total) in AGENCIES.items():
        aid = key(abbr)
        group = grouped[aid]
        if len(group)!=size or sum(r["quota"] for r in group)!=total:
            raise ValueError(f"Rincian SSCASN tidak lengkap untuk {name}")
        a = agencies[aid]
        a.update(official_quota=docs[aid]["official_quota"] if aid in docs else total, sscasn_quota=total,
                 missing_education=sum(not r["education"] for r in group))
    data["agencies"] = sorted(agencies.values(),key=lambda a:a["name"])
    out["issues"] = [x for x in out["issues"] if x["code"]!="allocation_web_unavailable"]
    out["issues"].append(dict(id=identifier("issue",circular["id"],"kemenpora"),document_id=circular["id"],
        agency_id="kemenpora",code="missing_sscasn_agency",verification_status="unresolved",
        message="Kemenpora tercantum di daftar instansi penerima surat BKN. Pembukaan dan kuota belum terkonfirmasi di SSCASN.",
        source_references=[dict(document_id=circular["id"],file_name=circular["file_name"],page_number=2,
                                section="Daftar instansi",table_title=None,raw_text="10. Kementerian Pemuda dan Olahraga")]))
    summary = stats(data,listing,out["coverage"])
    summary.update(official_quota=154052,source_url=URL,source_checksum=checksum,retrieved=source["retrieved"],
                   positions=len({r["position_code"] for r in listing}),placements=len({r["placement_id"] for r in listing}),
                   programs=len(summary["by_program"]),missing_education=sum(not r["education"] for r in listing))
    return listing, summary
