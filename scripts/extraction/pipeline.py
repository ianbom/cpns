from __future__ import annotations

import gzip
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
GENERATED = DATA / "generated"
REPORTS = DATA / "reports"

try:
    import fitz
    import pdfplumber
except ImportError:
    candidate = ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if candidate.is_file() and Path(sys.executable).resolve() != candidate.resolve():
        sys.exit(subprocess.call([str(candidate), __file__, *sys.argv[1:]]))
    raise SystemExit("Jalankan: python -m pip install -r requirements.txt")

from pdf import digest, encode, extract, now, read_json, write_json

def atomic_write(path, data):
    if path.is_file() and path.read_bytes() == data:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".tmp-", delete=False) as stream:
        tmp = Path(stream.name)
        stream.write(data)
        stream.flush()
        os.fsync(stream.fileno())
    try:
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)

def config():
    mapping = DATA / "mappings" / "documents.json"
    return read_json(mapping) | read_json(mapping.with_name("nasional.json"))

def source_paths():
    root = ROOT / "Formasi"
    return sorted((p for p in root.rglob("*") if p.is_file() and p.suffix.lower() == ".pdf"),
                  key=lambda p: (p.relative_to(root).as_posix().casefold(), p.relative_to(root).as_posix()))

def extractor_version():
    # Pertahankan hash cache lama pada checkout LF dan CRLF.
    parser = Path(__file__).with_name("pdf.py").read_text(encoding="utf8").replace("\n", "\r\n")
    mapping = (DATA / "mappings" / "documents.json").read_text(encoding="utf8")
    return digest((parser + mapping).encode())

def raw_path(checksum):
    return DATA / "raw" / f"{checksum}.json"

def announcement(path):
    with fitz.open(path) as doc:
        pages = []
        for page in doc:
            text = page.get_text()
            pages.append({"number": page.number+1, "text": text, "text_method": "text" if text.strip() else "no_text",
                          "tables": [], "images": page.get_images(), "links": [], "sections": [],
                          "visual_transcriptions": [], "footnotes": []})
        return {"pages": pages, "extracted_at": now()}

def inventory(extract_new=False):
    mappings = config()
    configs = {re.sub(r"\s", "", item["checksum"]): family for family, item in mappings.items()}
    result = []
    failures = []
    source_files = source_paths()
    if not source_files:
        raise ValueError("Folder Formasi tidak mengandung PDF.")
    for path in source_files:
        relative = path.relative_to(ROOT).as_posix()
        try:
            checksum = digest(path.read_bytes())
            family = configs.get(checksum)
            cache = raw_path(checksum)
            mapping = mappings.get(family, {})
            compressed = mapping.get("compact_raw") or mapping.get("national")
            if compressed:
                cache = cache.with_suffix(".json.gz")
            raw = (json.loads(gzip.decompress(cache.read_bytes())) if compressed else read_json(cache)) if cache.exists() else None
            version = "announcement-v1" if mapping.get("national") else extractor_version()
            if not raw or raw.get("extractor_version") != version:
                if not extract_new:
                    raise ValueError("Cache belum tersedia atau versi berubah. Jalankan data:extract.")
                old_time = raw["extracted_at"] if raw else None
                raw = announcement(path) if mapping.get("national") else extract(path, checksum, mapping.get("adapter", family), mapping.get("visual", {}))
                raw["extracted_at"] = old_time or raw["extracted_at"]
                raw["extractor_version"] = version
                atomic_write(cache, gzip.compress(encode(raw),mtime=0) if compressed else encode(raw))
            result.append({"path": path, "relative": relative, "checksum": checksum, "family": family, "raw": raw})
            print(f"{relative}: {len(raw['pages'])} halaman", flush=True)
        except Exception as exc:
            failures.append({"file": relative, "error": str(exc)})
    if failures:
        atomic_write(REPORTS / "last-failed-extraction.json", encode({"timestamp": now(), "failures": failures}))
        raise ValueError(json.dumps(failures, ensure_ascii=False))
    return result

def validator(root):
    # Use the installed executable directly on Windows and POSIX.
    cli = ROOT / "node_modules" / "tsx" / "dist" / "cli.mjs"
    subprocess.run(["node", str(cli), str(ROOT / "scripts" / "validate-data.ts"), str(root)],
                   check=True, cwd=ROOT)

def snapshot_path():
    return GENERATED / "snapshots" / read_json(GENERATED / "manifest.json")["snapshot"]

def sync(extract_new=True):
    from normalize import build
    sources = inventory(extract_new=extract_new)
    datasets, reports = build(sources, config())
    meta_files = sorted([*datasets, "manifest.json"])
    national = datasets.pop("national.json.gz")
    payload = gzip.compress(json.dumps(national, ensure_ascii=False, separators=(",",":")).encode(), compresslevel=3, mtime=0)
    content = digest(encode([datasets, reports, digest(payload)]))[:24]
    target = GENERATED / "snapshots" / content
    previous_manifest = read_json(GENERATED / "manifest.json") if (GENERATED / "manifest.json").exists() else {}
    manifest = {"schema_version": 1, "snapshot": content, "files": meta_files,
                "documents": len(sources), "pages": len(reports["page-coverage.json"]),
                "generated_at": previous_manifest.get("generated_at") if previous_manifest.get("snapshot") == content else now()}
    DATA.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".stage-", dir=DATA) as temporary:
        stage = Path(temporary) / "snapshot"
        for name, values in datasets.items():
            write_json(stage / name, values)
        for name, values in reports.items():
            write_json(stage / "reports" / name, values)
        write_json(stage / "manifest.json", manifest)
        (stage / "national.json.gz").write_bytes(payload)
        validator(stage)
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            stage.rename(target)
        for source in sources:
            path = ROOT / "public" / "documents" / f"{source['checksum']}.pdf"
            if not path.exists() or digest(path.read_bytes()) != source["checksum"]:
                atomic_write(path, source["path"].read_bytes())
        atomic_write(GENERATED / "national.json.gz", payload)
        for name in datasets:
            atomic_write(GENERATED / name, (target / name).read_bytes())
        for name in reports:
            atomic_write(REPORTS / name, (target / "reports" / name).read_bytes())
        atomic_write(GENERATED / "manifest.json", (target / "manifest.json").read_bytes())
    print(f"Snapshot {content} · {len(datasets)} dataset · {len(reports['page-coverage.json'])} halaman")

def main():
    sys.stdout.reconfigure(encoding="utf-8")
    command = sys.argv[1] if len(sys.argv) > 1 else "sync"
    if command == "validate":
        validator(snapshot_path())
        return
    if command not in {"extract", "normalize", "index", "stats", "sync"}:
        raise SystemExit("Gunakan extract, normalize, validate, index, stats, atau sync.")
    DATA.mkdir(exist_ok=True)
    lock = DATA / ".sync.lock"
    try:
        lock.mkdir()
    except FileExistsError:
        raise SystemExit("Pipeline sedang berjalan. Jika proses terhenti, periksa pemilik lock sebelum membuka data/.sync.lock.")
    try:
        (lock / "pid").write_text(str(os.getpid()), encoding="ascii")
        if command == "extract":
            inventory(extract_new=True)
        else:
            # All published artifacts share one snapshot. Rebuild together on any publication.
            sync(extract_new=command == "sync")
    finally:
        shutil.rmtree(lock)

if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        raise SystemExit(str(exc)) from exc
