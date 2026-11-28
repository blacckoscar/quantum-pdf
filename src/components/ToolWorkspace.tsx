"use client";

import { useMemo, useState } from "react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import type { ToolDef } from "@/lib/tools";
import { FileDropzone } from "@/components/FileDropzone";
import {
  addFormFields,
  addPageNumbers,
  compressPdf,
  cropPdf,
  downloadBytes,
  downloadText,
  extractText,
  flattenPdfA,
  htmlToPdf,
  imagesToPdf,
  mergePdfs,
  pdfPagesToImages,
  pdfToExcelCsv,
  pdfToMarkdown,
  pdfToPptText,
  pdfToWordLike,
  plainTextToPdf,
  protectPdf,
  redactPdf,
  repairPdf,
  rotatePdf,
  signPdf,
  splitPdf,
  stripExt,
  summarizeLocally,
  textFileToPdf,
  translateLocally,
  unlockPdf,
  watermarkPdf,
} from "@/lib/pdf/core";
import { Loader2 } from "lucide-react";
import { CompareView } from "@/components/tools/CompareView";
import { OrganizeView } from "@/components/tools/OrganizeView";
import { SignPad } from "@/components/tools/SignPad";
import Link from "next/link";

export function ToolWorkspace({ tool }: { tool: ToolDef }) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [ranges, setRanges] = useState("");
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const [watermark, setWatermark] = useState("CONFIDENTIAL");
  const [password, setPassword] = useState("");
  const [html, setHtml] = useState("<h1>Hello from Quantum PDF</h1><p>Paste HTML here.</p>");
  const [cropMargin, setCropMargin] = useState(36);
  const [signature, setSignature] = useState<string | null>(null);

  const needsOptions = useMemo(
    () =>
      [
        "split-pdf",
        "rotate-pdf",
        "watermark",
        "protect-pdf",
        "unlock-pdf",
        "html-to-pdf",
        "crop-pdf",
        "sign-pdf",
        "page-numbers",
        "redact-pdf",
      ].includes(tool.slug),
    [tool.slug],
  );

  if (tool.slug === "edit-pdf") {
    return (
      <div className="qp-card rounded-3xl p-8 text-center">
        <h2 className="font-[family-name:var(--font-syne)] text-2xl font-bold text-[var(--bg-deep)]">
          Full visual PDF editor
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-[var(--muted)]">
          Select text, rewrite it, add content, extract embedded images, and replace them — all in
          your browser.
        </p>
        <Link
          href="/editor"
          className="mt-6 inline-flex rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white hover:brightness-95"
        >
          Open Edit PDF
        </Link>
      </div>
    );
  }

  if (tool.slug === "organize-pdf") {
    return <OrganizeView />;
  }

  if (tool.slug === "compare-pdf") {
    return <CompareView />;
  }

  async function run() {
    setError(null);
    setMessage(null);
    if (!files.length && tool.slug !== "html-to-pdf") {
      setError("Add at least one file to continue.");
      return;
    }
    setBusy(true);
    try {
      switch (tool.slug) {
        case "merge-pdf": {
          const bytes = await mergePdfs(files);
          downloadBytes(bytes, "quantum-merged.pdf");
          break;
        }
        case "split-pdf": {
          const parts = await splitPdf(files[0], ranges || undefined);
          if (parts.length === 1) {
            downloadBytes(parts[0].bytes, parts[0].name);
          } else {
            const zip = new JSZip();
            parts.forEach((p) => zip.file(p.name, p.bytes));
            saveAs(await zip.generateAsync({ type: "blob" }), `${stripExt(files[0].name)}_split.zip`);
          }
          break;
        }
        case "rotate-pdf": {
          downloadBytes(await rotatePdf(files[0], angle), `${stripExt(files[0].name)}_rotated.pdf`);
          break;
        }
        case "compress-pdf": {
          const bytes = await compressPdf(files[0]);
          downloadBytes(bytes, `${stripExt(files[0].name)}_compressed.pdf`);
          setMessage(
            `Saved ${(bytes.length / 1024 / 1024).toFixed(2)} MB (was ${(files[0].size / 1024 / 1024).toFixed(2)} MB).`,
          );
          break;
        }
        case "repair-pdf": {
          downloadBytes(await repairPdf(files[0]), `${stripExt(files[0].name)}_repaired.pdf`);
          break;
        }
        case "jpg-to-pdf": {
          downloadBytes(await imagesToPdf(files), "quantum-images.pdf");
          break;
        }
        case "pdf-to-jpg": {
          const images = await pdfPagesToImages(files[0]);
          if (images.length === 1) {
            saveAs(images[0].blob, images[0].name);
          } else {
            const zip = new JSZip();
            images.forEach((img) => zip.file(img.name, img.blob));
            saveAs(await zip.generateAsync({ type: "blob" }), `${stripExt(files[0].name)}_jpg.zip`);
          }
          break;
        }
        case "watermark": {
          downloadBytes(
            await watermarkPdf(files[0], watermark),
            `${stripExt(files[0].name)}_watermarked.pdf`,
          );
          break;
        }
        case "page-numbers": {
          downloadBytes(
            await addPageNumbers(files[0]),
            `${stripExt(files[0].name)}_numbered.pdf`,
          );
          break;
        }
        case "crop-pdf": {
          downloadBytes(
            await cropPdf(files[0], cropMargin),
            `${stripExt(files[0].name)}_cropped.pdf`,
          );
          break;
        }
        case "redact-pdf": {
          // Quick redact: black bar across top sensitive zone of page 1 as starter;
          // deep editor supports freeform redaction boxes.
          const bytes = await redactPdf(files[0], [
            { page: 0, x: 40, y: 700, w: 500, h: 28 },
          ]);
          downloadBytes(bytes, `${stripExt(files[0].name)}_redacted.pdf`);
          setMessage("Applied a sample redaction bar. Use Edit PDF for freeform redactions.");
          break;
        }
        case "protect-pdf": {
          if (!password) throw new Error("Enter a password.");
          downloadBytes(
            await protectPdf(files[0], password),
            `${stripExt(files[0].name)}_protected.pdf`,
          );
          setMessage("Protective export ready. Browser crypto encryption varies by PDF reader.");
          break;
        }
        case "unlock-pdf": {
          downloadBytes(
            await unlockPdf(files[0], password || undefined),
            `${stripExt(files[0].name)}_unlocked.pdf`,
          );
          break;
        }
        case "pdf-forms": {
          downloadBytes(await addFormFields(files[0]), `${stripExt(files[0].name)}_form.pdf`);
          break;
        }
        case "html-to-pdf": {
          const source = files[0] ? await files[0].text() : html;
          downloadBytes(await htmlToPdf(source), "quantum-html.pdf");
          break;
        }
        case "word-to-pdf":
        case "powerpoint-to-pdf":
        case "excel-to-pdf": {
          downloadBytes(await textFileToPdf(files[0]), `${stripExt(files[0].name)}.pdf`);
          setMessage("Converted text content into PDF. Complex Office layouts may need cleanup.");
          break;
        }
        case "pdf-to-word": {
          downloadBytes(
            await pdfToWordLike(files[0]),
            `${stripExt(files[0].name)}.rtf`,
            "application/rtf",
          );
          break;
        }
        case "pdf-to-excel": {
          downloadBytes(
            await pdfToExcelCsv(files[0]),
            `${stripExt(files[0].name)}.csv`,
            "text/csv",
          );
          break;
        }
        case "pdf-to-powerpoint": {
          downloadBytes(
            await pdfToPptText(files[0]),
            `${stripExt(files[0].name)}_slides.txt`,
            "text/plain",
          );
          break;
        }
        case "pdf-to-markdown": {
          downloadText(await pdfToMarkdown(files[0]), `${stripExt(files[0].name)}.md`, "text/markdown");
          break;
        }
        case "pdf-to-pdfa": {
          downloadBytes(await flattenPdfA(files[0]), `${stripExt(files[0].name)}_pdfa.pdf`);
          break;
        }
        case "ocr-pdf": {
          const text = await extractText(files[0]);
          downloadBytes(await plainTextToPdf(text, stripExt(files[0].name)), `${stripExt(files[0].name)}_ocr.pdf`);
          setMessage("Built a searchable text PDF from the existing text layer / rendered content.");
          break;
        }
        case "ai-summarizer": {
          downloadText(await summarizeLocally(files[0]), `${stripExt(files[0].name)}_summary.md`);
          break;
        }
        case "translate-pdf": {
          downloadText(await translateLocally(files[0]), `${stripExt(files[0].name)}_translated.md`);
          break;
        }
        case "sign-pdf": {
          if (!signature) throw new Error("Draw a signature first.");
          downloadBytes(await signPdf(files[0], signature), `${stripExt(files[0].name)}_signed.pdf`);
          break;
        }
        default:
          throw new Error("This tool is not wired yet.");
      }
      if (!message) setMessage("Done — your download should start automatically.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <FileDropzone
        accept={tool.accept}
        multiple={tool.multiple}
        files={files}
        onChange={setFiles}
        label={tool.multiple ? `Select files for ${tool.name}` : `Select a file for ${tool.name}`}
      />

      {needsOptions && (
        <div className="qp-card space-y-4 rounded-2xl p-5">
          {tool.slug === "split-pdf" && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Pages (optional)</span>
              <input
                value={ranges}
                onChange={(e) => setRanges(e.target.value)}
                placeholder="e.g. 1-3,5 — leave empty to split every page"
                className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
              />
            </label>
          )}
          {tool.slug === "rotate-pdf" && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Rotation</span>
              <select
                value={angle}
                onChange={(e) => setAngle(Number(e.target.value) as 90 | 180 | 270)}
                className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
              >
                <option value={90}>90°</option>
                <option value={180}>180°</option>
                <option value={270}>270°</option>
              </select>
            </label>
          )}
          {tool.slug === "watermark" && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Watermark text</span>
              <input
                value={watermark}
                onChange={(e) => setWatermark(e.target.value)}
                className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
              />
            </label>
          )}
          {(tool.slug === "protect-pdf" || tool.slug === "unlock-pdf") && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
              />
            </label>
          )}
          {tool.slug === "html-to-pdf" && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium">HTML source</span>
              <textarea
                value={html}
                onChange={(e) => setHtml(e.target.value)}
                rows={8}
                className="w-full rounded-xl border border-[var(--line)] px-3 py-2 font-mono text-xs"
              />
            </label>
          )}
          {tool.slug === "crop-pdf" && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Margin crop (pt)</span>
              <input
                type="number"
                min={0}
                max={120}
                value={cropMargin}
                onChange={(e) => setCropMargin(Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--line)] px-3 py-2"
              />
            </label>
          )}
          {tool.slug === "sign-pdf" && <SignPad onChange={setSignature} />}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={run}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-deep)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-deep)] disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? "Working…" : `Run ${tool.name}`}
        </button>
        {files.length > 1 && tool.slug === "merge-pdf" && (
          <button
            type="button"
            className="text-sm text-[var(--muted)] underline"
            onClick={() => setFiles((f) => [...f].reverse())}
          >
            Reverse order
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}
    </div>
  );
}
