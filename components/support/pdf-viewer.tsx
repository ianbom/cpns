"use client";

import { useEffect, useRef, useState } from "react";
import { actionClass, fieldClass } from "./ui";

export default function PdfViewer({ url, initialPage, total }: { url: string; initialPage: number; total: number }) {
  const [page, setPage] = useState(Math.max(1, Math.min(initialPage, total || 1)));
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const canvas = useRef<HTMLCanvasElement>(null);
  const document = useRef<Awaited<ReturnType<typeof import("pdfjs-dist").getDocument>["promise"]> | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let destroy: (() => void) | undefined;
    import("pdfjs-dist").then(async ({ getDocument, GlobalWorkerOptions }) => {
      if (!active) return;
      GlobalWorkerOptions.workerSrc = "/dokumen/worker";
      const task = getDocument({ url });
      destroy = () => { void task.destroy(); };
      const pdf = await task.promise;
      if (!active) return;
      document.current = pdf;
      setReady(true);
    }).catch(() => { if (active) setStatus("error"); });
    return () => { active = false; destroy?.(); };
  }, [url]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    let cancel: (() => void) | undefined;
    async function render() {
      const pdfPage = await document.current?.getPage(page);
      const target = canvas.current;
      if (!active || !pdfPage || !target) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const viewport = pdfPage.getViewport({ scale: Math.min(1200 / natural.width, 1800 / natural.height) });
      // Render offscreen to avoid competing canvas contexts during rapid navigation.
      const image = window.document.createElement("canvas");
      image.width = Math.ceil(viewport.width);
      image.height = Math.ceil(viewport.height);
      const task = pdfPage.render({ canvas: image, viewport });
      cancel = () => task.cancel();
      await task.promise;
      if (!active) return;
      target.width = image.width;
      target.height = image.height;
      target.getContext("2d")?.drawImage(image, 0, 0);
      setStatus("ready");
    }
    render().catch(() => { if (active) setStatus("error"); });
    return () => { active = false; cancel?.(); };
  }, [page, ready]);

  function change(next: number) {
    if (!ready || !Number.isSafeInteger(next) || next < 1 || next > total || next === page) return;
    setStatus("loading");
    setPage(next);
    const address = new URL(window.location.href);
    address.searchParams.set("page", String(next));
    window.history.replaceState(null, "", address);
  }

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={actionClass} onClick={() => change(page - 1)} disabled={page <= 1 || !ready}>Sebelumnya</button>
      <span role="status" className="px-2 text-sm">Halaman {page} / {total}</span>
      <button type="button" className={actionClass} onClick={() => change(page + 1)} disabled={page >= total || !ready}>Berikutnya</button>
      <form className="flex items-center gap-2" onSubmit={(event) => {
        event.preventDefault();
        change(Number(new FormData(event.currentTarget).get("page")));
      }}>
        <input className={`${fieldClass} w-20`} name="page" key={page} type="number" min={1} max={total} defaultValue={page} disabled={!ready} required aria-label="Nomor halaman PDF" />
        <button type="submit" className={actionClass} disabled={!ready}>Ke halaman</button>
      </form>
      <a className={actionClass} href={url + "#page=" + page} target="_blank" rel="noreferrer">Buka PDF asli</a>
    </div>
    {status === "error" && <p role="alert">Pratinjau gagal dimuat. Gunakan tautan PDF asli.</p>}
    {status === "loading" && <p role="status">Memuat halaman PDF…</p>}
    <canvas ref={canvas} hidden={status !== "ready"} role="img" aria-label={`Pratinjau halaman ${page}`} className="mx-auto h-auto w-full max-w-4xl border border-border bg-white" />
  </div>;
}
