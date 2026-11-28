import Link from "next/link";
import { CATEGORIES, TOOLS } from "@/lib/tools";
import { ToolCard } from "@/components/ToolCard";
import { ArrowRight, ShieldCheck, Sparkles, Zap } from "lucide-react";

export default function HomePage() {
  return (
    <main>
      <section className="qp-grid relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pb-24 lg:pt-20">
          <div className="qp-rise">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--brand-deep)]">
              <Sparkles className="h-3.5 w-3.5" /> Browser-native PDF suite
            </p>
            <h1 className="font-[family-name:var(--font-syne)] text-5xl font-extrabold leading-[0.95] tracking-tight text-[var(--bg-deep)] sm:text-6xl lg:text-7xl">
              Quantum
              <span className="block text-[var(--brand)]">PDF</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[var(--muted)]">
              Every tool you need to work with PDFs in one place — merge, split, compress, convert,
              and edit anything on the page with a professional visual editor.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/editor"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:brightness-95"
              >
                Edit a PDF <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#tools"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white px-6 py-3 text-sm font-semibold text-[var(--bg-deep)] hover:border-[var(--brand)]"
              >
                Browse all tools
              </a>
            </div>
          </div>

          <div className="qp-rise qp-rise-delay-1 relative">
            <div className="qp-card relative overflow-hidden rounded-[28px] p-5">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[var(--brand)]/20 blur-2xl" />
              <div className="absolute -bottom-8 -left-8 h-36 w-36 rounded-full bg-[var(--accent)]/20 blur-2xl" />
              <div className="relative space-y-3">
                <div className="rounded-2xl bg-[var(--bg-deep)] p-4 text-white">
                  <p className="text-xs uppercase tracking-wider text-white/60">Live editor</p>
                  <p className="mt-2 font-[family-name:var(--font-syne)] text-2xl font-bold">
                    Select. Rewrite. Replace.
                  </p>
                  <p className="mt-2 text-sm text-white/70">
                    Lift images out of a PDF, drop replacements back in, and export without leaving
                    your device.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { icon: Zap, label: "Instant tools" },
                    { icon: ShieldCheck, label: "Private by design" },
                    { icon: Sparkles, label: "Pro polish" },
                  ].map(({ icon: Icon, label }) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-[var(--line)] bg-white/80 p-3 text-center"
                    >
                      <Icon className="mx-auto h-5 w-5 text-[var(--brand)]" />
                      <p className="mt-2 text-xs font-medium text-[var(--ink)]">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="tools" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="qp-rise qp-rise-delay-2 mb-10 max-w-2xl">
          <h2 className="font-[family-name:var(--font-syne)] text-3xl font-bold text-[var(--bg-deep)]">
            Every tool you need for PDFs
          </h2>
          <p className="mt-2 text-[var(--muted)]">
            A complete toolkit inspired by the workflows people love — rebuilt as Quantum PDF with a
            deep visual editor at the center.
          </p>
        </div>

        <div className="space-y-12">
          {CATEGORIES.map((cat) => {
            const tools = TOOLS.filter((t) => t.category === cat.id);
            if (!tools.length) return null;
            return (
              <div key={cat.id} className="qp-rise qp-rise-delay-3">
                <h3 className="mb-4 font-[family-name:var(--font-syne)] text-lg font-semibold text-[var(--bg-deep)]">
                  {cat.label}
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.map((tool) => (
                    <ToolCard key={tool.slug} tool={tool} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
