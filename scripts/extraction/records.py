from __future__ import annotations

import re
from collections import Counter

from clauses import requirement_topics
from model import merge_refs, placement, position_name, source_from
from pdf import clean, education, identifier
from semantics import compensation, gpa_age, role_key

def definition_for(title, definitions):
    slug = role_key(title)
    if slug in definitions:
        return definitions[slug]
    generic = [v for name,v in definitions.items() if slug.startswith(name+"-")]
    return generic[0] if len(generic)==1 else None

def populate(ctx, rows, grand, data):
    doc, family, pages = ctx["doc"],ctx["family"],ctx["pages"]
    aid, did = doc["agency_id"],doc["id"]
    ref, issue, create = ctx["ref"],ctx["issue"],ctx["create_vacancy"]
    reg, scoped = ctx["registration"],ctx["scoped"]
    positions, quals, groups, places, pay = {},{},{},{},{}
    statuses, role_totals, regions = Counter(),Counter(),Counter()
    def evidence(entry):
        supplement = ctx.get("appendices",{}).get(entry.get("profile"))
        if supplement:
            return source_from(supplement["document"],supplement["pages"],entry)
        return source_from(doc,pages,entry)
    for row in rows if doc["active"] else []:
        status = "verified"
        source = [evidence(r) for r in row["sources"]]
        page = source[0]["page_number"]
        if any(n is None for n in row["counts"]) or sum(n or 0 for n in row["counts"])!=row["official"]:
            status = "needs_review"
            issue("row_quota_mismatch",f"Rincian kategori tidak cocok dengan total baris {row['record']}.",page if source[0]["document_id"] == did else 1,status)
        match = education(row["education"],bssn=family=="BSSN")
        if not match:
            issue("missing_education",f"Kualifikasi pendidikan baris {row['record']} belum terurai.",page if source[0]["document_id"] == did else 1,"needs_review")
            continue
        raw_name = row["position"]
        rk, title = role_key(raw_name),position_name(raw_name)
        position_id = identifier("position",did,rk)
        definition = definition_for(title,ctx["definitions"])
        desc, criteria = (definition["description"],definition["criteria"]) if definition else (row.get("description"),None)
        desc_refs = [evidence(s) for s in definition["sources"]] if definition else []
        raw_type = "Fungsional" if re.search(r"(?:^JF |Ahli |Terampil|Asisten Ahli)",raw_name,re.I) else (
            "Pelaksana" if family=="BPK" or re.match(r"Pengadministrasi|Pengolah Data",title,re.I) else None)
        level_found = re.search(r"(Ahli (?:Pertama|Muda|Madya|Utama)|Terampil|Asisten Ahli)",title,re.I)
        level = level_found.group().title() if level_found else None
        positions.setdefault(position_id,{"id":position_id,"name":title,"raw_name":raw_name,"type":raw_type,"level":level,
                                          "description":desc,"criteria":criteria,"source_references":merge_refs(source,desc_refs)})
        comp = (definition.get("compensation") or compensation(definition.get("income"))) if definition else row.get("compensation")
        comp_id = None
        if comp:
            comp_id = identifier("compensation",position_id,comp["min"],comp["max"]) if row.get("compensation") else identifier("compensation",position_id)
            if family=="BPK":
                comp["period"]="per_bulan"
            if family=="KEMENHAM":
                comp["notes"]="Selama CPNS, gaji pokok dan tunjangan kinerja diberikan sebesar 80% sesuai ketentuan sumber."
            pay[comp_id]={"id":comp_id,"position_id":position_id,**comp,"source_references":desc_refs or source}
        place = placement(family,title,row["placement"],row["region"])
        place_id = None
        scope = place.get("scope","unspecified")
        if place:
            place_id = identifier("placement",did,place["name"],place["region"])
            placement_ref = [ref(5,table="III. Wilayah Kerja Penempatan")] if family=="Kejaksaan" else (
                [ref(1)] if family=="MA" else [])
            places.setdefault(place_id,{"id":place_id,**place,"source_references":merge_refs(source,placement_ref)})
        qual_ids = []
        for option in match:
            qualification_id = identifier("qualification",did,option["key"],option["match"],option["condition"])
            qual_ids.append(qualification_id)
            quals.setdefault(qualification_id,{"id":qualification_id,**option,"source_references":source})
        edu_id = identifier("education-group",did,sorted(qual_ids))
        groups.setdefault(edu_id,{"id":edu_id,"raw":row["education"],"qualification_ids":qual_ids,
                                  "shared_quota":len(qual_ids)>1,"source_references":source})
        parent = identifier("allocation",did,"matrix",row["matrix_family"]) if row.get("matrix_family") else (
            ctx.get("group_parents",{}).get(row.get("group_key"),grand))
        if row["region"]:
            region_id = identifier("allocation",parent,"region",row["region"])
            regions[(region_id,parent,row["region"],row["matrix_family"])]+=row["official"]
            parent = region_id
        group_id = identifier("allocation",did,row["record"])
        common = {"position_id":position_id,"placement_id":place_id,"education_group_id":edu_id,
                  "quota_scope":scope,"verification_status":status}
        if len(row["categories"])>1:
            data["vacancies"].append(create(group_id,"subtotal",row["official"],source,parent,**common))
            parent = group_id
        for index, ((category,label),amount) in enumerate(zip(row["categories"],row["counts"],strict=True)):
            rid=identifier("vacancy",did,row["record"],category)
            need={"normalized":category,"raw":label}
            requirements=[a for a in scoped["requirements"] if a["need_type"] in (None,category)]
            documents=[a for a in scoped["required-documents"] if a["need_type"] in (None,category)]
            education_levels={e["level"] for e in match}
            min_age,max_age,gpa,rule_pages=gpa_age(family,raw_name,education_levels,category)
            refs=merge_refs(source,desc_refs,[ref(p) for p in rule_pages],reg["source_references"] if reg else [])
            data["vacancies"].append(create(
                rid,"leaf",amount,refs,parent,**common,official_formation_code=row["code"],need_type=need,
                allocation_group_id=group_id,requirement_ids=[a["id"] for a in requirements],
                required_document_ids=[a["id"] for a in documents],compensation_id=comp_id,
                quota_raw=clean(row["raw_counts"][index]),field_status={"quota":"unextractable"} if amount is None else {},
            ))
            if not amount:
                continue
            req_text=" ".join(clean(a["raw_text"]) for a in requirements) or None
            additional=" ".join(dict.fromkeys(clean(a["raw_text"]) for a in scoped["additional-information"]))
            tags=requirement_topics((req_text or "")+" "+additional)
            flat={
                "id":rid,"document_id":did,"agency_id":aid,"agency":ctx["agency"],"agency_short":ctx["abbr"],
                "agency_kind":ctx["info"].get("kind"),"position_id":position_id,"position":title,
                "position_type":raw_type,"position_level":level,"job_field":row.get("job_field"),"placement_id":place_id,
                "placement":place.get("name"),"placement_scope":scope,
                **{k:place.get(k) for k in ("island","region","province","city","unit")},
                "alternative_locations":place.get("alternative_locations",[]),"alternative_provinces":place.get("alternative_provinces",[]),
                "education_group_id":edu_id,"education":match,"need_type":need,"quota":amount,
                "verification_status":status,"official_formation_code":row["code"],"recruitment_year":doc["recruitment_year"],
                "description":desc,"criteria":criteria,"additional_text":additional[:2500] or None,
                "requirements_text":req_text[:4000] if req_text else None,"requirement_tags":tags,
                "compensation_min":comp["min"] if comp else None,"compensation_max":comp["max"] if comp else None,
                "compensation_url":comp["url"] if comp else None,
                "minimum_gpa":gpa,"minimum_age":min_age,"maximum_age":max_age,"announcement_date":doc["announcement_date"],
                "registration_start":reg["start_date"] if reg else None,"registration_end":reg["end_date"] if reg else None,
                "timezone":reg["timezone"] if reg else None,"tentative":bool(reg and reg["tentative"]),
                "application_url":ctx["application_url"],"source_references":refs,
            }
            flat["field_status"]={k:"not_available" for k,v in flat.items() if v is None}
            if gpa is None:
                flat["field_status"]["minimum_gpa"]="not_applicable" if family=="BSSN" or education_levels=={"SLTA"} else "unverified"
            ctx["listing"].append(flat)
            if status=="verified":
                statuses[category]+=amount
                role_totals[rk]+=amount
    for (rid,parent,name,matrix),amount in regions.items():
        data["vacancies"].append(create(rid,"subtotal",amount,[ref(matrix,table="Lampiran 2 · Matriks unit")],parent,
                                         quota_scope="regional",notes=[name,"Subtotal dari matriks unit"]))
    for name,items in [("positions",positions),("education-qualifications",quals),("education-groups",groups),
                       ("placements",places),("compensations",pay)]:
        data[name].extend(items.values())
    return statuses,role_totals
