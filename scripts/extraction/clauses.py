from __future__ import annotations

import re

from pdf import clean, qty

def textual_facts(raw):
    text = clean(raw)
    facts = {}
    tests = [
        ("TWK", r"(?:TWK|Tes Wawasan Kebangsaan(?: \(TWK\))?)"),
        ("TIU", r"(?:TIU|Tes Intelegensia Umum(?: \(TIU\))?)"),
        ("TKP", r"(?:TKP|Tes Karakteristik Pribadi(?: \(TKP\))?)"),
        ("SKD_total", r"(?:kumulatif (?:nilai )?SKD|ambang batas kumulatif(?: SKD)?)"),
    ]
    cutoffs = []
    for kind, test in tests:
        for found in re.finditer(rf"(?i)\b{test}\s+(?:paling\s+(?:rendah|sedikit)|minimal)\s*(?:sebesar\s+)?(\d+)", text):
            earlier = text[max(0,found.start()-230):found.start()]
            scope_names = re.findall(r"(?i)\b(?:Formasi|Kebutuhan)\s+(?:Khusus\s+)?(?:Umum|Cum Laude|Penyandang Disabilitas|Putra/Putri [\w ]+?(?= [a-z][).]|\.|,)|Lulusan Terbaik)", earlier)
            cutoffs.append({"test":kind,"minimum":int(found.group(1)),
                            "context":scope_names[-1] if scope_names else None,"raw":found.group()})
    if cutoffs:
        facts["cutoffs"] = cutoffs
    weights = [{"test":found.group(1).upper(),"percent":int(found.group(2)),"raw":found.group()}
               for found in re.finditer(r"(?i)(?:bobot (?:penilaian )?|persentase )(SK[BD])\s+(?:sebesar\s+)?(\d+)\s*%",text)]
    if weights:
        facts["weights"] = weights
    commitments = []
    for found in re.finditer(r"(?i)(?:masa\s+)?(?:ikatan(?: wajib)? kerja|tidak mengajukan (?:pindah|mutasi)|tidak mengajukan pemindahan tempat tugas)[^.]{0,55}?\b(\d{1,2})\s*(?:\([^)]*\)\s*)?tahun\b",text):
        commitments.append({"years":int(found.group(1)),"raw":found.group()})
    if commitments:
        facts["tenure_or_transfer"] = commitments
    penalties = []
    for found in re.finditer(r"(?i)(?:denda|sanksi ganti rugi|ganti rugi sebesar)[^.]{0,100}?\bRp\s*([\d.]+)(?:,\d{2}|,-)?",text):
        amount = qty(found.group(1).rstrip("."))
        if amount is not None:
            penalties.append({"amount":amount,"currency":"IDR","raw":found.group()})
    if penalties:
        facts["penalties"] = penalties
    return facts

def requirement_topics(text):
    patterns = {
        "akreditasi":r"\bakreditasi\b", "bahasa":r"\b(?:TOEFL|IELTS|sertifikat bahasa|kemampuan berbahasa)\b",
        "sertifikasi":r"\b(?:sertifikat profesi|sertifikasi profesi|Surat Tanda Registrasi|\(STR\))",
        "pengalaman":r"\bpengalaman kerja\b", "fisik":r"\b(?:tinggi badan|BMI)\b",
        "kesehatan":r"\b(?:surat keterangan sehat|sehat jasmani|ketentuan kesehatan)\b",
        "mutasi":r"\b(?:mutasi|pemindahan tempat tugas)\b", "ikatan-kerja":r"\bikatan(?: wajib)? kerja\b",
    }
    return [key for key, pattern in patterns.items() if re.search(pattern,text,re.I)]
