"use client";

import { useEffect, useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { ensurePdfWorker, loadPdfJs } from "@/lib/pdf/core";

export function CompareView() {
  const [files, setFiles] = useState<File[]>([]);
  const [left, setLeft] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function renderSide(file: File | undefined, setter: (v: string | null) => void) {
      if (!file) {
        setter(null);
        return;
      }
      ensurePdfWorker();
      const pdf = await loadPdfJs(await file.arrayBuffer());
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.2 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({
        canvasContext: canvas.getContext("2d")!,
        viewport,
        canvas,
      }).promise;
      if (!cancelled) setter(canvas.toDataURL("image/jpeg", 0.9));
    }
    Promise.all([renderSide(files[0], setLeft), renderSide(files[1], setRight)]).catch((e) =>
      setError(e instanceof Error ? e.message : "Compare failed"),
    );
    return () => {
      cancelled = true;
    };
  }, [files]);

  return (
    <div className="space-y-6">
      <FileDropzone
        accept="application/pdf"
        multiple
        files={files.slice(0, 2)}
        onChange={(f) => setFiles(f.slice(0, 2))}
        label="Select two PDFs to compare"
      />
      <div className="grid gap-4 md:grid-cols-2">
        {[left, right].map((src, i) => (
          <div key={i} className="qp-card overflow-hidden rounded-2xl">
            <div className="border-b border-[var(--line)] px-4 py-2 text-sm font-medium">
              {files[i]?.name || `Document ${i + 1}`}
            </div>
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt={`Compare ${i + 1}`} className="w-full bg-slate-50" />
            ) : (
              <div className="flex h-64 items-center justify-center text-sm text-[var(--muted)]">
                Waiting for file…
              </div>
            )}
          </div>
        ))}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
