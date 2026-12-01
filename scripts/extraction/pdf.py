from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

import fitz
import pdfplumber

ROOT = Path(__file__).resolve().parents[2]
MONTHS = "januari februari maret april mei juni juli agustus september oktober november desember".split()
NEEDS = {
    "general": "Umum", "disability": "Penyandang Disabilitas", "papua": "Putra/Putri Papua",
    "cumlaude": "Lulusan Terbaik (Cum Laude)",
}
FAMILY_RANGES = {
    "BPK": [(1, 2, "Ringkasan alokasi"), (3, 5, "Persyaratan dan pendaftaran"),
            (5, 7, "Seleksi dan jadwal"), (7, 9, "Penempatan, ketentuan, dan kontak"),
            (10, 12, "Lampiran 1 · Alokasi regional"), (13, 31, "Lampiran 2 · Matriks penempatan"),
            (32, 36, "Lampiran 3 · Deskripsi, kriteria dan penghasilan"),
            (37, 38, "Lampiran 4 · Matriks dokumen")],
    "BPKP": [(1, 1, "Alokasi"), (1, 2, "Persyaratan"), (2, 4, "Pendaftaran dan seleksi"),
             (4, 5, "Bobot seleksi dan jadwal"), (5, 6, "Ketentuan lanjutan dan kontak")],
    "BPKP-1": [(1, 6, "Lampiran I · Jabatan, pendidikan, deskripsi, dan penghasilan")],
    "BPKP-2": [(1, 35, "Lampiran II · Rincian alokasi penempatan")],
    "KEMENTAN": [(1, 1, "Rujukan tabel formasi resmi"), (2, 15, "Persyaratan dan mekanisme"), (16, 17, "Jadwal seleksi")],
    "KEMENKES": [(1, 1, "Ringkasan kebutuhan"), (2, 10, "Persyaratan dan jadwal seleksi")],
    "KEMENKES-1": [(1, 2, "Lampiran I · Format surat keterangan disabilitas")],
    "KEMENKES-2": [(1, 21, "Lampiran II · Persyaratan kualifikasi dan STR")],
    "KEMENHUT": [(1, 19, "Pengumuman resmi pengadaan")],
    "KEMENHUT-1": [(1, 630, "Rincian penempatan dan kualifikasi")],
    "KEMLU": [(1, 26, "Pengumuman dan lampiran pengadaan")],
    "BSSN": [(1, 4, "Kriteria dan persyaratan"), (4, 6, "Pendaftaran dan dokumen"),
             (7, 10, "Tahapan dan sistem kelulusan"), (11, 12, "Ketentuan dan kontak"),
             (13, 13, "Lampiran I · Alokasi"), (14, 14, "Lampiran II · Jadwal")],
    "Kejaksaan": [(1, 3, "Matriks formasi"), (3, 5, "Deskripsi jabatan"), (5, 5, "Wilayah kerja"),
                  (6, 10, "Kriteria dan persyaratan"), (11, 14, "Pendaftaran dan dokumen"),
                  (14, 20, "Tahapan dan penilaian"), (20, 21, "Jadwal"), (21, 23, "Ketentuan dan kontak")],
    "KEMENHAM": [(1, 2, "Unit dan wilayah"), (2, 4, "Kriteria dan persyaratan"),
                 (4, 7, "Pendaftaran, tahapan, dan dokumen"), (7, 9, "Kelulusan dan ketentuan"),
                 (10, 11, "Jadwal dan kontak"), (12, 15, "Lampiran I · Alokasi"),
                 (16, 16, "Lampiran II · Deskripsi dan penghasilan")],
    "KEMENKOP": [(1, 3, "Dasar hukum dan ringkasan"), (3, 5, "Kriteria dan persyaratan"),
                 (5, 6, "Dokumen dan tahapan"), (6, 7, "Jadwal"), (7, 8, "Ketentuan dan kontak"),
                 (9, 53, "Lampiran I · Alokasi unit"), (54, 55, "Lampiran II · Template lamaran")],
    "KEMENKUM": [(1, 2, "Unit, alokasi, dan jenis kebutuhan"), (2, 3, "Persyaratan"),
                 (3, 6, "Pendaftaran dan dokumen"), (6, 8, "Tahapan dan penilaian"),
                 (8, 9, "Jadwal"), (9, 11, "Ketentuan dan kontak"), (12, 17, "Lampiran · Alokasi")],
    "MA": [(1, 1, "Penetapan kebutuhan"), (2, 4, "Alokasi berkode"), (4, 8, "Kriteria dan persyaratan"),
           (8, 11, "Pendaftaran dan dokumen"), (11, 14, "Tahapan dan penilaian"),
           (14, 15, "Jadwal"), (15, 17, "Ketentuan dan kontak")],
}

def clean(value):
    return re.sub(r"\s+", " ", value or "").strip()

def key(value):
    ascii_text = unicodedata.normalize("NFKD", value or "").encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_text.casefold()).strip("-")

def digest(value):
    return hashlib.sha256(value).hexdigest()

def identifier(prefix, *parts):
    return prefix + "-" + digest(json.dumps(parts, ensure_ascii=False, separators=(",", ":")).encode())[:18]

def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")

def encode(data):
    return (json.dumps(data, ensure_ascii=False, indent=2, default=list) + "\n").encode()

def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(encode(data))

def read_json(path):
    return json.loads(path.read_bytes())

def qty(text):
    value = clean(text)
    if value in {"-", "–", "—", "−"}:
        return 0
    return int(value.replace(".", "")) if re.fullmatch(r"\d+(?:\.\d{3})*", value) else None

def recover_text(page):
    native = page.get_text()
    words = page.get_text("words")
    if len(native.strip()) >= 100 and native.count("\ufffd") < 5:
        return native, words, "text"
    bundled_data = ROOT / ".venv" / "tessdata"
    tessdata = os.environ.get("TESSDATA_PREFIX") or (str(bundled_data) if (bundled_data / "ind.traineddata").is_file() and
                                                   (bundled_data / "eng.traineddata").is_file() else None)
    if tessdata or shutil.which("tesseract"):
        try:
            ocr = page.get_textpage_ocr(language="ind+eng", dpi=180, full=True, tessdata=tessdata)
            candidate = page.get_text(textpage=ocr)
            if len(candidate.strip()) > len(native.strip()):
                return candidate, page.get_text("words", textpage=ocr), "ocr"
        except (RuntimeError, ValueError):
            pass
    return native, words, "unusable_text" if native.strip() else "no_text"

def page_edges(page):
    edges = []
    for shape in page.get_drawings():
        for line in shape["items"]:
            if line[0] == "l":
                a, b = line[1:3]
                if abs(a.y - b.y) < 1 and abs(a.x - b.x) > 4:
                    edges.append((min(a.x, b.x), max(a.x, b.x), a.y))
            if line[0] == "re":
                rect = line[1]
                if rect.width > 4 and rect.height < 2:
                    edges.append((rect.x0, rect.x1, (rect.y0 + rect.y1) / 2))
                elif rect.width > 4 and shape["type"] == "s":
                    edges.extend([(rect.x0, rect.x1, rect.y0), (rect.x0, rect.x1, rect.y1)])
    return edges

def table_cells(page, plumber_page, family_sections, primary_only=False):
    found = []
    for table in page.find_tables().tables:
        found.append({"method": "pymupdf", "bbox": list(table.bbox), "cells": table.extract(),
                      "row_boxes": [list(row.cells) for row in table.rows]})
    if (not primary_only or not found) and family_sections and (found or any("alokasi" in s.casefold() or "matriks" in s.casefold()
                                         for s in family_sections)):
        for table in plumber_page.find_tables():
            found.append({"method": "pdfplumber", "bbox": list(table.bbox), "cells": table.extract(),
                          "row_boxes": [list(row.cells) for row in table.rows]})
    return found

def extract(path, checksum, family, visual):
    with fitz.open(path) as pdf, pdfplumber.open(path) as plumber:
        pages = []
        for n, (page, plumber_page) in enumerate(zip(pdf, plumber.pages, strict=True), 1):
            text, words, method = recover_text(page)
            native_text = page.get_text()
            spans = [line for block in page.get_text("dict", flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]
                     for line in block.get("lines", [])]
            sections = [title for start, end, title in FAMILY_RANGES.get(family, []) if start <= n <= end]
            pages.append({
                "number": n, "text": text, "native_text": native_text, "words": words, "spans": spans,
                "width": page.rect.width, "height": page.rect.height, "rotation": page.rotation,
                "links": [dict(link, **{"from": list(link["from"])}) for link in page.get_links()],
                "images": page.get_image_info(), "edges": page_edges(page),
                "tables": table_cells(page, plumber_page, sections, primary_only=family=="KEMENHUT-1"),
                "headings": [clean(line) for line in text.splitlines()
                             if re.match(r"^\s*(?:[IVX]+\.\s*\S|[A-Z]\.\s*\S|Lampiran\b)", line, re.I)],
                "footnotes": [clean(line) for line in text.splitlines() if line.lstrip().startswith(("*", "Catatan"))],
                "sections": sections, "text_method": method,
                "visual_transcriptions": visual.get(str(n), []),
            })
            plumber_page.close()
        return {"checksum": checksum, "extracted_at": now(), "metadata": pdf.metadata,
                "outline": pdf.get_toc(), "pages": pages}

def cell(page, box):
    x0, y0, x1, y1 = box
    groups = {}
    for a, b, c, d, word, block, line, _ in page["words"]:
        if x0 <= (a + c) / 2 < x1 and y0 <= (b + d) / 2 < y1:
            group = groups.setdefault((block, line), [])
            group.append((a, b, word))
    rows = sorted(groups.values(), key=lambda row: (round(min(w[1] for w in row), 1), min(w[0] for w in row)))
    rendered = []
    for row in rows:
        y = min(w[1] for w in row)
        if not rendered or abs(rendered[-1][0] - y) > 2:
            rendered.append((y, []))
        rendered[-1][1].extend(row)
    return "\n".join(" ".join(w[2] for w in sorted(row)) for _, row in rendered)

def bands(page, x):
    edges = []
    for y in sorted(y for a, b, y in page["edges"] if a + .15 < x < b - .15):
        if not edges or y - edges[-1] > 2:
            edges.append(y)
    return [(a, b) for a, b in zip(edges, edges[1:]) if b - a >= 5]

def row_cells(page, x, limits):
    for top, bottom in bands(page, x):
        yield top, bottom, [cell(page, (a, top, b, bottom)) for a, b in zip(limits, limits[1:])]

def education(raw, *, bssn=False):
    raw = re.sub(r"\b([SD])\s*-\s*(?=(?:IV|III|II|I|[1234])\b)", r"\1-", raw, flags=re.I)
    value = re.sub(r"(?m)^\s*[-•]\s*", "", raw)
    level_pattern = r"S\s*-?\s*[123]|D\s*-?\s*(?:IV|III|II|I|[1234])|Sarjana Terapan|Diploma\s+(?:IV|III|II|I)|Profesi|SLTA(?:/|\s+)sederajat|SMK|SMA|Madrasah Aliyah|Dokter Subspesialis"
    pieces = re.split(rf"(?:[;/]\s*|\n\s*)(?=(?:{level_pattern})(?:\s|\*|/|$))", value, flags=re.I)
    degrees = {"IV": "4", "III": "3", "II": "2", "I": "1"}
    result = []
    for piece in pieces:
        text = clean(piece).strip(" /;")
        if not text:
            continue
        found = re.match(rf"({level_pattern})(?=\s|\*|/|$)\s*", text, re.I)
        level = None
        program = text
        condition = None
        if found:
            official = clean(found.group(1))
            normalized = re.sub(r"[\s-]", "", official.upper())
            if normalized.startswith("D"):
                suffix = normalized.removeprefix("DIPLOMA") if normalized.startswith("DIPLOMA") else normalized[1:]
                normalized = "D" + degrees.get(suffix, suffix) if suffix in degrees or suffix.isdigit() else normalized
            level = {"SARJANATERAPAN": "D4", "MADRASAHALIYAH": "MA", "PROFESI": "Profesi",
                     "DOKTERSUBSPESIALIS": "Subspesialis", "SLTA/SEDERAJAT": "SLTA",
                     "SLTASEDERAJAT": "SLTA"}.get(normalized, normalized)
            program = text[found.end():].strip(" */.;") or None
            if bssn and level in {"SMA", "MA"}:
                condition = "Jurusan IPA bagi lulusan yang tidak menggunakan Kurikulum Merdeka."
        result.append({"level": level, "program": program.title() if program and program.isupper() else program,
                       "raw": text, "key": key(f"{level or ''} {program or ''}"), "match": "exact",
                       "condition": condition})
        if bssn and level in {"SMA", "MA"}:
            result.append({"level": level, "program": "Semua jurusan", "raw": text,
                           "key": key(f"{level} Semua jurusan"), "match": "explicit",
                           "condition": "Semua jurusan bagi lulusan yang menggunakan Kurikulum Merdeka."})
    return list({item["key"]: item for item in result if item["key"]}.values())
