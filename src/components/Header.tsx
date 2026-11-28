"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Hexagon } from "lucide-react";

export function Header() {
  const pathname = usePathname();
  const solid = pathname !== "/";

  return (
    <header
      className={`sticky top-0 z-40 border-b ${
        solid
          ? "border-[var(--line)] bg-white/90 backdrop-blur-md"
          : "border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-deep)] text-[var(--brand)]">
            <Hexagon className="h-5 w-5" strokeWidth={2.4} />
          </span>
          <span className="font-[family-name:var(--font-syne)] text-lg font-bold tracking-tight text-[var(--bg-deep)]">
            Quantum<span className="text-[var(--brand)]">PDF</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-[var(--muted)] md:flex">
          <a href="/#tools" className="hover:text-[var(--ink)]">
            All tools
          </a>
          <Link href="/tools/edit-pdf" className="hover:text-[var(--ink)]">
            Edit PDF
          </Link>
          <Link href="/tools/merge-pdf" className="hover:text-[var(--ink)]">
            Merge
          </Link>
        </nav>
        <Link
          href="/tools/edit-pdf"
          className="rounded-full bg-[var(--bg-deep)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--brand-deep)]"
        >
          Start editing
        </Link>
      </div>
    </header>
  );
}
