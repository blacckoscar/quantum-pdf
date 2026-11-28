"use client";

import { useEffect, useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import {
  downloadBytes,
  ensurePdfWorker,
  loadPdfJs,
  organizePdf,
  stripExt,
} from "@/lib/pdf/core";
import { Loader2, RotateCw, Trash2 } from "lucide-react";

type Thumb = { index: number; url: string; rotation: number };

export function OrganizeView() {
  const [files, setFiles] = useState<File[]>([]);
  const [thumbs, setThumbs] = useState<Thumb[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function build() {
      if (!files[0]) {
        setThumbs([]);
        return;
      }
      ensurePdfWorker();
      const pdf = await loadPdfJs(await files[0].arrayBuffer());
      const next: Thumb[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 0.35 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({
          canvasContext: canvas.getContext("2d")!,
          viewport,
          canvas,
        }).promise;
        next.push({ index: i - 1, url: canvas.toDataURL("image/jpeg", 0.8), rotation: 0 });
      }
      if (!cancelled) setThumbs(next);
    }
    build().catch((e) => setError(e instanceof Error ? e.message : "Failed to preview"));
    return () => {
      cancelled = true;
    };
  }, [files]);

  async function exportPdf() {
    if (!files[0] || !thumbs.length) return;
    setBusy(true);
    setError(null);
    try {
      const order = thumbs.map((t) => t.index);
      const rotations = Object.fromEntries(thumbs.map((t) => [t.index, t.rotation]));
      const bytes = await organizePdf(files[0], order, rotations);
      downloadBytes(bytes, `${stripExt(files[0].name)}_organized.pdf`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Organize failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <FileDropzone accept="application/pdf" files={files} onChange={setFiles} />
      {thumbs.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {thumbs.map((thumb, i) => (
            <div key={`${thumb.index}-${i}`} className="qp-card overflow-hidden rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumb.url}
                alt={`Page ${thumb.index + 1}`}
                className="aspect-[3/4] w-full object-contain bg-slate-50"
                style={{ transform: `rotate(${thumb.rotation}deg)` }}
              />
              <div className="flex items-center justify-between gap-2 border-t border-[var(--line)] p-2">
                <span className="text-xs font-medium">Page {thumb.index + 1}</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="rounded-lg p-1.5 hover:bg-slate-100"
                    onClick={() =>
                      setThumbs((all) =>
                        all.map((t, idx) =>
                          idx === i ? { ...t, rotation: (t.rotation + 90) % 360 } : t,
                        ),
                      )
                    }
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="rounded-lg p-1.5 hover:bg-slate-100"
                    onClick={() => setThumbs((all) => all.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="rounded-lg px-2 text-xs hover:bg-slate-100"
                    disabled={i === 0}
                    onClick={() =>
                      setThumbs((all) => {
                        const copy = [...all];
                        [copy[i - 1], copy[i]] = [copy[i], copy[i - 1]];
                        return copy;
                      })
                    }
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="rounded-lg px-2 text-xs hover:bg-slate-100"
                    disabled={i === thumbs.length - 1}
                    onClick={() =>
                      setThumbs((all) => {
                        const copy = [...all];
                        [copy[i + 1], copy[i]] = [copy[i], copy[i + 1]];
                        return copy;
                      })
                    }
                  >
                    →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={busy || !thumbs.length}
        onClick={exportPdf}
        className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-deep)] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Save organized PDF
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
