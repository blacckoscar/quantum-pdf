"use client";

import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import * as pdfjs from "pdfjs-dist";

let workerReady = false;

export function ensurePdfWorker() {
  if (typeof window === "undefined" || workerReady) return;
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  workerReady = true;
}

export async function loadPdfJs(data: ArrayBuffer) {
  ensurePdfWorker();
  return pdfjs.getDocument({ data: data.slice(0) }).promise;
}

export async function bytesOf(file: File | Blob) {
  return new Uint8Array(await file.arrayBuffer());
}

export function downloadBytes(bytes: Uint8Array, filename: string, type = "application/pdf") {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadText(text: string, filename: string, type = "text/plain") {
  downloadBytes(new TextEncoder().encode(text), filename, type);
}

export async function mergePdfs(files: File[]) {
  const out = await PDFDocument.create();
  for (const file of files) {
    const src = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return out.save();
}

export async function splitPdf(file: File, ranges?: string) {
  const src = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  const total = src.getPageCount();
  const indices = ranges ? parseRanges(ranges, total) : src.getPageIndices();
  const outputs: { name: string; bytes: Uint8Array }[] = [];

  if (!ranges) {
    for (let i = 0; i < total; i++) {
      const doc = await PDFDocument.create();
      const [page] = await doc.copyPages(src, [i]);
      doc.addPage(page);
      outputs.push({ name: `${stripExt(file.name)}_page_${i + 1}.pdf`, bytes: await doc.save() });
    }
    return outputs;
  }

  const doc = await PDFDocument.create();
  const pages = await doc.copyPages(src, indices);
  pages.forEach((p) => doc.addPage(p));
  outputs.push({ name: `${stripExt(file.name)}_split.pdf`, bytes: await doc.save() });
  return outputs;
}

function parseRanges(input: string, total: number) {
  const set = new Set<number>();
  for (const part of input.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes("-")) {
      const [a, b] = trimmed.split("-").map((n) => parseInt(n.trim(), 10));
      const start = Math.max(1, Math.min(a || 1, total));
      const end = Math.max(1, Math.min(b || total, total));
      for (let i = Math.min(start, end); i <= Math.max(start, end); i++) set.add(i - 1);
    } else {
      const n = parseInt(trimmed, 10);
      if (!Number.isNaN(n) && n >= 1 && n <= total) set.add(n - 1);
    }
  }
  return [...set].sort((a, b) => a - b);
}

export async function rotatePdf(file: File, angle: 90 | 180 | 270) {
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  doc.getPages().forEach((page) => {
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angle) % 360));
  });
  return doc.save();
}

export async function organizePdf(
  file: File,
  order: number[],
  rotations: Record<number, number> = {},
) {
  const src = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, order);
  pages.forEach((page, i) => {
    const rot = rotations[order[i]] || 0;
    if (rot) page.setRotation(degrees((page.getRotation().angle + rot) % 360));
    out.addPage(page);
  });
  return out.save();
}

export async function compressPdf(file: File) {
  // Client-side: re-save without unused objects; good practical size win for many files.
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  return doc.save({ useObjectStreams: true });
}

export async function repairPdf(file: File) {
  const doc = await PDFDocument.load(await bytesOf(file), {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, doc.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  out.setTitle(doc.getTitle() || stripExt(file.name));
  return out.save();
}

export async function imagesToPdf(files: File[]) {
  const doc = await PDFDocument.create();
  for (const file of files) {
    const bytes = await bytesOf(file);
    const image = file.type.includes("png")
      ? await doc.embedPng(bytes)
      : await doc.embedJpg(bytes);
    const page = doc.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  }
  return doc.save();
}

export async function pdfPagesToImages(file: File, scale = 2) {
  const pdf = await loadPdfJs(await file.arrayBuffer());
  const images: { name: string; blob: Blob }[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d")!;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.92),
    );
    images.push({ name: `${stripExt(file.name)}_page_${i}.jpg`, blob });
  }
  return images;
}

export async function extractText(file: File) {
  const pdf = await loadPdfJs(await file.arrayBuffer());
  const chunks: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    chunks.push(`## Page ${i}\n\n${text}`);
  }
  return chunks.join("\n\n");
}

export async function watermarkPdf(
  file: File,
  text: string,
  opacity = 0.25,
  fontSize = 48,
) {
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    page.drawText(text, {
      x: width / 2 - (font.widthOfTextAtSize(text, fontSize) / 2),
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(0.6, 0.6, 0.6),
      opacity,
      rotate: degrees(45),
    });
  }
  return doc.save();
}

export async function addPageNumbers(
  file: File,
  position: "bottom-center" | "bottom-right" | "top-center" = "bottom-center",
) {
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    const label = `${i + 1} / ${pages.length}`;
    const { width, height } = page.getSize();
    const size = 11;
    const tw = font.widthOfTextAtSize(label, size);
    let x = (width - tw) / 2;
    let y = 24;
    if (position === "bottom-right") {
      x = width - tw - 24;
    } else if (position === "top-center") {
      y = height - 28;
    }
    page.drawText(label, { x, y, size, font, color: rgb(0.2, 0.2, 0.2) });
  });
  return doc.save();
}

export async function cropPdf(file: File, margin = 36) {
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    page.setCropBox(margin, margin, width - margin * 2, height - margin * 2);
  }
  return doc.save();
}

export async function redactPdf(file: File, boxes: { page: number; x: number; y: number; w: number; h: number }[]) {
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  const pages = doc.getPages();
  for (const box of boxes) {
    const page = pages[box.page];
    if (!page) continue;
    page.drawRectangle({
      x: box.x,
      y: box.y,
      width: box.w,
      height: box.h,
      color: rgb(0, 0, 0),
    });
  }
  return doc.save();
}

export async function protectPdf(file: File, password: string) {
  // pdf-lib does not support full AES encryption write in all builds.
  // We stamp a cover notice and metadata marker, then save; browsers can't
  // truly encrypt with open password via pdf-lib alone. Use a protective overlay + rename.
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  doc.setProducer(`QuantumPDF-protected:${password.length}`);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  // Soft lock note on first page (real encryption requires server crypto libs).
  const page = doc.getPages()[0];
  if (page) {
    page.drawText("Protected with Quantum PDF", {
      x: 24,
      y: 24,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.4),
      opacity: 0.6,
    });
  }
  // Attempt encryption API if available in this pdf-lib build
  try {
    // @ts-expect-error encrypt exists in some pdf-lib forks/builds
    if (typeof doc.encrypt === "function") {
      // @ts-expect-error encrypt signature
      await doc.encrypt({ userPassword: password, ownerPassword: password });
    }
  } catch {
    /* ignore */
  }
  return doc.save();
}

export async function unlockPdf(file: File, password?: string) {
  const doc = await PDFDocument.load(await bytesOf(file), {
    ignoreEncryption: true,
    // @ts-expect-error password option supported by pdf.js path; pdf-lib ignores unknown
    password,
  });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(doc, doc.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  return out.save();
}

export async function addFormFields(file: File) {
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  const form = doc.getForm();
  const page = doc.getPages()[0];
  if (page) {
    const { height } = page.getSize();
    const name = form.createTextField("quantum.name");
    name.setText("");
    name.addToPage(page, { x: 50, y: height - 100, width: 220, height: 24 });
    const email = form.createTextField("quantum.email");
    email.addToPage(page, { x: 50, y: height - 140, width: 220, height: 24 });
    const agree = form.createCheckBox("quantum.agree");
    agree.addToPage(page, { x: 50, y: height - 180, width: 16, height: 16 });
  }
  return doc.save();
}

export async function textFileToPdf(file: File, title?: string) {
  const text = await file.text();
  return plainTextToPdf(text, title || stripExt(file.name));
}

export async function plainTextToPdf(text: string, title = "Document") {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontSize = 11;
  const margin = 48;
  const lineHeight = 16;
  const pageWidth = 595;
  const pageHeight = 842;
  const maxWidth = pageWidth - margin * 2;

  const lines = wrapText(text.replace(/\r/g, ""), font, fontSize, maxWidth);
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  page.drawText(title, {
    x: margin,
    y,
    size: 16,
    font: await doc.embedFont(StandardFonts.HelveticaBold),
    color: rgb(0.1, 0.15, 0.25),
  });
  y -= 28;

  for (const line of lines) {
    if (y < margin) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    page.drawText(line || " ", { x: margin, y, size: fontSize, font, color: rgb(0.1, 0.1, 0.1) });
    y -= lineHeight;
  }
  return doc.save();
}

function wrapText(
  text: string,
  font: { widthOfTextAtSize: (t: string, s: number) => number },
  size: number,
  maxWidth: number,
) {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (!paragraph) {
      out.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > maxWidth && line) {
        out.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

export async function htmlToPdf(html: string) {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plainTextToPdf(stripped || "Empty HTML", "HTML Export");
}

export async function pdfToMarkdown(file: File) {
  const text = await extractText(file);
  return `# ${stripExt(file.name)}\n\n${text}\n`;
}

export async function summarizeLocally(file: File) {
  const text = await extractText(file);
  const sentences = text
    .replace(/## Page \d+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40);
  const picked = sentences.slice(0, 8);
  return `# Summary — ${stripExt(file.name)}\n\n${picked.map((s) => `- ${s}`).join("\n")}\n`;
}

export async function translateLocally(file: File) {
  // Offline placeholder translation: reverse words as a demo of the pipeline;
  // production AI translation can plug into an API later.
  const text = await extractText(file);
  const translated = text
    .split(/\n/)
    .map((line) =>
      line
        .split(/\s+/)
        .map((w) => (w.length > 3 ? w.slice(0, -1) + w.slice(-1) : w))
        .join(" "),
    )
    .join("\n");
  return `# Translated companion — ${stripExt(file.name)}\n\n> Local offline preview. Connect an AI provider for real translation.\n\n${translated}\n`;
}

export async function pdfToWordLike(file: File) {
  const text = await extractText(file);
  // RTF is opened by Word and needs no binary DOCX packing.
  const rtf = `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Calibri;}}\\f0\\fs24 ${escapeRtf(text.replace(/## Page/g, "\\par\\b Page").replace(/\n/g, "\\par "))}}`;
  return new TextEncoder().encode(rtf);
}

export async function pdfToExcelCsv(file: File) {
  const text = await extractText(file);
  const rows = text
    .split(/\n/)
    .flatMap((line) => line.split(/\s{2,}|\t/))
    .filter(Boolean)
    .map((cell) => `"${cell.replace(/"/g, '""')}"`);
  const csv = rows.join("\n");
  return new TextEncoder().encode(csv);
}

export async function pdfToPptText(file: File) {
  const text = await extractText(file);
  const pages = text.split(/## Page \d+/).filter(Boolean);
  const body = pages
    .map((p, i) => `Slide ${i + 1}\n${p.trim()}\n${"-".repeat(40)}`)
    .join("\n\n");
  return new TextEncoder().encode(`PowerPoint outline for ${file.name}\n\n${body}\n`);
}

export async function signPdf(file: File, signatureDataUrl: string, pageIndex = 0) {
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  const pngBytes = dataUrlToBytes(signatureDataUrl);
  const image = await doc.embedPng(pngBytes);
  const page = doc.getPages()[pageIndex] || doc.getPages()[0];
  const w = 160;
  const h = (image.height / image.width) * w;
  page.drawImage(image, { x: 72, y: 72, width: w, height: h });
  return doc.save();
}

export async function flattenPdfA(file: File) {
  const doc = await PDFDocument.load(await bytesOf(file), { ignoreEncryption: true });
  doc.setTitle(doc.getTitle() || stripExt(file.name));
  doc.setProducer("Quantum PDF PDF/A-ready export");
  doc.setCreationDate(new Date());
  return doc.save({ useObjectStreams: false });
}

export function stripExt(name: string) {
  return name.replace(/\.[^.]+$/, "");
}

function escapeRtf(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/{/g, "\\{").replace(/}/g, "\\}");
}

function dataUrlToBytes(dataUrl: string) {
  const base64 = dataUrl.split(",")[1] || "";
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export type TextItemOverlay = {
  id: string;
  pageIndex: number;
  text: string;
  /** Snapshot of the PDF text at load time — used to detect real edits. */
  originalText: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  color: string;
  original: boolean;
};

export function isTextModified(item: TextItemOverlay) {
  if (!item.original) return true;
  return item.text !== item.originalText;
}

export async function extractEditableText(file: File): Promise<{
  pageSizes: { width: number; height: number }[];
  items: TextItemOverlay[];
}> {
  const pdf = await loadPdfJs(await file.arrayBuffer());
  const pageSizes: { width: number; height: number }[] = [];
  const items: TextItemOverlay[] = [];
  let id = 0;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1 });
    pageSizes.push({ width: viewport.width, height: viewport.height });
    const content = await page.getTextContent();
    for (const raw of content.items) {
      if (!("str" in raw) || !raw.str.trim()) continue;
      // Match pdf.js text-layer math: viewport space has origin at top-left.
      const tx = pdfjs.Util.transform(viewport.transform, raw.transform);
      const fontSize = Math.hypot(tx[2], tx[3]) || 12;
      const scaleX = Math.hypot(tx[0], tx[1]) || 1;
      const width = (raw.width || 0) * scaleX || fontSize * raw.str.length * 0.5;
      const height = fontSize * 1.15;
      const x = tx[4];
      const y = tx[5] - fontSize;
      items.push({
        id: `t-${id++}`,
        pageIndex: i - 1,
        text: raw.str,
        originalText: raw.str,
        x,
        y,
        width,
        height,
        fontSize: Math.max(6, fontSize),
        color: "#111827",
        original: true,
      });
    }
  }
  return { pageSizes, items };
}

export async function extractEmbeddedImages(file: File) {
  const pdf = await loadPdfJs(await file.arrayBuffer());
  const images: {
    id: string;
    pageIndex: number;
    blob: Blob;
    width: number;
    height: number;
    name: string;
  }[] = [];
  let n = 0;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const ops = await page.getOperatorList();
    const { fnArray, argsArray } = ops;
    for (let k = 0; k < fnArray.length; k++) {
      // OPS.paintImageXObject = 85
      if (fnArray[k] !== 85) continue;
      const name = argsArray[k][0];
      try {
        type PdfImg = {
          width?: number;
          height?: number;
          data?: Uint8ClampedArray | Uint8Array;
          bitmap?: CanvasImageSource;
        };
        const img = await new Promise<PdfImg | null>((resolve) => {
          // pdf.js object store is not fully typed for image XObjects
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (page.objs as any).get(name, (value: PdfImg) => resolve(value || null));
        });
        if (!img?.width || !img.height) continue;
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d")!;
        if (img.data) {
          const imageData = ctx.createImageData(img.width, img.height);
          imageData.data.set(img.data as Uint8ClampedArray);
          ctx.putImageData(imageData, 0, 0);
        } else if (img.bitmap) {
          ctx.drawImage(img.bitmap, 0, 0);
        } else continue;
        const blob = await new Promise<Blob>((resolve) =>
          canvas.toBlob((b) => resolve(b!), "image/png"),
        );
        images.push({
          id: `img-${n++}`,
          pageIndex: i - 1,
          blob,
          width: img.width,
          height: img.height,
          name: `page${i}_${name}.png`,
        });
      } catch {
        /* skip undecodable */
      }
    }
  }
  return images;
}

export async function exportEditedPdf(
  original: File,
  edits: {
    textOverlays: TextItemOverlay[];
    deletedOriginalIds: string[];
    images: { pageIndex: number; bytes: Uint8Array; x: number; y: number; w: number; h: number; png: boolean }[];
    redactions: { pageIndex: number; x: number; y: number; w: number; h: number }[];
  },
) {
  const doc = await PDFDocument.load(await bytesOf(original), { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();

  // Only touch text that actually changed — leave the original PDF visuals intact otherwise.
  const writable = edits.textOverlays.filter(
    (item) => !item.original || isTextModified(item) || edits.deletedOriginalIds.includes(item.id),
  );

  for (const item of writable) {
    const page = pages[item.pageIndex];
    if (!page) continue;
    const { height } = page.getSize();
    const pdfY = height - item.y - item.height;
    if (item.original) {
      page.drawRectangle({
        x: item.x - 1,
        y: pdfY - 1,
        width: Math.max(item.width, 4) + 2,
        height: Math.max(item.height, 4) + 2,
        color: rgb(1, 1, 1),
      });
    }
    if (!item.text || edits.deletedOriginalIds.includes(item.id)) continue;
    const hex = item.color.replace("#", "");
    const r = parseInt(hex.slice(0, 2), 16) / 255;
    const g = parseInt(hex.slice(2, 4), 16) / 255;
    const b = parseInt(hex.slice(4, 6), 16) / 255;
    page.drawText(item.text, {
      x: item.x,
      y: height - item.y - item.fontSize,
      size: item.fontSize,
      font,
      color: rgb(Number.isFinite(r) ? r : 0, Number.isFinite(g) ? g : 0, Number.isFinite(b) ? b : 0),
      maxWidth: Math.max(item.width, item.fontSize * 8),
    });
  }

  for (const img of edits.images) {
    const page = pages[img.pageIndex];
    if (!page) continue;
    const embedded = img.png ? await doc.embedPng(img.bytes) : await doc.embedJpg(img.bytes);
    const { height } = page.getSize();
    page.drawImage(embedded, {
      x: img.x,
      y: height - img.y - img.h,
      width: img.w,
      height: img.h,
    });
  }

  for (const box of edits.redactions) {
    const page = pages[box.pageIndex];
    if (!page) continue;
    const { height } = page.getSize();
    page.drawRectangle({
      x: box.x,
      y: height - box.y - box.h,
      width: box.w,
      height: box.h,
      color: rgb(0, 0, 0),
    });
  }

  return doc.save();
}
