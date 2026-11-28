import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[var(--line)] bg-white/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © {new Date().getFullYear()} Quantum PDF. Files process in your browser — nothing is
          uploaded to our servers.
        </p>
        <div className="flex gap-4">
          <Link href="/#tools" className="hover:text-[var(--ink)]">
            Tools
          </Link>
          <Link href="/tools/edit-pdf" className="hover:text-[var(--ink)]">
            Editor
          </Link>
        </div>
      </div>
    </footer>
  );
}
