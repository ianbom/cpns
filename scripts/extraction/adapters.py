from __future__ import annotations

import re

from pdf import bands, cell, clean, key, NEEDS, qty, row_cells

GEN = ("general", "Umum")
FMT = ("general", "Formasi Umum")
DIS = ("disability", "Penyandang Disabilitas")
PAP = ("papua", "Putra/Putri Papua")
CUM = ("cumlaude", "Cum Laude")

# Column boundaries were measured from each original PDF's visible table grid (points).
TABLES = {
    "Kejaksaan": (1, 3, 225, [90, 120, 220, 381, 418, 451, 487, 520, 548],
                  [FMT, CUM, ("disability", "Disabilitas"), ("papua", "Pa/Pi Papua")], 2, None, None),
    "KEMENHAM": (12, 15, 222, [47, 77, 199, 339, 395, 479, 552, 622, 689, 793],
                 [GEN, ("disability", "Disabilitas"), CUM, PAP], 2, 8, None),
    "KEMENKOP": (9, 53, 395, [36, 61, 158, 379, 539, 606, 674, 758, 839, 913],
                 [GEN, ("cumlaude", "Lulusan Terbaik"), ("disability", "Disabilitas"), PAP], 3, 2, None),
    "KEMENKUM": (12, 17, 202, [30, 65, 197, 359, 496, 583, 662, 745, 826, 904],
                 [FMT, ("cumlaude", "Putra/Putri Lulusan Terbaik"), DIS, ("papua", "Orang Asli Papua")], 2, 3, None),
    "MA": (2, 4, 242, [84, 114, 196, 237, 373, 411, 450, 486, 525],
           [GEN, ("disability", "Disabilitas"), ("papua", "Papua")], 3, None, 2),
}

def evidence(page, top, bottom, values):
    return {"page": page["number"], "table": next((s for s in page["sections"]
                                                   if "lokasi" in s.lower() or "matriks" in s.lower()), None),
            "bbox": [0, round(top, 2), round(page["width"], 2), round(bottom, 2)],
            "raw": " | ".join(clean(v) for v in values if clean(v))}

def matrix(family, pages):
    first, last, x, bounds, categories, e_col, p_col, c_col = TABLES[family]
    output = []
    current_position = None
    current_no = None
    for page in pages[first - 1:last]:
        for top, bottom, values in row_cells(page, x, bounds):
            if family == "Kejaksaan" and (top < (540 if page["number"] == 1 else 149)
                                         or page["number"] == 3 and top > 645):
                continue
            if family == "MA" and top < (211 if page["number"] == 2 else 106):
                continue
            raw_numbers = values[4:4 + len(categories) + 1] if family in {"KEMENKOP", "KEMENKUM"} else (
                values[3:8] if family in {"KEMENHAM", "Kejaksaan"} else values[4:8])
            numbers = [qty(v) for v in raw_numbers]
            tail = clean(values[e_col])
            number = clean(values[0]).rstrip(".")
            name = clean(values[1])
            where = clean(values[p_col]) if p_col is not None else ""
            code = clean(values[c_col]) if c_col is not None else ""
            has_number = bool(re.fullmatch(r"\d+", number))
            meta = evidence(page, top, bottom, values)
            is_total = any(re.search(r"\b(total|jumlah kebutuhan)\b", v, re.I) for v in values[:4])
            if is_total:
                continue
            if has_number and name:
                current_position = name
                current_no = number
            if not numbers or numbers[-1] is None:
                if output and not has_number and not code and top <= 185:
                    if tail and not where and not re.fullmatch(
                        r"(?i)(?:kualifikasi\s+pendidikan(?:\s+\(program studi\))?|tenaga \w+)", tail
                    ):
                        output[-1]["education"] += "\n" + values[e_col]
                        output[-1]["sources"].append(meta)
                    if name and not tail and not where and not re.fullmatch(r"(?i)jabatan|nama jabatan", name):
                        previous = current_position
                        if previous is not None:
                            current_position += ("" if previous.endswith("-") else " ") + name
                            for item in reversed(output):
                                if item["position"] != previous:
                                    break
                                item["position"] = current_position
                                item["sources"].append(meta)
                continue
            if not current_position or not current_no:
                raise ValueError(f"{family} p{page['number']} missing job for {meta['raw']}")
            output.append({
                "record": f"{page['number']}:{round(top)}:{current_no}", "position": current_position,
                "position_number": current_no, "education": values[e_col], "placement": where or None,
                "region": None, "code": code or None, "categories": categories, "counts": numbers[:-1],
                "raw_counts": raw_numbers[:-1], "official": numbers[-1], "sources": [meta],
            })
    return output

BPK_PARTS = [
    (13, 18, 390, [65, 100, 281, 369, 428, 483, 555, 628, 694, 752, 815, 865, 919, 974],
     (3, 12), "JF Pemeriksa Ahli Pertama", 2, None),
    (19, 23, 320, [7, 35, 145, 248, 310, 365, 422, 489, 561, 617, 695, 758, 821, 880, 927, 994],
     (4, 14), None, 3, 2),
    (24, 31, 600, [50, 91, 294, 458, 569, 779, 897, 964],
     (4, 6), None, 3, 2),
]

def bpk(pages):
    output = []
    for first, last, x, bounds, (start, end), default_job, kind_col, job_col in BPK_PARTS:
        header_page = pages[first - 1]
        header = [cell(header_page, (a, {13: 143, 19: 106, 24: 147}[first], b,
                                     {13: 218, 19: 218, 24: 214}[first]))
                  for a, b in zip(bounds[start:end], bounds[start + 1:end + 1])]
        if first == 19:
            header[6] = header[6].replace("/\n1 Ilmu", "/ S-1 Ilmu")
            header[7] = header[7].removeprefix("S-\n")
        current_place = None
        current_job = default_job
        region = None
        for page in pages[first - 1:last]:
            for top, bottom, values in row_cells(page, x, bounds):
                if top < ({13: 217, 19: 223, 24: 225}[first] if page["number"] == first else
                          {13: 149, 19: 207 if page["number"] == 20 else 199, 24: 146}[first]):
                    continue
                ordinal = clean(values[0])
                place = clean(values[1])
                job = clean(values[job_col]) if job_col is not None else None
                raw_kind = clean(values[kind_col])
                if re.fullmatch("[A-Z]", ordinal) and "regional" in place.lower():
                    region = place
                    current_place = None
                    continue
                if place and not re.search(r"jumlah|penempatan", place, re.I):
                    current_place = place
                if job and not re.search(r"jumlah|^jabatan$", job, re.I):
                    current_job = job
                kind = key(raw_kind)
                known = {"umum": "general", "putra-putri-papua": "papua",
                         "penyandang-disabilitas": "disability"}
                if kind not in known:
                    continue
                if not current_place or not current_job:
                    raise ValueError(f"BPK p{page['number']} missing position or place at {top:.2f}")
                for col, raw in enumerate(values[start:end]):
                    count = qty(raw)
                    if count is None or count == 0:
                        continue
                    output.append({
                        "record": f"{page['number']}:{round(top)}:{col}", "position": current_job,
                        "position_number": None, "education": header[col],
                        "placement": current_place, "region": region, "code": None,
                        "categories": [(known[kind], raw_kind)], "counts": [count], "raw_counts": [raw],
                        "official": count, "sources": [evidence(page, top, bottom, values),
                            evidence(header_page, {13: 143, 19: 106, 24: 147}[first],
                                     {13: 218, 19: 218, 24: 214}[first], [header[col]])],
                        "matrix_family": first,
                    })
    return output

def bssn(pages):
    page = pages[12]
    bounds = [36, 63, 157, 353, 462, 553, 615, 734, 803]
    for top, bottom, values in row_cells(page, 250, bounds):
        if clean(values[0]) == "1":
            return [{
                "record": "13:1", "position": clean(values[1]), "position_number": "1",
                "education": values[2], "placement": clean(values[3]) + " · " + clean(values[4]),
                "region": None, "code": None, "categories": [FMT, ("disability", "Formasi Khusus Disabilitas")],
                "counts": [qty(values[5]), qty(values[6])], "raw_counts": values[5:7], "official": qty(values[7]),
                "sources": [evidence(page, top, bottom, values), evidence(page, bottom, 471, [
                    cell(page, (36, bottom, 805, 471))])],
            }]
    raise ValueError("BSSN Lampiran I allocation table not found")

def allocations(family, pages):
    if family == "BPK":
        return bpk(pages)
    if family == "BSSN":
        return bssn(pages)
    if family in TABLES:
        return matrix(family, pages)
    return []

def parse_summary(family, pages):
    if family == "KEMENKOP":
        result = []
        for page in pages[1:3]:
            for table in page["tables"]:
                if table["method"] != "pymupdf":
                    continue
                for cells in table["cells"]:
                    if len(cells) == 4 and re.fullmatch(r"\s*\d+\.\s*", cells[0] or "") and qty(cells[3]) is not None:
                        result.append((clean(cells[1]) + " " + clean(cells[2]), qty(cells[3]), page["number"]))
        return result
    if family == "BPK":
        result = []
        for page in pages[:2]:
            for table in page["tables"]:
                if table["method"] != "pymupdf":
                    continue
                for vals in table["cells"]:
                    if len(vals) == 13 and re.fullmatch(r"\d+\.?", clean(vals[0])) and qty(vals[11]) is not None:
                        result.append((clean(vals[1]), qty(vals[11]), page["number"]))
        return result
    return []

def bpk_regional_summary(pages):
    region = None
    for page in pages[9:12]:
        for table in page["tables"]:
            if table["method"] != "pymupdf":
                continue
            for row in table["cells"]:
                if len(row) != 8:
                    continue
                _, name, area, program, general, papua, disability, total = map(clean,row)
                if area.startswith("Regional "):
                    region = area
                if region and program and not program.lower().startswith("jumlah") and qty(total) is not None:
                    yield (region, page["number"], {"general":qty(general) or 0,
                           "papua":qty(papua) or 0, "disability":qty(disability) or 0})
