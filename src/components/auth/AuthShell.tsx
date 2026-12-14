"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AxiLogo } from "@/components/AxiLogo";

/**
 * The frame shared by every authentication screen.
 *
 * This is modelled on auth.app.axitp.com: a centred white card on a light field,
 * the red wordmark above it, one primary action, and a plain text link to the
 * opposite screen. Nothing is split into a brand panel — the reference keeps the
 * whole page quiet so the single form is the only thing competing for attention.
 *
 * Layout facts taken from the reference:
 *  - card max width 440px, 1px hairline border, 6px radius, generous padding;
 *  - logo sits above the card, not inside it;
 *  - the heading is the only large type; supporting copy is muted and small;
 *  - the footer line is muted and outside the card.
 *
 * The `variant` switch is for the two states the reference draws differently: a
 * default form card, and a narrower confirmation card used after an email is
 * sent (where a shorter measure reads better than a form-shaped column).
 */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  aside,
  width = "default",
}: {
  /** Small uppercase label above the title, e.g. "Sign in". */
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Text and links under the card. */
  footer?: ReactNode;
  /** Optional secondary card content shown below the form, e.g. the MFA help. */
  aside?: ReactNode;
  width?: "default" | "wide";
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f9f9f9]">
      {/* The reference puts a minimal bar at the top of the auth screens: the
          wordmark on the left and the opposite action on the right. */}
      <header className="flex items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" aria-label="Axi home" className="inline-flex">
          <AxiLogo className="h-[26px] w-auto" />
        </Link>
        <Link
          href="/"
          className="rounded-[4px] px-3 py-2 text-[12.5px] font-medium text-[#54595e] transition-colors hover:bg-white hover:text-[#131315]"
        >
          Back to site
        </Link>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-4 sm:items-center sm:pt-0">
        <div className={`w-full ${width === "wide" ? "max-w-[520px]" : "max-w-[440px]"}`}>
          <div className="rounded-[6px] border border-[#e6e8ea] bg-white px-6 py-8 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:px-9 sm:py-10">
            {eyebrow ? (
              <p className="text-[10.5px] font-extrabold uppercase tracking-[.18em] text-[#939699]">{eyebrow}</p>
            ) : null}
            <h1 className="mt-2.5 text-[26px] font-medium leading-[1.15] tracking-[-.025em] text-[#131315] sm:text-[28px]">
              {title}
            </h1>
            {subtitle ? <div className="mt-2.5 text-[13.5px] leading-6 text-[#54595e]">{subtitle}</div> : null}
            <div className="mt-7">{children}</div>
          </div>

          {aside}

          {footer ? <div className="mt-6 text-center text-[12.5px] leading-6 text-[#54595e]">{footer}</div> : null}
        </div>
      </main>

      <footer className="px-5 pb-8 text-center sm:px-8">
        <p className="mx-auto max-w-[460px] text-[10.5px] leading-5 text-[#939699]">
          CFDs are complex instruments and come with a high risk of losing money rapidly due to leverage.
        </p>
      </footer>
    </div>
  );
}

/** The divider the reference uses between the social button and the form. */
export function AuthDivider({ label = "or" }: { label?: string }) {
  return (
    <div className="my-6 flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-[#eceef1]" />
      <span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#939699]">{label}</span>
      <span className="h-px flex-1 bg-[#eceef1]" />
    </div>
  );
}

/**
 * Secondary button used for "Continue with Google" and the passkey action.
 * Matches the reference: white, hairline border, centred label at 13px.
 */
export function AuthSecondaryButton({
  children,
  onClick,
  type = "button",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="flex h-[48px] w-full items-center justify-center gap-2.5 rounded-[4px] border border-[#d8dbde] bg-white text-[13px] font-medium text-[#131315] transition-colors hover:border-[#b9bec3] hover:bg-[#fcfcfd] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** Primary action, the one red control on the screen. */
export function AuthPrimaryButton({
  children,
  type = "submit",
  disabled,
  onClick,
}: {
  children: ReactNode;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="flex h-[48px] w-full items-center justify-center gap-2 rounded-[4px] bg-[#e4002e] text-[13.5px] font-semibold text-white transition-colors hover:bg-[#b20024] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
    </button>
  );
}

/** Field label: reference uses 12px, medium weight, muted — not an uppercase kicker. */
export function AuthLabel({ htmlFor, children, action }: { htmlFor: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-[12px] font-medium text-[#54595e]">
        {children}
      </label>
      {action}
    </div>
  );
}

export const authInputClass =
  "h-[48px] w-full rounded-[4px] border border-[#d8dbde] bg-white px-3.5 text-[14px] text-[#131315] outline-none transition placeholder:text-[#a8adb2] focus:border-[#131315] focus:ring-1 focus:ring-[#131315]";

/** Error and notice banners, sized for the card rather than the full page. */
export function AuthAlert({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const styles =
    tone === "error"
      ? "border-[#f0cdd0] bg-[#fff6f6] text-[#9f1722]"
      : tone === "success"
        ? "border-[#cde7d4] bg-[#f2f9f4] text-[#146b3a]"
        : "border-[#d6e0f2] bg-[#f6f8fd] text-[#2a4f9b]";
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-[4px] border px-3.5 py-3 text-[12.5px] leading-5 ${styles}`}
    >
      {children}
    </div>
  );
}
