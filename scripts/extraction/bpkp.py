import re
from collections import Counter

from pdf import clean, qty
from semantics import role_key

ALIASES = {
    "penelaah-teknis-kebijakan-analis-pendidikan-dan-pelatihan": "penelaah-teknis-kebijakan-analis-diklat",
    "pengolah-data-dan-informasi-pengelola-pendidikan-dan-pelatihan": "pengolah-data-dan-informasi-pengelola-diklat",
}
NEED_TYPES = {"Umum": "general", "Penyandang Disabilitas": "disability"}

def table_rows(pages, heading, profile):
    for page in pages:
        tables = [t for t in page["tables"] if t["method"] == "pymupdf" and
                  tuple(map(clean, t["cells"][0][:len(heading)])) == heading]
        if len(tables) != 1:
            raise ValueError(f"{profile} hlm. {page['number']}: tabel tidak ditemukan secara unik.")
        table = tables[0]
        for values, boxes in zip(table["cells"][1:], table["row_boxes"][1:], strict=True):
            present = [box for box in boxes if box]
            bbox = [min(box[0] for box in present), min(box[1] for box in present),
                    max(box[2] for box in present), max(box[3] for box in present)]
            yield values, {"page": page["number"], "profile": profile, "bbox": bbox,
                           "raw": " | ".join(clean(v) for v in values if clean(v))}

def job_groups(pages):
    groups = {}
    current = None
    numbers = set()
    for values, source in table_rows(pages, ("No", "Jabatan", "Deskripsi Pekerjaan"), "BPKP-1"):
        source["table"] = "Rincian Jabatan dan Kualifikasi Pendidikan"
        name = clean(values[1])
        match = re.fullmatch(r"(.+?) (\d[.\d]*) formasi",name,re.I)
        if match:
            if clean(values[0]):
                numbers.add(clean(values[0]))
            title, count = match.groups()
            role = role_key(title)
            description, income = clean(values[2]), clean(values[3])
            amounts = re.fullmatch(r"(\d[.\d]*),00 s\.d\. (\d[.\d]*),00",income,re.I)
            if role in groups or not description or not amounts or qty(count) is None:
                raise ValueError(f"BPKP-1: rincian jabatan tidak valid untuk {title}.")
            current = {"name": title, "official": qty(count), "description": description, "criteria": None,
                       "education": None, "sources": [source],
                       "compensation": {"min": qty(amounts[1]), "max": qty(amounts[2]), "currency": "IDR",
                                        "period": None, "raw_text": income, "url": None}}
            groups[role] = current
        elif name.startswith("Kualifikasi Pendidikan:"):
            if not current or current["education"]:
                raise ValueError(f"BPKP-1 hlm. {source['page']}: kualifikasi tanpa jabatan yang unik.")
            current["education"] = (values[1] or "").partition(":")[2].strip()
            current["sources"].append(source)
        elif name or clean(values[0]):
            raise ValueError(f"BPKP-1 hlm. {source['page']}: baris tak dikenal {name}.")
    if numbers != {str(n) for n in range(1,11)} or not all(group["education"] for group in groups.values()):
        raise ValueError("BPKP-1: nomor atau kualifikasi jabatan tidak lengkap.")
    return groups

def read_appendices(first, second, official):
    groups = job_groups(first)
    rows = []
    counts = Counter()
    total = None
    for values, source in table_rows(second, ("No", "Jabatan", "Formasi", "Unit Kerja Penempatan", "Jumlah"), "BPKP-2"):
        source["table"] = "Rincian Alokasi Penempatan"
        ordinal, title, need, unit, raw = map(clean, values)
        count = qty(raw)
        if ordinal == "TOTAL" and total is None:
            total = count
            continue
        role = role_key(title)
        role = ALIASES.get(role, role)
        if total is not None or ordinal != str(len(rows) + 1) or role not in groups or need not in NEED_TYPES or not unit or not count:
            raise ValueError(f"BPKP-2 hlm. {source['page']}: baris {ordinal} tidak dapat direkonsiliasi.")
        group = groups[role]
        counts[role] += count
        field = re.search(r"\((Rumpun [^)]+)\)", group["name"])
        rows.append({"record": f"bpkp-penempatan:{ordinal}", "position": group["name"],
                     "education": group["education"], "placement": unit, "region": None, "code": None,
                     "job_field": field[1] if field else None, "group_key": role,
                     "categories": [(NEED_TYPES[need],need)], "counts": [count], "raw_counts": [raw],
                     "official": count, "sources": [source, *group["sources"]]})
    expected = {role: group["official"] for role,group in groups.items()}
    if counts != expected or total != official or sum(counts.values()) != official:
        difference = {role: (amount, counts[role]) for role,amount in expected.items() if counts[role] != amount}
        raise ValueError(f"BPKP: total pengumuman {official}, Lampiran II {total}, hasil {sum(counts.values())}. Selisih kelompok: {difference}")
    return rows, groups

def scope_application(clauses, pages):
    for clause in clauses:
        if clause["dataset"] != "requirements" or clause["page"] != 2:
            continue
        parts = re.split(r"(?m)^\s*2\.\s+(?=Persyaratan Khusus)",clause["raw"],maxsplit=1)
        if len(parts) != 2:
            continue
        clause["raw"] = parts[0].rstrip()
        yield {"dataset":"requirements","page":2,"title":"Persyaratan khusus penyandang disabilitas",
               "raw":parts[1],"need_type":"disability","condition":"Khusus kebutuhan penyandang disabilitas."}
        video = re.search(r"(?ms)^b\.\s+(Menyampaikan tautan video.*)$",parts[1])
        if video:
            yield {"dataset":"required-documents","page":2,"title":"Tautan video aktivitas",
                   "raw":video[1],"need_type":"disability","condition":"Khusus kebutuhan penyandang disabilitas."}
    upload = re.search(r"(?ms)f\.\s+Pelamar mengunggah dokumen persyaratan yang terdiri atas:\s*(.*?)^g\.",
                       pages[2]["text"])
    if not upload:
        return
    titles = ["KTP atau Surat Keterangan Kependudukan","Transkrip nilai asli",
              "Surat Pernyataan dan Surat Lamaran","Surat keterangan dokter"]
    for match in re.finditer(r"(?ms)^([1-4])\)\s+(.*?)(?=^\d\)|\Z)",upload[1]):
        number = int(match[1])
        yield {"dataset":"required-documents","page":3,"title":titles[number-1],"raw":match[2].strip(),
               "need_type":"disability" if number==4 else None,
               "condition":"Khusus kebutuhan penyandang disabilitas." if number==4 else None}
