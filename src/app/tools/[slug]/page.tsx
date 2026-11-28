import Link from "next/link";
import { notFound } from "next/navigation";
import { getTool, TOOLS } from "@/lib/tools";
import { ToolWorkspace } from "@/components/ToolWorkspace";
import { ArrowLeft } from "lucide-react";

export function generateStaticParams() {
  return TOOLS.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return { title: "Tool not found — Quantum PDF" };
  return {
    title: `${tool.name} — Quantum PDF`,
    description: tool.description,
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        href="/#tools"
        className="mb-6 inline-flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--ink)]"
      >
        <ArrowLeft className="h-4 w-4" /> All tools
      </Link>
      <div className="mb-8">
        <div
          className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl text-white"
          style={{ background: tool.accent }}
        />
        <h1 className="font-[family-name:var(--font-syne)] text-3xl font-bold text-[var(--bg-deep)]">
          {tool.name}
        </h1>
        <p className="mt-2 max-w-2xl text-[var(--muted)]">{tool.description}</p>
      </div>
      <ToolWorkspace tool={tool} />
    </main>
  );
}
