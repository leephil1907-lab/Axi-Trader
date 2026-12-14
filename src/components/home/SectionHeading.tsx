import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** Kicker + short headline + optional action, the pattern every home section uses. */
export function SectionHeading({
  kicker,
  title,
  action,
  tone = "dark",
}: {
  kicker: string;
  title: React.ReactNode;
  action?: { label: string; href: string };
  tone?: "dark" | "light";
}) {
  return (
    <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
      <div>
        <p className={`text-[10px] font-extrabold uppercase tracking-[.22em] ${tone === "dark" ? "text-[#e4002e]" : "text-[#f5c842]"}`}>
          <span className="mr-2">///</span>{kicker}
        </p>
        <h2 className={`mt-4 max-w-[720px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px] ${tone === "light" ? "text-white" : "text-[#131315]"}`}>
          {title}
        </h2>
      </div>
      {action && (
        <Link
          href={action.href}
          className={`inline-flex shrink-0 items-center gap-2 rounded-[3px] border px-5 py-3 text-[13.5px] font-medium transition ${
            tone === "dark"
              ? "border-[#c4c8cc] text-[#131315] hover:border-[#131315]"
              : "border-white/30 text-white hover:border-white/70"
          }`}
        >
          {action.label} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}
