import re
from collections import Counter

from bpkp import table_rows
from pdf import ROOT, clean, qty, read_json

def forestry_rows(pages, official):
    rows, totals = [], Counter()
    footer = None
    last_education = None
    ordinal = 0
    header = ("NO", "JABATAN", "Umum", "Disabilitas", "Putra/i Papua", "UNIT PENEMPATAN", "KUALIFIKASI PENDIDIKAN")
    kinds = [("general","Umum"),("disability","Disabilitas"),("papua","Putra/i Papua")]
    for cells, evidence in table_rows(pages,header,"KEMENHUT-1"):
        number, job, general, disability, papua, unit, education = map(clean,cells)
        raw = [general,disability,papua]
        quota = [qty(value or "0") for value in raw]
        if any(value is None for value in quota):
            raise ValueError(f"Kemenhut: kuota tidak valid pada baris {number}")
        if number == "TOTAL":
            footer = quota,evidence
            continue
        ordinal += 1
        if footer or number != str(ordinal) or not job or not unit:
            raise ValueError(f"Kemenhut: baris {number} tidak lengkap pada hlm. {evidence['page']}")
        if education:
            last_education = job,education,evidence
        elif not last_education or last_education[0] != job or cells[-1] is not None:
            raise ValueError(f"Kemenhut: kualifikasi baris {number} tidak terhubung ke sel gabung")
        if not sum(quota):
            continue
        positive = [(kind,count,text) for kind,count,text in zip(kinds,quota,raw,strict=True) if count]
        totals.update({kind[0]:count for kind,count,_ in positive})
        sources = [dict(evidence,table="Rincian kebutuhan CPNS Kementerian Kehutanan")]
        if not education:
            education=last_education[1]
            sources.append(dict(last_education[2],table="Kualifikasi dari sel gabung"))
        rows.append({"record":f"kemenhut:{number}","position":job,"education":re.sub(r";(?:\s*;)+",";",education),
                     "placement":unit,"region":None,"code":None,"categories":[k for k,_,_ in positive],
                     "counts":[n for _,n,_ in positive],"raw_counts":[s for _,_,s in positive],"official":sum(quota),
                     "sources":sources})
    if not footer or footer[0] != [totals[k] for k,_ in kinds] or totals.total() != official:
        raise ValueError(f"Kemenhut: total sumber dan rincian berbeda ({footer and footer[0]}, {totals})")
    return rows,dict(footer[1],table="Total Lampiran Kementerian Kehutanan")

def agriculture_rows(official):
    data = read_json(ROOT/"data"/"sources"/"kementan-2026.json")
    rows = []
    kinds = {"UMUM":"general","CUMLAUDE":"cumlaude","DISABILITAS":"disability","PAPUA":"papua"}
    seen = set()
    for value in data["rows"]:
        source_id, count, job, study, unit = (value[k] for k in ("id","kuota","jabatan","kualifikasi","unit"))
        if source_id in seen or type(count) is not int or count < 1 or not all((job,study,unit)) or value["jalur"] != "CPNS":
            raise ValueError(f"Kementan: baris web tidak valid ({source_id})")
        seen.add(source_id)
        income = value["gaji"]
        rows.append({"record":f"kementan:{source_id}","position":job,"education":study,
                     "placement":" | ".join([*value["induk"],unit]),"region":None,"code":None,
                     "description":value["deskripsi"],
                     "compensation":{"min":income["min"],"max":income["maks"],"currency":"IDR","period":None,
                                     "raw_text":f"Estimasi gaji SSCASN: Rp{income['min']:,} – Rp{income['maks']:,}".replace(",","."),
                                     "url":data["url"]} if income else None,
                     "categories":[(kinds[value["jenis"]],value["jenisLabel"])],"counts":[count],
                     "raw_counts":[str(count)],"official":count,
                     "sources":[{"page":1,"table":"Tabel formasi resmi Kementerian Pertanian","bbox":None,
                                 "url":f"{data['url']}?page={value['source_page']}",
                                 "raw":f"ID {source_id} · {job} · {value['jenisLabel']} · {unit} · {count} kebutuhan · {study}"}]})
    if sum(row["official"] for row in rows) != official or data["total"] != official:
        raise ValueError("Kementan: total tabel web tidak sesuai kuota resmi")
    return rows

def foreign_affairs_rows(official):
    rows = []
    kinds = [("general","Umum"),("papua","Putra/Putri Papua"),("disability","Penyandang Disabilitas")]
    for page, number, job, general, papua, disability, unit, study in read_json(ROOT/"data"/"sources"/"kemlu-2026.json")["rows"]:
        counts = [general,papua,disability]
        total = sum(counts)
        rows.append({"record":f"kemlu:{number}","position":job,"education":study,"placement":unit,"region":None,"code":None,
                     "categories":kinds,"counts":counts,"raw_counts":list(map(str,counts)),"official":total,
                     "sources":[{"page":page,"table":"Jabatan, kualifikasi dan alokasi kebutuhan","bbox":None,
                                 "raw":f"{number} · {job} · {study} · Umum {general}, Papua {papua}, Disabilitas {disability}"},
                                {"page":7,"table":"Penetapan unit oleh panitia","bbox":None,"raw":None}]})
    if sum(row["official"] for row in rows) != official:
        raise ValueError("Kemlu: total transkripsi berbeda dengan rekap PDF")
    return rows
