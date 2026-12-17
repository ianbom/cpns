from __future__ import annotations

import re
from collections import Counter, defaultdict

from adapters import allocations, bpk_regional_summary, parse_summary
from bpkp import read_appendices, scope_application
from model import links_from, make_source, merge_refs, scoped_record, source_from, title_from
from pdf import NEEDS, clean, identifier, key
from records import populate
from semantics import compensation, descriptions, gpa_age, required_bpk, role_key, schedules, sections
from updates import agriculture_rows, foreign_affairs_rows, forestry_rows

DATASETS = [
    "documents", "agencies", "positions", "education-qualifications", "education-groups", "placements",
    "vacancies", "requirements", "required-documents", "selection-stages", "selection-rules", "schedules",
    "compensations", "additional-information",
]
BPK_MATRIX = {13: (570,18), 19: (81,23), 24: (301,31)}

def document_ids(sources, mappings):
    ids, primary, numbers = {}, {}, set()
    for item in sources:
        info = mappings.get(item["family"], {})
        invoice = (key(info.get("abbr") or item["path"].stem), info.get("number"))
        checksum = item["checksum"]
        duplicate = checksum in primary
        appendix = info.get("appendix_of")
        different_version = invoice[1] and invoice in numbers
        uid = identifier("doc",invoice[0],invoice[1] or checksum,checksum if different_version or appendix else None,
                         item["relative"] if duplicate else None)
        ids[item["relative"]] = uid
        primary.setdefault(checksum,uid)
        if invoice[1] and not appendix:
            numbers.add(invoice)
    return ids,primary

def revisions(mappings, present):
    replacements = {}
    replaced = {}
    for profile in sorted(present):
        info = mappings[profile]
        target = info.get("supersedes")
        if not target:
            continue
        if target not in present or target == profile or target in replaced:
            raise ValueError(f"{profile}: referensi revisi bertumpang tindih atau tidak tersedia.")
        if key(info.get("abbr")) != key(mappings[target].get("abbr")) or not info.get("date") or (
            info["date"] < mappings[target].get("date", "")
        ):
            raise ValueError(f"{profile}: instansi atau tanggal revisi tidak cocok.")
        if info.get("official") is None:
            raise ValueError(f"{profile}: pengganti utuh memerlukan kuota tertulis yang terverifikasi.")
        replacements[profile],replaced[target] = target,profile
    for profile in replacements:
        seen = set()
        while profile in replacements:
            if profile in seen:
                raise ValueError("Siklus revisi dokumen.")
            seen.add(profile)
            profile = replacements[profile]
    return replacements,replaced

def process_document(it, info, data, out, known, revision):
    profile = it["family"]
    raw, family = it["raw"], info.get("adapter",profile)
    pages = raw["pages"]
    doc_id = revision["ids"][it["relative"]]
    first_copy = revision["primary"][it["checksum"]]
    duplicate = first_copy if first_copy != doc_id else None
    agency = info.get("agency") or f"Instansi belum teridentifikasi · {it['path'].stem}"
    abbr = info.get("abbr") or it["path"].stem
    agency_id = key(abbr)
    number = info.get("number")
    appendix_of = info.get("appendix_of")
    overlapping = bool(not appendix_of and number and (agency_id, number) in known["number"] and profile not in revision["replaces"])
    superseded = profile in revision["replaced"]
    predecessor = revision["replaces"].get(profile)
    doc = {"id": doc_id, "agency_id": agency_id, "file_name": it["path"].name, "relative_path": it["relative"],
           "title": info.get("title") or title_from(pages[0]["text"]), "number": number, "announcement_date": info.get("date"),
           "recruitment_year": int(info["date"][:4]) if info.get("date") else None,
           "total_pages": len(pages), "checksum": it["checksum"], "pdf_url": f"/documents/{it['checksum']}.pdf",
           "extracted_at": raw["extracted_at"], "revision_date": info["date"] if predecessor else None,
           "supersedes": [revision["profile_id"][predecessor]] if predecessor else [], "duplicate_of": duplicate,
           "active": not (duplicate or overlapping or superseded), "verification_status": "verified" if family else "unresolved",
           "signatory": info.get("signatory"), "official_quota": info.get("official"), "extracted_quota": 0,
           "source_url": info.get("source_url"), "source_links": links_from(pages),
           "appendix_of": revision["profile_id"].get(appendix_of)}
    def ref(n, text=None, bbox=None, table=None):
        return make_source(doc, pages, n, text, bbox, table)
    def issue(code, message, n=1, status="unresolved"):
        out["issues"].append({"id":identifier("issue", doc_id, code, n, message), "document_id":doc_id,
                              "agency_id":agency_id, "code":code, "message":message,
                              "verification_status":status, "source_references":[ref(n)]})
    doc["source_references"] = merge_refs([ref(1), ref(info.get("sign_page", 1)), ref(info.get("official_page", 1))])
    data["documents"].append(doc)
    out["extraction"].append({"document_id":doc_id, "file_name":doc["file_name"], "pages":len(pages),
                              "checksum":it["checksum"], "adapter":family, "duplicate_of":duplicate})
    for page in pages:
        n = page["number"]
        text_method = "visual_transcription" if page["visual_transcriptions"] else page["text_method"]
        out["coverage"].append({"document_id":doc_id, "file_name":doc["file_name"], "page_number":n,
                                "sections":page["sections"], "text_method":text_method,
                                "table_count":len([t for t in page["tables"] if t["method"]=="pymupdf"]),
                                "image_count":len(page["images"]), "verification_status":
                                    "verified" if family and page["text_method"]=="text" else "needs_review"})
        if page["text_method"] in ("unusable_text","no_text"):
            issue("page_text","Teks halaman belum dapat dipulihkan. Periksa PDF sumber.",n)
    if family=="BKN":
        doc["issuer"] = agency
        return
    if duplicate:
        issue("identical_document","Berkas identik dengan dokumen sebelumnya. Kuota dihitung satu kali.",1,"verified")
    if appendix_of:
        if doc["appendix_of"] is None:
            doc["verification_status"] = "needs_review"
            doc["active"] = False
            issue("missing_announcement","Pengumuman induk lampiran belum tersedia.")
        return
    if overlapping and not duplicate:
        doc["verification_status"] = "needs_review"
        issue("overlapping_announcement","Nomor pengumuman sama. Cakupan revisi belum terverifikasi.")
    if duplicate or overlapping:
        out["reconciliation"].append({"document_id":doc_id, "agency_id":agency_id, "official_quota":None,
                                      "extracted_quota":0, "difference":None,"status":doc["verification_status"],
                                      "by_need":[], "duplicate_of":duplicate})
        return
    if number:
        known["number"][(agency_id,number)] = doc_id
    if agency_id not in known["agency"]:
        known["agency"][agency_id] = True
        data["agencies"].append({
            "id":agency_id, "name":agency, "abbreviation":abbr, "kind":info.get("kind"),
            "address":info.get("address"), "website":info.get("website"), "recruitment_website":info.get("recruitment"),
            "email":info.get("email"), "phone":info.get("phone"), "official_quota":info.get("official"),
            "announced_roles":info.get("announced_roles"), "source_references":doc["source_references"],
        })
    for item in info.get("issues", []):
        issue(item["code"], item["message"], item["page"], "needs_review" if item["code"]=="shared_locations" else "unresolved")
        doc["verification_status"] = "needs_review"
    if not family:
        issue("unmapped_pdf","Struktur PDF belum didukung. Data mentah tersedia. Tambahkan mapping dan uji adapter.")
    application_url = info.get("application_url") or next((item["url"] for item in doc["source_links"] if re.match(
        r"^https?://(?:daftar-)?sscasn\.bkn\.go\.id(?:/|$)", item["url"], re.I
    )), None)
    clauses = sections(family,pages,info.get("main_pages",len(pages)))
    if family=="BPKP":
        clauses.extend(list(scope_application(clauses,pages)))
    for page in pages:
        n = page["number"]
        for region in page["visual_transcriptions"]:
            clauses.append({"dataset":"additional-information","page":n,"title":"Transkripsi visual",
                            "raw":region["text"],"bbox":region["bbox"],"condition":None})
        if n > info.get("main_pages",len(pages)) and page["footnotes"]:
            note = re.search(r"(?im)^\s*Catatan\s*:",page["text"])
            original = page["text"][note.start():].strip() if note else "\n".join(page["footnotes"])
            clauses.append({"dataset":"additional-information","page":n,"title":"Catatan kaki lampiran",
                            "raw":original,"condition":None})
    if family=="BPK":
        clauses.extend(required_bpk(pages))
    for p in info.get("template_pages",[]):
        clauses.append({"dataset":"required-documents","page":p,"title":"Template surat lamaran · Lampiran II",
                        "raw":pages[p-1]["text"],"condition":"Gunakan ketentuan yang berlaku pada jenis kebutuhan."})
    scoped = defaultdict(list)
    for clause in clauses:
        entry = scoped_record(doc,clause,ref)
        scoped[clause["dataset"]].append(entry)
        data[clause["dataset"]].append(entry)
    register = None
    for row in schedules(family,pages,info.get("schedule_pages",[])):
        entry = {"id":identifier("schedule",doc_id,row["number"],row["page"]),
                 "agency_id":agency_id,"document_id":doc_id,
                 **{k:row[k] for k in ("stage","stage_key","start_date","end_date","timezone","tentative","raw_text")},
                 "source_references":[ref(row["page"],row["stage"]+" · "+row["raw_text"],row["bbox"],"Jadwal seleksi")]}
        data["schedules"].append(entry)
        if row["stage_key"]=="registration":
            if register is not None:
                issue("multiple_registrations","Terdapat beberapa baris pendaftaran. Periksa cakupan jadwal.",row["page"],"needs_review")
            register = entry
    if not register and info.get("registration_web"):
        registration = info["registration_web"]
        register = {"id":identifier("schedule",doc_id,"registration-web"),"agency_id":agency_id,"document_id":doc_id,
                    "stage":"Pendaftaran seleksi","stage_key":"registration","start_date":registration["start_date"],
                    "end_date":registration["end_date"],"timezone":None,"tentative":True,
                    "raw_text":f"{registration['start_date']} s.d. {registration['end_date']}",
                    "source_references":[dict(ref(registration.get("page",1),table="Jadwal pendaftaran"),
                                              **({"url":registration["url"]} if registration.get("url") else {}))]}
        data["schedules"].append(register)
    if info.get("schedule_pages") and not register:
        issue("missing_registration","Rentang pendaftaran belum berhasil direkonstruksi.",info["schedule_pages"][0],"needs_review")

    def vacancy(uid, role, amount, refs, parent=None, **kwargs):
        return {**{"id":uid,"document_id":doc_id,"agency_id":agency_id,"position_id":None,"placement_id":None,
                   "education_group_id":None,"official_formation_code":None,"recruitment_year":doc["recruitment_year"],
                   "need_type":None,"quota":amount,"quota_scope":"agency","allocation_group_id":uid,"parent_id":parent,
                   "allocation_role":role,"requirement_ids":[],"required_document_ids":[],"compensation_id":None,
                   "schedule_id":register["id"] if register else None,"application_url":application_url,"notes":[],
                   "source_references":refs,"verification_status":"verified"}, **kwargs}

    attachments = revision["sources"]
    parsed_rows = allocations(family,pages)
    quota_refs = [ref(info.get("official_page",1))]
    if family=="KEMENTAN" and doc["active"]:
        parsed_rows = agriculture_rows(info["official"])
        quota_refs = [dict(quota_refs[0],url="https://casn.pertanian.go.id/2026/formasi")]
    if family=="KEMLU" and doc["active"]:
        parsed_rows = foreign_affairs_rows(info["official"])
    if family=="KEMENHUT" and doc["active"] and "KEMENHUT-1" in attachments:
        supplement = attachments["KEMENHUT-1"]
        parsed_rows, footer = forestry_rows(supplement["pages"],info["official"])
        quota_refs = [source_from(supplement["document"],supplement["pages"],footer)]
    grand = identifier("allocation",doc_id,"grand") if info.get("official") is not None else None
    if grand:
        data["vacancies"].append(vacancy(grand,"grand_total",info["official"],quota_refs))
    if family=="BPK":
        for p,(amount,last) in BPK_MATRIX.items():
            data["vacancies"].append(vacancy(identifier("allocation",doc_id,"matrix",p),"subtotal",amount,
                                             [ref(last,table="Lampiran 2 · Subtotal matriks")],grand))
    ctx = {"doc":doc,"info":info,"family":family,"pages":pages,"agency":agency,"abbr":abbr,"ref":ref,"issue":issue,
           "scoped":scoped,"registration":register,"create_vacancy":vacancy,"listing":out["listing"],
           "definitions":descriptions(family,pages),"application_url":application_url,"appendices":attachments}
    bpkp_groups = {}
    if family == "BPKP" and doc["active"]:
        attachments = revision["sources"]
        if {"BPKP-1","BPKP-2"} <= attachments.keys():
            parsed_rows, bpkp_groups = read_appendices(attachments["BPKP-1"]["pages"],attachments["BPKP-2"]["pages"],info["official"])
            ctx["definitions"] = bpkp_groups
            ctx["appendices"] = attachments
            ctx["group_parents"] = {}
            for role, group in bpkp_groups.items():
                parent = identifier("allocation",doc_id,"bpkp-group",role)
                ctx["group_parents"][role] = parent
                srcs = [source_from(attachments[entry["profile"]]["document"],
                                    attachments[entry["profile"]]["pages"],entry) for entry in group["sources"]]
                data["vacancies"].append(vacancy(parent,"subtotal",group["official"],srcs,grand,notes=[group["name"]]))
        else:
            issue("missing_appendix_i_ii","Lampiran I dan II diperlukan bersama untuk menghubungkan kuota penempatan dan pendidikan.",1)
    totals, by_role = populate(ctx, parsed_rows, grand, data)
    doc["extracted_quota"] = sum(totals.values())
    if predecessor and doc["active"] and doc["official_quota"] != doc["extracted_quota"]:
        raise ValueError(f"{profile}: kuota leaf pengganti belum cocok dengan kuota tertulis.")
    expected = doc["official_quota"] if doc["active"] else None
    difference = expected-doc["extracted_quota"] if expected is not None else None
    if difference and not info.get("national") and family not in ("BPKP","KEMENKES"):
        issue("quota_mismatch",f"Kuota tertulis {expected}; leaf terverifikasi {doc['extracted_quota']}.",
              info.get("official_page",1),"needs_review")
    category_expected = info.get("need_totals",{})
    for category, amount in category_expected.items() if doc["active"] else []:
        if totals[category]!=amount:
            issue("need_quota_mismatch",f"{NEEDS.get(category,category)}: ringkasan {amount}, rincian {totals[category]}.",
                  info["official_page"],"needs_review")
    role_totals = []
    for label, amount, p in parse_summary(family,pages) if doc["active"] else []:
        role = role_key(label)
        if family=="KEMENKOP" and role=="penerjemah-bahasa-inggris-ahli-pertama":
            role = "penerjemah-ahli-pertama"
        actual = by_role.get(role)
        role_totals.append({"key":role,"label":label,"official":amount,"extracted":actual,"page":p})
        if actual != amount:
            issue("position_quota_mismatch",f"{label}: ringkasan {amount}, rincian {actual if actual is not None else 'belum terhubung'}.",
                  p,"needs_review")
    for role, group in bpkp_groups.items():
        role_totals.append({"key":role,"label":group["name"],"official":group["official"],"extracted":by_role.get(role),
                            "page":group["sources"][0]["page"],"document_id":revision["profile_id"]["BPKP-1"]})
    by_region = []
    if family=="BPK" and doc["active"]:
        expected_regions, expected_pages, actual_regions = defaultdict(Counter),{},defaultdict(Counter)
        for region, p, counts in bpk_regional_summary(pages):
            expected_regions[region].update(counts)
            expected_pages[region] = p
        for row in parsed_rows:
            for (category,_), amount in zip(row["categories"],row["counts"],strict=True):
                actual_regions[row["region"]][category] += amount or 0
        for region, expected_counts in expected_regions.items():
            actual_counts = actual_regions[region]
            by_region.append({"label":region,"official":sum(expected_counts.values()),
                              "extracted":sum(actual_counts.values()),"official_by_need":dict(expected_counts),
                              "extracted_by_need":dict(actual_counts),"page":expected_pages[region]})
            if expected_counts!=actual_counts:
                issue("regional_quota_mismatch",f"{region}: alokasi ringkasan dan matriks unit berbeda.",
                      expected_pages[region],"needs_review")
    status = "verified" if superseded or difference==0 and all(totals[k]==v for k,v in category_expected.items()) else "unresolved"
    if family=="BPKP" and not bpkp_groups:
        doc["verification_status"] = "unresolved"
    if doc["verification_status"]=="verified" and status!="verified":
        doc["verification_status"] = status
    out["reconciliation"].append({
        "document_id":doc_id,"agency_id":agency_id,"official_quota":expected,"extracted_quota":doc["extracted_quota"],
        "difference":difference,"status":status,"official_by_need":category_expected,
        "by_position":role_totals,"by_region":by_region,
        "by_need":[{"key":cat,"label":NEEDS.get(cat,cat),"quota":amount,"allocations":sum(
            1 for row in out["listing"] if row["document_id"]==doc_id and row["need_type"]["normalized"]==cat)}
                   for cat,amount in sorted(totals.items())],
    })

def build(sources, mappings):
    data = {name: [] for name in DATASETS}
    out = {name: [] for name in ("issues", "reconciliation", "coverage", "listing", "extraction")}
    known = {name: {} for name in ("number", "agency")}
    ids, primary = document_ids(sources,mappings)
    profiles = {source["family"]:primary[source["checksum"]] for source in sources if source["family"]}
    replaces,replaced = revisions(mappings,profiles)
    appendix_sources = {
        source["family"]: {"pages":source["raw"]["pages"],
                           "document":{"id":profiles[source["family"]], "file_name":source["path"].name}}
        for source in sources if mappings.get(source["family"],{}).get("appendix_of")
        and ids[source["relative"]] == primary[source["checksum"]]
    }
    revision = {"ids":ids,"primary":primary,"replaces":replaces,"replaced":replaced,"profile_id":profiles,
                "sources":appendix_sources}
    for source in sources:
        process_document(source, mappings.get(source["family"], {}), data, out, known, revision)
    for agency in data["agencies"]:
        announced = [row["official_quota"] for row in data["documents"] if row["active"] and row["agency_id"]==agency["id"]]
        agency["official_quota"] = sum(v for v in announced if v is not None) if any(v is not None for v in announced) else None
    listing, coverage = out["listing"], out["coverage"]
    from national import integrate
    national, statistics = integrate(data, out)
    reports = {
        "page-coverage.json": coverage,
        "quota-reconciliation.json": out["reconciliation"],
        "unresolved-issues.json": out["issues"],
        "extraction-report.json": {"files_found": len(sources), "files_processed": len(out["extraction"]),
                                   "documents": out["extraction"], "pages": len(coverage), "failures": []},
        "validation-report.json": {"documents": len(data["documents"]), "pages": len(coverage),
                                   "issues": len(out["issues"]), "positive_allocations": len(national),
                                   "verified_quota": statistics["quota"],
                                   "by_status": dict(Counter(d["verification_status"] for d in data["documents"]))},
    }
    return {**{f"{name}.json": values for name, values in data.items()},
            "statistics.json": statistics, "search-index.json": listing, "national.json.gz": national}, reports
