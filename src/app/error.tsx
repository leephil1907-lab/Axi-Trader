"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Global error boundary.
 *
 * Deliberately does not print the error message to the page. A stack trace on a
 * broker site leaks paths, query shapes and sometimes credentials-in-URL; the
 * console keeps the detail for whoever is on call, and the visitor gets a
 * recoverable state. `digest` is the correlation id Next.js logs server-side.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Route error:", error.message, "digest:", error.digest);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[620px] flex-col justify-center px-5 py-16">
      <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#939699]">/// Error</div>
      <h1 className="mt-5 text-[30px] font-medium leading-[1.1] tracking-[-0.02em] text-[#131315] sm:text-[38px]">
        This section could not load
      </h1>
      <p className="mt-4 text-[15px] leading-7 text-[#54595e]">
        The page hit an unexpected problem. Your account, positions and balances are unaffected — nothing was submitted.
      </p>
      {error.digest ? (
        <p className="mt-3 font-mono text-[12px] text-[#939699]">Reference: {error.digest}</p>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-[3px] bg-[#e4002e] px-6 py-3 text-[13px] font-semibold text-white transition-colors hover:bg-[#b20024]"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-[3px] border border-[#d8dbde] px-6 py-3 text-[13px] font-semibold text-[#131315] transition-colors hover:border-[#131315]"
        >
          Back to home
        </Link>
        <a
          href="/contact/"
          className="rounded-[3px] border border-transparent px-6 py-3 text-[13px] font-semibold text-[#54595e] underline underline-offset-4 hover:text-[#131315]"
        >
          Contact support
        </a>
      </div>
    </div>
  );
}
