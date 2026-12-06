import Link from "next/link";
import { PagoblinMark } from "@/components/ui/Logo";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-ink px-6 text-center text-cream">
      <PagoblinMark size={84} />
      <h1 className="mt-4 font-display text-h2 font-semibold">Nothing here</h1>
      <p className="mt-2 max-w-[320px] text-body text-muted">
        This page does not exist. Check the address, or head back to the tools.
      </p>
      <Link
        href="/app"
        className="mt-6 inline-flex min-h-[52px] items-center rounded-pill bg-orange px-7 font-bold text-ink"
      >
        Open the toolkit
      </Link>
    </main>
  );
}
