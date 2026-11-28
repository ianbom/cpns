from __future__ import annotations

import re
from datetime import date

from pdf import MONTHS, cell, clean, key, qty, row_cells

SCHEDULE_GRID = {
    "BPK": (250, [53, 91, 366, 547]),
    "BPKP": (200, [55, 102, 326, 565]),
    "BSSN": (190, [48, 87, 302, 555]),
    "Kejaksaan": (240, [67, 106, 368, 565]),
    "KEMENHAM": (200, [48, 109, 340, 556]),
    "KEMENKOP": (190, [51, 103, 331, 565]),
    "KEMENKUM": (180, [50, 104, 334, 566]),
    "MA": (190, [61, 110, 345, 553]),
}

def dates(raw):
    months = "|".join(MONTHS)
    regex = rf"\b(\d{{1,2}})(?:\s+({months})\b)?(?:\s+(20\d{{2}})\b)?"
    text = clean(raw)
    begin, *ends = re.split(r"\s*(?:\bs\.?\s*d\.?(?=\s|\d)|[–—]|(?<=\d)\s*-\s*(?=\d)|\bsampai\s+dengan\b)\s*",
                           text, maxsplit=1, flags=re.I)
    def find(piece):
        return re.search(regex, piece, re.I)
    first = find(begin)
    last = find(ends[0]) if ends else first
    if not first or not last:
        return None, None
    try:
        values = []
        for match, alternate in ((first, last), (last, first)):
            day, month, year = match.groups()
            month = month or alternate.group(2)
            year = year or alternate.group(3)
            if not month or not year:
                return None, None
            values.append(date(int(year), MONTHS.index(month.casefold()) + 1, int(day)).isoformat())
        return tuple(values) if values[0] <= values[1] else (None, None)
    except ValueError:
        return None, None

def stage_key(stage):
    name = key(stage)
    if re.search(r"^pendaftaran-(?:seleksi|cpns|calon|online)|^pendaftaran$", name):
        return "registration"
    if "sanggah" in name:
        return "objection" if name.startswith(("masa-", "pengajuan-")) else "after_objection"
    if name.startswith(("pengisian-drh","pengisian-daftar-riwayat-hidup")) or "pemberkasan" in name:
        return "drh"
    if "pengumuman" in name:
        return "announcement"
    if re.search(r"\b(?:skb|seleksi-kompetensi-bidang)\b", name):
        return "skb"
    if re.search(r"\b(?:skd|seleksi-kompetensi-dasar)\b", name):
        return "skd"
    if "administrasi" in name:
        return "administration"
    if "penetapan-nip" in name:
        return "nip"
    return "other"

def schedules(family, pages, expected_pages):
    outcome = []
    for number in expected_pages:
        page = pages[number - 1]
        candidates = []
        for method in ("pymupdf", "pdfplumber"):
            for table in page["tables"]:
                if method != table["method"]:
                    continue
                raw = " ".join(clean(c) for row in table["cells"][:2] for c in row)
                has_header = re.search(r"(?i)(?:kegiatan|jadwal|tanggal|waktu)", raw)
                if not has_header:
                    continue
                rows = []
                for index, row in enumerate(table["cells"]):
                    if len(row) < 3 or len(row) > 12:
                        continue
                    present = [clean(c) for c in row if clean(c)]
                    if len(present) < 3 or not re.fullmatch(r"\d{1,2}\.?", present[0]):
                        continue
                    label, raw_date = " ".join(present[1:-1]), present[-1]
                    start, end = dates(raw_date)
                    if start and end:
                        rows.append((present[0].rstrip("."), label, raw_date, start, end,
                                     table["bbox"], index))
                if rows:
                    candidates.append(rows)
        if family in SCHEDULE_GRID:
            x, grid = SCHEDULE_GRID[family]
            rows = []
            for top, bottom, values in row_cells(page, x, grid):
                n, label, raw_date = map(clean, values)
                start, end = dates(raw_date)
                if re.fullmatch(r"\d{1,2}\.?", n) and label and start and end:
                    rows.append((n.rstrip("."), label, raw_date, start, end,
                                 [grid[0], top, grid[-1], bottom], 0))
            if rows:
                candidates.append(rows)
        if not candidates:
            continue
        selected = max(candidates, key=len)
        for n, label, raw_date, start, end, box, _ in selected:
            if any(item["number"] == n and item["stage"] == label for item in outcome):
                continue
            zone_match = re.search(r"\b(WIB|WITA|WIT)\b", raw_date)
            timezone = {"WIB":"Asia/Jakarta", "WITA":"Asia/Makassar", "WIT":"Asia/Jayapura"}.get(
                zone_match.group() if zone_match else "")
            outcome.append({"number": n, "stage": label, "stage_key": stage_key(label), "raw_text": raw_date,
                            "start_date": start, "end_date": end, "timezone": timezone, "tentative": True,
                            "page": number, "bbox": box})
    return outcome

def role_key(raw):
    clean_name = clean(raw)
    clean_name = re.sub(r"(?i)^(?:jabatan (?:fungsional|pelaksana) |jabatan |jf |japel )+", "", clean_name)
    clean_name = re.sub(r"(?i)^\((?:jf|japel)\)\s*|\s+pelaksana$", "", clean_name)
    clean_name = re.sub(r"\s*\(\s*(?:S-?[123]|D-?(?:III|IV|[34]))\s*\)$", "", clean_name, flags=re.I)
    clean_name = re.sub(r"(?i)keprotokola\s+n\b", "keprotokolan", clean_name)
    clean_name = re.sub(r"(?i)\bperundang-\s+undangan\b", "perundang-undangan", clean_name)
    clean_name = re.sub(r"(?i)\bpengadaan barang dan jasa\b", "pengadaan barang/jasa", clean_name)
    clean_name = re.sub(r"\s*([/])\s*", r"\1", clean_name)
    return key(clean_name)

def descriptions(family, pages):
    grid = {
        "BPK": (32, 36, 185, [51, 79, 173, 487, 838, 998]),
        "Kejaksaan": (3, 5, 220, [86, 116, 207, 550]),
        "KEMENHAM": (16, 16, 250, [52, 80, 236, 588, 797]),
    }.get(family)
    if not grid:
        return {}
    first, last, x, boundaries = grid
    output = {}
    previous = None
    for page in pages[first - 1:last]:
        for top, bottom, values in row_cells(page, x, boundaries):
            if family == "Kejaksaan" and page["number"] == 3 and top < 702:
                continue
            if family == "BPK" and top < (130 if page["number"] == 32 else 85):
                continue
            n, title, desc, *rest = map(clean, values)
            title_key = role_key(title)
            if re.fullmatch(r"\d+\.?", n) and title_key and desc and desc != "Deskripsi Jabatan":
                previous = title_key
                output[previous] = {"name": title, "description": desc,
                                    "criteria": rest[0] if family == "BPK" else None,
                                    "income": rest[-1] if rest else None,
                                    "sources": []}
            elif previous and not n and not title and desc and not re.search(
                r"(?i)^deskripsi|keterangan.+pengumuman|^wilayah kerja", desc
            ):
                output[previous]["description"] += " " + desc
                if family == "BPK" and rest[0]:
                    output[previous]["criteria"] = clean((output[previous]["criteria"] or "") + " " + rest[0])
            else:
                continue
            output[previous]["sources"].append({"page": page["number"], "bbox": [boundaries[0], top, boundaries[-1], bottom],
                                                "raw": " | ".join(v for v in map(clean, values) if v)})
    return output

def compensation(income):
    if not income:
        return None
    url = re.search(r"https?://[a-z0-9.-]+(?:/[a-z0-9./_-]*)?", income, re.I)
    amounts = [qty(n) for n in re.findall(r"\bRp\s*(\d[\d.]*)", income, re.I)]
    amounts = [n for n in amounts if n is not None]
    if not amounts and not url:
        return None
    return {"min": amounts[0] if amounts else None, "max": amounts[1] if len(amounts) > 1 else None,
            "currency": "IDR" if amounts else None, "period": "per_bulan" if re.search(
                r"\b(?:per bulan|bulanan)\b", income, re.I
            ) else None, "raw_text": income, "url": url.group() if url else None}

def gpa_age(family, title, levels, kind):
    role = role_key(title)
    minimum = 18 if family in {"BPK", "BPKP", "BSSN", "Kejaksaan", "KEMENHAM", "KEMENKOP", "KEMENKUM", "MA"} else None
    maximum = None
    gpa = None
    refs = []
    if family == "BPK":
        maximum, gpa, refs = 35, 3, [3,4]
    elif family == "BPKP":
        maximum, gpa, refs = 35, 3, [1,2]
    elif family == "BSSN":
        maximum, refs = 35, [2]
    elif family == "Kejaksaan":
        maximum = 24 if role.startswith("jaksa-") else (
            40 if re.search(r"-spesialis-|sub-?spesialis",role) else 35)
        gpa = {"general": 3, "papua": 2.75, "disability": 2.75}.get(kind)
        refs = [6,7,8]
    elif family == "KEMENHAM":
        maximum, gpa, refs = 35, (None if levels == {"SLTA"} else 2.75), [3,4]
    elif family == "KEMENKOP":
        maximum, gpa, refs = 35, 2.75, [4]
    elif family == "KEMENKUM":
        maxes = {28 if level == "SLTA" else 30 if level == "D3" else 35 for level in levels}
        maximum, gpa, refs = next(iter(maxes)) if len(maxes) == 1 else None, (None if levels == {"SLTA"} else 2.75), [2,3,4]
    elif family == "MA":
        maximum = 25 if role.startswith("pengadministrasi-perkantoran") else 35
        gpa = 3 if role.startswith("analis-perkara-peradilan") else None if levels == {"SLTA"} else 2.75
        refs = [5,6,7]
    return minimum, maximum, gpa, refs

SECTIONS = [
    ("requirements", r"(?:persyaratan(?: pendaftaran| pelamar)?(?: cpns)?|ketentuan dan persyaratan pendaftaran|kriteria pelamar(?: cpns| berdasarkan jenis formasi)?)"),
    ("required-documents", r"(?:dokumen yang diunggah|unggah dokumen|dokumen persyaratan)"),
    ("selection-stages", r"(?:tahapan seleksi|tahapan dan jadwal seleksi cpns|tata cara pendaftaran dan tahapan seleksi|jadwal pelaksanaan seleksi dan tahapan seleksi)"),
    ("selection-rules", r"(?:sistem kelulusan|ketentuan kelulusan|ketentuan penilaian)"),
    ("additional-information", r"(?:tata cara(?: dan mekanisme)? pendaftaran(?: seleksi cpns)?|lain[-– ]+lain|"
                              r"masa sanggah|penempatan cpns|wilayah kerja penempatan|"
                              r"rencana jadwal pelaksanaan seleksi|jadwal seleksi|waktu dan tempat seleksi|"
                              r"jenis kebutuhan|dasar hukum|formasi kebutuhan)"),
]
HEAD = re.compile(r"(?im)^[ \t]*(?:[IVX]{1,5}|[A-Z])\.[ \t]*(?:\n[ \t]*)?("
                  + "|".join(f"(?P<s{i}>{pattern})" for i, (_, pattern) in enumerate(SECTIONS))
                  + r")[ \t]*(?=\n|$)")
FOOTER = re.compile(r"\s*Dokumen ini telah ditandatangani (?:secara elektronik|secara digital)[\s\S]*?(?:BSSN\)|Negara(?: \(BSSN\))?)\.\s*", re.I)

def sections(family, pages, main_pages):
    current_kind, title = "additional-information", "Identitas dan pengantar"
    records = []
    for page in pages[:main_pages]:
        source_text = FOOTER.sub("\n", page["text"])
        marks = list(HEAD.finditer(source_text))
        for i in range(len(marks) + 1):
            previous = marks[i-1] if i else None
            if previous:
                current_kind = next(SECTIONS[int(name[1:])][0] for name, value in previous.groupdict().items() if value)
                title = clean(previous.group(1)).capitalize()
            segment = source_text[previous.end() if previous else 0:marks[i].start() if i < len(marks) else len(source_text)].strip()
            if not segment or re.fullmatch(r"[-\s]*\d+[-\s]*",segment):
                continue
            resolved = current_kind
            local_title = title
            if current_kind == "additional-information":
                joined = " ".join(page["sections"])
                if re.search(r"(?i)dokumen|pendaftaran", joined) and not re.search(r"jadwal|ketentuan lanjutan", joined, re.I):
                    if re.search(r"(?i)(?:unggah|dokumen persyaratan)", segment):
                        resolved, local_title = "required-documents", "Dokumen dan pendaftaran"
                if re.search(r"(?i)penilaian|bobot seleksi", joined) and re.search(
                    r"\b(?:bobot|nilai ambang batas|kelulusan)\b", segment, re.I
                ):
                    resolved, local_title = "selection-rules", "Tahapan dan penilaian"
            # Paragraph boundaries retain the document's headings and original line breaks.
            records.append({"dataset": resolved, "page": page["number"], "title": local_title,
                            "raw": segment, "condition": "Perhatikan cakupan dan pengecualian dalam teks sumber."})
    return records

def required_bpk(pages):
    entries = []
    labels = ("general", "disability", "papua")
    for page in pages[36:38]:
        for top, bottom, values in row_cells(page, 120, [50, 78, 359, 448, 542, 644, 995]):
            if top < 115:
                continue
            n, doc, *flags, notes = values
            if not clean(doc) or not any(re.search(r"[✓√✔]", flag) for flag in flags):
                continue
            for category, flag in zip(labels, flags, strict=True):
                if re.search(r"[✓√✔]", flag):
                    entries.append({"dataset": "required-documents", "page": page["number"],
                                    "title": re.sub(r"^[a-z]\.\s+", "", clean(doc),flags=re.I).split(". ")[0][:125],
                                    "raw": doc + ("\n" + notes if notes else ""),
                                    "condition": clean(notes) or None, "need_type": category,
                                    "bbox": [50, top, 995, bottom]})
    return entries
