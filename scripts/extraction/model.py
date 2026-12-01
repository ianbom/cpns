from __future__ import annotations

import re

from clauses import textual_facts
from pdf import NEEDS, clean, identifier, key
from semantics import role_key

GEOGRAPHY = {
    "Jawa": ["Daerah Khusus Jakarta", "Daerah Istimewa Yogyakarta", "Jawa Barat", "Jawa Tengah", "Jawa Timur", "Banten"],
    "Sumatera": ["Aceh", "Sumatera Utara", "Sumatera Barat", "Sumatera Selatan", "Riau", "Kepulauan Riau", "Jambi",
                 "Bengkulu", "Lampung", "Kepulauan Bangka Belitung"],
    "Kalimantan": ["Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara"],
    "Sulawesi": ["Sulawesi Utara", "Sulawesi Tengah", "Sulawesi Selatan", "Sulawesi Tenggara", "Sulawesi Barat", "Gorontalo"],
    "Bali": ["Bali"], "Nusa Tenggara": ["Nusa Tenggara Barat", "Nusa Tenggara Timur"],
    "Maluku": ["Maluku Utara", "Maluku"],
    "Papua": ["Papua Barat Daya", "Papua Barat", "Papua Tengah", "Papua Selatan", "Papua Pegunungan", "Papua"],
}
PROVINCES = sorted(((p, i) for i, provinces in GEOGRAPHY.items() for p in provinces), key=lambda item: -len(item[0]))

def position_name(raw):
    value = re.sub(r"(?i)^(?:JF |Japel |Jabatan )", "", clean(raw))
    value = re.sub(r"(?i)keprotokola\s+n\b", "Keprotokolan", value)
    value = re.sub(r"\s*/\s*", "/", value)
    value = re.sub(r"\s*\(\s*(?:S-?[123]|D-?(?:IV|III|[34]))\s*\)$", "", value, flags=re.I)
    return value.title() if value.isupper() else value

def merge_refs(*groups):
    return list({(v["document_id"], v["page_number"], tuple(v["bbox"] or []), v["raw_text"]): v
                 for group in groups for v in group}.values())

def make_source(doc, pages, n, text=None, bbox=None, table=None):
    return {"document_id": doc["id"], "file_name": doc["file_name"],
            "page_number": n, "section": " · ".join(pages[n - 1]["sections"]) or None,
            "table_title": table, "raw_text": text or None, "bbox": bbox}

def source_from(doc, pages, data):
    ref = make_source(doc, pages, data["page"], data.get("raw"), data.get("bbox"), data.get("table"))
    if data.get("url"):
        ref["url"] = data["url"]
    return ref

def title_from(text):
    found = re.search(r"(?is)\bTENTANG\b(.*?)(?:\bTAHUN(?:\s+ANGGARAN)?\s+20\d{2}\b|\n\s*Berdasarkan\b)", text)
    return clean(found.group(1)).capitalize() if found else clean(text)[:160] or "Pengumuman pengadaan CPNS"

def links_from(pages):
    links = []
    for page in pages:
        hyperlinks = [a["uri"] for a in page["links"] if a.get("uri", "").lower().startswith(("https://","http://"))]
        inline = re.findall(r"https?://[a-zA-Z0-9.-]+(?:/[a-zA-Z0-9_./?%=&~-]*)?", clean(page["text"]))
        links.extend({"page_number": page["number"], "url": url}
                     for url in dict.fromkeys(u.rstrip(".,;:-") for u in hyperlinks + inline) if url)
    return links

def placement(family, title, raw, region):
    alt, alt_provinces = [], []
    province, island, city = None, None, None
    if family in {"BPK","BPKP"} and raw and "perwakilan" in raw.casefold():
        location = re.sub(r"Daerah Khusus Ibukota Jakarta","Daerah Khusus Jakarta",raw,flags=re.I)
        province, island = next(((p, i) for p, i in PROVINCES if re.search(r"\b"+re.escape(p)+r"\b", location, re.I)), (None,None))
    unit = raw
    if family == "BSSN":
        alt = ["Jakarta", "Depok", "Bogor", "Yogyakarta", "Batam"]
        unit, scope = "BSSN", "alternative"
    elif family == "MA":
        raw, scope, unit = "Satuan kerja Mahkamah Agung dan Badan Peradilan", "unspecified", None
    elif family == "Kejaksaan":
        slug = role_key(title)
        kind = "Jaksa" if slug.startswith("jaksa-") else "Sandiman" if slug.startswith("sandiman-") else (
            "Pranata Komputer" if slug.startswith("pranata-komputer-") else "Tenaga kesehatan")
        raw, unit, scope = "Wilayah kerja penempatan · " + kind, None, "alternative"
        if kind == "Jaksa":
            alt = ["Kejaksaan Negeri Tipe A (seluruh Indonesia)", "Kejaksaan Negeri Tipe B (wilayah tertentu)"]
            alt_provinces = ["Jambi", "Bengkulu", "Sumatera Selatan", "Lampung", "Banten", "Daerah Istimewa Yogyakarta",
                             "Jawa Barat", "Jawa Tengah", "Jawa Timur", "Kalimantan Selatan", "Bali"]
        elif kind == "Tenaga kesehatan":
            alt = ["Rumah Sakit Adhyaksa Tipe B", "Rumah Sakit Adhyaksa Tipe C", "Klinik Adhyaksa Pusat Kesehatan Yustisial",
                   "Klinik Adhyaksa Badan Pendidikan dan Pelatihan", "Klinik Adhyaksa Tinggi Tipe A",
                   "Klinik Adhyaksa Tinggi Tipe B"]
        else:
            alt = ["Kejaksaan Agung", "Kejaksaan Tinggi Tipe A", "Kejaksaan Tinggi Tipe B",
                   "Kejaksaan Negeri Tipe A", "Kejaksaan Negeri Tipe B"]
    elif family in {"KEMENKUM", "KEMENHAM"}:
        scope = "unit" if key(raw) == "unit-pusat" else "unspecified"
        unit = raw if scope == "unit" else None
    else:
        scope = "unit" if unit else "regional" if region else "unspecified"
        if raw and "|" in raw:
            unit = next((part.strip() for part in reversed(raw.split("|")) if part.strip()), raw)
        if family == "BPK" and raw and raw.startswith("Balai Diklat"):
            if raw.endswith(" Medan"):
                city,province,island = "Medan","Sumatera Utara","Sumatera"
            elif raw.endswith(" Gowa"):
                city,province,island = "Gowa","Sulawesi Selatan","Sulawesi"
            elif raw.endswith(" Bali"):
                province,island = "Bali","Bali"
    if not raw and not region:
        return {}
    return {"name": clean(raw or region), "raw_name": raw, "unit": unit, "region": region,
            "island": island, "province": province, "city": city, "scope": scope,
            "alternative_locations": alt, "alternative_provinces": alt_provinces,
            "organization_path": [clean(p) for p in (raw or "").split("|") if clean(p)]}

def scoped_record(doc, basic, reference):
    src = [reference(basic["page"], basic["raw"], basic.get("bbox"))]
    text = clean(basic["raw"])
    record = {"id": identifier("section", doc["id"], basic["dataset"], basic["page"], basic["title"],
                               basic["raw"], basic.get("need_type")),
              "agency_id": doc["agency_id"], "document_id": doc["id"], "position_id": None,
              "need_type": basic.get("need_type"), "title": basic["title"], "raw_text": basic["raw"],
              "condition": basic.get("condition"), "source_references": src,
              "structured": textual_facts(basic["raw"])}
    if basic["dataset"] == "required-documents":
        record.update(
            formats=sorted({v.upper() for v in re.findall(r"\b(pdf|jpeg|jpg|png)\b", text, re.I)}),
            file_limits_raw=[" ".join(v) for v in re.findall(r"(?i)(\d+(?:[.,]\d+)?)\s*(MB|KB)\b", text)],
            template_urls=re.findall(r"https?://[A-Za-z0-9.-]+(?:/[A-Za-z0-9_./?%=&~-]*)?", text),
            scan_requirements="Lihat ketentuan dalam teks" if re.search(r"(?i)\b(scan|pindai)\b", text) else None,
            signature_requirements="Lihat ketentuan dalam teks" if "tanda tangan" in text.lower() else None,
            stamp_requirements="Lihat ketentuan dalam teks" if re.search(r"(?i)meterai|materai", text) else None,
        )
    return record

def buckets(rows, selectors):
    tally = {}
    for row in rows:
        for value, label in set(selectors(row)):
            if not value or not label:
                continue
            item = tally.setdefault(value, {"key": value, "label": label, "quota": 0, "allocations": 0})
            item["quota"] += row["quota"]
            item["allocations"] += 1
    return sorted(tally.values(), key=lambda item: (-item["quota"], item["label"], item["key"]))

def compensation_range(row):
    amounts = sorted({value for value in (row["compensation_min"],row["compensation_max"]) if value is not None})
    label = " – ".join("Rp" + f"{value:,}".replace(",",".") for value in amounts)
    return [(label,label)] if label else []

def stats(data, listing, coverage):
    good = [row for row in listing if row["verification_status"] == "verified"]
    return {
        "agencies": len(data["agencies"]), "documents": len(data["documents"]),
        "positions": len({role_key(p["name"]) for p in data["positions"]}),
        "programs": len({r["program"].casefold() for r in data["education-qualifications"] if r["program"]}),
        "placements": len(data["placements"]), "allocations": len(good), "quota": sum(r["quota"] for r in good),
        "official_quota": sum(r["official_quota"] or 0 for r in data["documents"] if r["active"]), "pages": len(coverage),
        "verified_pages": sum(p["verification_status"] == "verified" for p in coverage),
        "years": sorted({row["recruitment_year"] for row in data["documents"] if row["recruitment_year"]}),
        "by_agency": buckets(good, lambda r: [(r["agency"], r["agency"])]),
        "by_province": buckets(good, lambda r: [(r["province"] or "Tidak dirinci", r["province"] or "Tidak dirinci")]),
        "by_need": buckets(good, lambda r: [(r["need_type"]["normalized"], NEEDS.get(r["need_type"]["normalized"], r["need_type"]["raw"]))]),
        "by_level": buckets(good, lambda r: [(e["level"], e["level"]) for e in r["education"]]),
        "by_position": buckets(good, lambda r: [(r["position"], r["position"])]),
        "by_program": buckets(good, lambda r: [(e["program"], e["program"]) for e in r["education"]]),
        "by_compensation": buckets(good, compensation_range),
        "by_registration": buckets(good, lambda r: [
            ("dated", "Jadwal tersedia") if r["registration_end"] else ("unknown", "Jadwal belum tersedia")]),
    }
