import Link from "next/link";
import type { ToolDef } from "@/lib/tools";
import {
  Combine,
  Scissors,
  Minimize2,
  FileType2,
  Presentation,
  Table2,
  FileText,
  Image as ImageIcon,
  Images,
  PenLine,
  Stamp,
  RotateCw,
  Code2,
  Unlock,
  Lock,
  LayoutGrid,
  Archive,
  Wrench,
  Hash,
  ScanText,
  GitCompare,
  Eraser,
  Crop,
  FormInput,
  Sparkles,
  Languages,
  FilePenLine,
  Signature,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "merge-pdf": Combine,
  "split-pdf": Scissors,
  "compress-pdf": Minimize2,
  "pdf-to-word": FileType2,
  "pdf-to-powerpoint": Presentation,
  "pdf-to-excel": Table2,
  "word-to-pdf": FileText,
  "powerpoint-to-pdf": Presentation,
  "excel-to-pdf": Table2,
  "edit-pdf": FilePenLine,
  "pdf-to-jpg": ImageIcon,
  "jpg-to-pdf": Images,
  "sign-pdf": Signature,
  watermark: Stamp,
  "rotate-pdf": RotateCw,
  "html-to-pdf": Code2,
  "unlock-pdf": Unlock,
  "protect-pdf": Lock,
  "organize-pdf": LayoutGrid,
  "pdf-to-pdfa": Archive,
  "repair-pdf": Wrench,
  "page-numbers": Hash,
  "ocr-pdf": ScanText,
  "compare-pdf": GitCompare,
  "redact-pdf": Eraser,
  "crop-pdf": Crop,
  "pdf-forms": FormInput,
  "ai-summarizer": Sparkles,
  "translate-pdf": Languages,
  "pdf-to-markdown": FileText,
};

export function ToolCard({ tool }: { tool: ToolDef }) {
  const Icon = ICONS[tool.slug] || PenLine;
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group qp-card flex flex-col gap-3 rounded-2xl p-5 transition duration-200 hover:-translate-y-1 hover:border-[color-mix(in_srgb,var(--brand)_35%,white)]"
    >
      <div
        className="qp-tool-icon flex h-12 w-12 items-center justify-center rounded-xl text-white"
        style={{ background: tool.accent }}
      >
        <Icon className="h-6 w-6" strokeWidth={2.1} />
      </div>
      <div>
        <h3 className="font-[family-name:var(--font-syne)] text-base font-semibold text-[var(--bg-deep)]">
          {tool.name}
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{tool.description}</p>
      </div>
    </Link>
  );
}
