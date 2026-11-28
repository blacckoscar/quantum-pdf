"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  downloadBytes,
  ensurePdfWorker,
  exportEditedPdf,
  extractEditableText,
  extractEmbeddedImages,
  isTextModified,
  loadPdfJs,
  stripExt,
  type TextItemOverlay,
} from "@/lib/pdf/core";
import {
  Download,
  Eraser,
  ImagePlus,
  Loader2,
  MousePointer2,
  Plus,
  Trash2,
  Type,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { FileDropzone } from "@/components/FileDropzone";

type PlacedImage = {
  id: string;
  pageIndex: number;
  url: string;
  bytes: Uint8Array;
  png: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
};

type Redaction = {
  id: string;
  pageIndex: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

type Tool = "select" | "text" | "image" | "redact";

const RENDER_SCALE = 2;

export function PdfEditor() {
  const [files, setFiles] = useState<File[]>([]);
  const file = files[0] || null;
  const [pageUrls, setPageUrls] = useState<string[]>([]);
  const [pageSizes, setPageSizes] = useState<{ width: number; height: number }[]>([]);
  const [items, setItems] = useState<TextItemOverlay[]>([]);
  const [deletedOriginalIds, setDeletedOriginalIds] = useState<string[]>([]);
  const [images, setImages] = useState<PlacedImage[]>([]);
  const [extracted, setExtracted] = useState<
    { id: string; pageIndex: number; url: string; blob: Blob; name: string }[]
  >([]);
  const [redactions, setRedactions] = useState<Redaction[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) || null,
    [items, selectedId],
  );

  const loadDocument = useCallback(async (pdfFile: File) => {
    setLoading(true);
    setError(null);
    try {
      ensurePdfWorker();
      const pdf = await loadPdfJs(await pdfFile.arrayBuffer());
      const urls: string[] = [];
      const sizes: { width: number; height: number }[] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: RENDER_SCALE });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({
          canvasContext: canvas.getContext("2d")!,
          viewport,
          canvas,
        }).promise;
        urls.push(canvas.toDataURL("image/jpeg", 0.95));
        sizes.push({ width: base.width, height: base.height });
      }

      const editable = await extractEditableText(pdfFile);
      const embedded = await extractEmbeddedImages(pdfFile);

      setPageUrls(urls);
      setPageSizes(sizes);
      setItems(editable.items);
      setDeletedOriginalIds([]);
      setExtracted(
        embedded.map((img) => ({
          id: img.id,
          pageIndex: img.pageIndex,
          url: URL.createObjectURL(img.blob),
          blob: img.blob,
          name: img.name,
        })),
      );
      setImages([]);
      setRedactions([]);
      setSelectedId(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to open PDF");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (file) void loadDocument(file);
  }, [file, loadDocument]);

  async function addImageFile(imageFile: File, pageIndex = 0) {
    const bytes = new Uint8Array(await imageFile.arrayBuffer());
    const url = URL.createObjectURL(imageFile);
    const png = imageFile.type.includes("png");
    setImages((all) => [
      ...all,
      {
        id: `placed-${Date.now()}`,
        pageIndex,
        url,
        bytes,
        png,
        x: 72,
        y: 72,
        w: 180,
        h: 120,
      },
    ]);
  }

  async function replaceWithExtracted(extractedId: string) {
    const src = extracted.find((e) => e.id === extractedId);
    if (!src) return;
    const bytes = new Uint8Array(await src.blob.arrayBuffer());
    setImages((all) => [
      ...all,
      {
        id: `placed-${Date.now()}`,
        pageIndex: src.pageIndex,
        url: src.url,
        bytes,
        png: true,
        x: 80,
        y: 80,
        w: 200,
        h: 140,
      },
    ]);
    setTool("select");
  }

  async function save() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await exportEditedPdf(file, {
        textOverlays: items,
        deletedOriginalIds,
        images: images.map((img) => ({
          pageIndex: img.pageIndex,
          bytes: img.bytes,
          x: img.x,
          y: img.y,
          w: img.w,
          h: img.h,
          png: img.png,
        })),
        redactions: redactions.map((r) => ({
          pageIndex: r.pageIndex,
          x: r.x,
          y: r.y,
          w: r.w,
          h: r.h,
        })),
      });
      downloadBytes(bytes, `${stripExt(file.name)}_edited.pdf`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  function pagePoint(
    e: React.MouseEvent<HTMLDivElement>,
    el: HTMLDivElement,
  ): { x: number; y: number } {
    const rect = el.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / zoom,
      y: (e.clientY - rect.top) / zoom,
    };
  }

  if (!file) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <div className="mb-8 text-center">
          <h1 className="font-[family-name:var(--font-syne)] text-3xl font-bold text-[var(--bg-deep)]">
            Edit PDF
          </h1>
          <p className="mt-2 text-[var(--muted)]">
            Your PDF stays pixel-perfect. Click any text to edit it — nothing moves until you change
            it.
          </p>
        </div>
        <FileDropzone
          accept="application/pdf"
          files={files}
          onChange={setFiles}
          label="Upload a PDF to edit"
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="sticky top-16 z-30 border-b border-[var(--line)] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-2 px-4 py-3">
          <ToolBtn active={tool === "select"} onClick={() => setTool("select")} icon={MousePointer2} label="Select" />
          <ToolBtn active={tool === "text"} onClick={() => setTool("text")} icon={Type} label="Text" />
          <ToolBtn
            active={tool === "image"}
            onClick={() => {
              setTool("image");
              fileInputRef.current?.click();
            }}
            icon={ImagePlus}
            label="Image"
          />
          <ToolBtn active={tool === "redact"} onClick={() => setTool("redact")} icon={Eraser} label="Redact" />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void addImageFile(f, 0);
            }}
          />
          <div className="mx-2 h-6 w-px bg-[var(--line)]" />
          <button
            type="button"
            className="rounded-lg p-2 hover:bg-slate-100"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-12 text-center text-xs text-[var(--muted)]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="rounded-lg p-2 hover:bg-slate-100"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))))}
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <div className="flex-1" />
          <button
            type="button"
            className="rounded-full px-3 py-2 text-sm text-[var(--muted)] hover:bg-slate-100"
            onClick={() => {
              setFiles([]);
              setPageUrls([]);
              setItems([]);
              setDeletedOriginalIds([]);
            }}
          >
            New file
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={save}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download
          </button>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-[1400px] flex-1 gap-4 px-4 py-4 lg:grid-cols-[220px_1fr_280px]">
        <aside className="qp-card hidden h-fit rounded-2xl p-3 lg:block">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
            Pages
          </p>
          <div className="space-y-2">
            {pageUrls.map((url, i) => (
              <a
                key={url}
                href={`#page-${i}`}
                className="block overflow-hidden rounded-lg border border-[var(--line)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Page ${i + 1}`} className="w-full" />
              </a>
            ))}
          </div>
        </aside>

        <main className="space-y-6 overflow-auto pb-16">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-20 text-[var(--muted)]">
              <Loader2 className="h-5 w-5 animate-spin" /> Preparing editor…
            </div>
          )}
          {!loading &&
            pageUrls.map((url, pageIndex) => {
              const size = pageSizes[pageIndex] || { width: 612, height: 792 };
              return (
                <div
                  key={pageIndex}
                  id={`page-${pageIndex}`}
                  className="relative mx-auto overflow-hidden rounded-xl border border-[var(--line)] bg-white shadow-lg"
                  style={{
                    width: size.width * zoom,
                    height: size.height * zoom,
                  }}
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    if (target.closest("[data-hit]")) return;
                    if (tool === "select") {
                      setSelectedId(null);
                      return;
                    }
                    const { x, y } = pagePoint(e, e.currentTarget);
                    if (tool === "text") {
                      const id = `new-${Date.now()}`;
                      setItems((all) => [
                        ...all,
                        {
                          id,
                          pageIndex,
                          text: "New text",
                          originalText: "",
                          x,
                          y,
                          width: 140,
                          height: 22,
                          fontSize: 14,
                          color: "#111827",
                          original: false,
                        },
                      ]);
                      setSelectedId(id);
                      setTool("select");
                    }
                    if (tool === "redact") {
                      setRedactions((all) => [
                        ...all,
                        {
                          id: `r-${Date.now()}`,
                          pageIndex,
                          x: x - 40,
                          y: y - 10,
                          w: 160,
                          h: 22,
                        },
                      ]);
                    }
                  }}
                >
                  {/* Exact PDF page — never redrawn as HTML text */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full select-none"
                    draggable={false}
                  />

                  {/* Invisible hit targets over original text; visible only when selected or edited */}
                  {items
                    .filter((item) => item.pageIndex === pageIndex)
                    .map((item) => {
                      const modified = isTextModified(item);
                      const active = selectedId === item.id;
                      const showText = !item.original || modified;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-hit
                          title={item.original && !modified ? item.text : undefined}
                          className={`absolute box-border text-left outline-none ${
                            active
                              ? "z-20 border-2 border-[var(--brand)] bg-[rgba(15,143,138,0.18)]"
                              : modified
                                ? "z-10 border border-transparent"
                                : "z-10 border border-transparent hover:bg-[rgba(15,143,138,0.14)]"
                          }`}
                          style={{
                            left: item.x * zoom,
                            top: item.y * zoom,
                            width: Math.max(8, item.width) * zoom,
                            height: Math.max(8, item.height) * zoom,
                            fontSize: item.fontSize * zoom,
                            color: showText ? item.color : "transparent",
                            lineHeight: 1.1,
                            backgroundColor:
                              item.original && modified
                                ? "#ffffff"
                                : active
                                  ? undefined
                                  : "transparent",
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(item.id);
                            setTool("select");
                          }}
                        >
                          {showText ? (
                            <span className="block whitespace-pre px-0.5">{item.text}</span>
                          ) : (
                            <span className="sr-only">{item.text}</span>
                          )}
                        </button>
                      );
                    })}

                  {images
                    .filter((img) => img.pageIndex === pageIndex)
                    .map((img) => (
                      <div
                        key={img.id}
                        data-hit
                        className="absolute z-20 cursor-move border-2 border-[var(--brand)]"
                        style={{
                          left: img.x * zoom,
                          top: img.y * zoom,
                          width: img.w * zoom,
                          height: img.h * zoom,
                        }}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const startX = e.clientX;
                          const startY = e.clientY;
                          const orig = { x: img.x, y: img.y };
                          function move(ev: PointerEvent) {
                            setImages((all) =>
                              all.map((it) =>
                                it.id === img.id
                                  ? {
                                      ...it,
                                      x: orig.x + (ev.clientX - startX) / zoom,
                                      y: orig.y + (ev.clientY - startY) / zoom,
                                    }
                                  : it,
                              ),
                            );
                          }
                          function up() {
                            window.removeEventListener("pointermove", move);
                            window.removeEventListener("pointerup", up);
                          }
                          window.addEventListener("pointermove", move);
                          window.addEventListener("pointerup", up);
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.url} alt="" className="h-full w-full object-contain" />
                      </div>
                    ))}

                  {redactions
                    .filter((r) => r.pageIndex === pageIndex)
                    .map((r) => (
                      <div
                        key={r.id}
                        data-hit
                        className="absolute z-20 bg-black"
                        style={{
                          left: r.x * zoom,
                          top: r.y * zoom,
                          width: r.w * zoom,
                          height: r.h * zoom,
                        }}
                      />
                    ))}
                </div>
              );
            })}
        </main>

        <aside className="qp-card h-fit space-y-4 rounded-2xl p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Properties
            </p>
            {selected ? (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-[var(--muted)]">
                  {selected.original
                    ? isTextModified(selected)
                      ? "Edited — original glyphs covered on export"
                      : "Original text selected — PDF layout unchanged until you edit"
                    : "New text overlay"}
                </p>
                <label className="block text-sm">
                  <span className="mb-1 block text-[var(--muted)]">Text</span>
                  <textarea
                    value={selected.text}
                    rows={4}
                    autoFocus
                    className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
                    onChange={(e) =>
                      setItems((all) =>
                        all.map((it) =>
                          it.id === selected.id ? { ...it, text: e.target.value } : it,
                        ),
                      )
                    }
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-[var(--muted)]">Font size</span>
                  <input
                    type="number"
                    min={6}
                    max={96}
                    value={Math.round(selected.fontSize)}
                    className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
                    onChange={(e) =>
                      setItems((all) =>
                        all.map((it) =>
                          it.id === selected.id
                            ? { ...it, fontSize: Number(e.target.value) || 12 }
                            : it,
                        ),
                      )
                    }
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-[var(--muted)]">Color</span>
                  <input
                    type="color"
                    value={selected.color}
                    className="h-10 w-full rounded-xl border border-[var(--line)]"
                    onChange={(e) =>
                      setItems((all) =>
                        all.map((it) =>
                          it.id === selected.id ? { ...it, color: e.target.value } : it,
                        ),
                      )
                    }
                  />
                </label>
                {selected.original && isTextModified(selected) && (
                  <button
                    type="button"
                    className="w-full rounded-xl border border-[var(--line)] px-3 py-2 text-sm hover:bg-slate-50"
                    onClick={() =>
                      setItems((all) =>
                        all.map((it) =>
                          it.id === selected.id ? { ...it, text: it.originalText } : it,
                        ),
                      )
                    }
                  >
                    Revert to original
                  </button>
                )}
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  onClick={() => {
                    if (selected.original) {
                      setDeletedOriginalIds((ids) => [...ids, selected.id]);
                      setItems((all) =>
                        all.map((it) =>
                          it.id === selected.id ? { ...it, text: "" } : it,
                        ),
                      );
                    } else {
                      setItems((all) => all.filter((it) => it.id !== selected.id));
                    }
                    setSelectedId(null);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete text
                </button>
              </div>
            ) : (
              <p className="mt-2 text-sm text-[var(--muted)]">
                The page looks exactly like your PDF. Hover text to highlight, then click to edit in
                this panel.
              </p>
            )}
          </div>

          <div className="border-t border-[var(--line)] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                Extracted images
              </p>
              <span className="text-xs text-[var(--muted)]">{extracted.length}</span>
            </div>
            {extracted.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No embeddable images found in this PDF.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {extracted.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    className="overflow-hidden rounded-lg border border-[var(--line)] bg-slate-50 hover:border-[var(--brand)]"
                    title="Place this image onto the PDF"
                    onClick={() => void replaceWithExtracted(img.id)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.name}
                      className="aspect-square w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm hover:bg-slate-50"
            onClick={() => {
              const id = `new-${Date.now()}`;
              setItems((all) => [
                ...all,
                {
                  id,
                  pageIndex: 0,
                  text: "Heading",
                  originalText: "",
                  x: 72,
                  y: 72,
                  width: 160,
                  height: 28,
                  fontSize: 18,
                  color: "#0b1c2c",
                  original: false,
                },
              ]);
              setSelectedId(id);
            }}
          >
            <Plus className="h-4 w-4" /> Add text box
          </button>
        </aside>
      </div>

      {error && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-red-600 px-4 py-2 text-sm text-white shadow-lg">
          {error}
        </div>
      )}
    </div>
  );
}

function ToolBtn({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ${
        active
          ? "bg-[var(--bg-deep)] text-white"
          : "bg-slate-100 text-[var(--ink)] hover:bg-slate-200"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
