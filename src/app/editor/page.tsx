import { PdfEditor } from "@/components/editor/PdfEditor";

export const metadata = {
  title: "Edit PDF — Quantum PDF",
  description: "Select text, replace images, redact, and export polished PDFs in your browser.",
};

export default function EditorPage() {
  return <PdfEditor />;
}
