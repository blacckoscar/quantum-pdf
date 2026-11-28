import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <h1 className="font-[family-name:var(--font-syne)] text-3xl font-bold text-[var(--bg-deep)]">
        Page not found
      </h1>
      <p className="mt-2 text-[var(--muted)]">That tool or page does not exist in Quantum PDF.</p>
      <Link
        href="/"
        className="mt-6 rounded-full bg-[var(--bg-deep)] px-5 py-2.5 text-sm font-semibold text-white"
      >
        Back home
      </Link>
    </main>
  );
}
