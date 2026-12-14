import Link from "next/link";
import { PublicPage } from "@/components/SiteChrome";

/**
 * 404. Sends people to the places they were most likely trying to reach rather
 * than a dead end, which matters on a site where every route is a marketing
 * landing page and a mistyped URL is common.
 */
export default function NotFound() {
  return (
    <PublicPage>
      <div className="mx-auto max-w-[760px] px-5 py-20 sm:px-8">
        <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e4002e]">/// 404</div>
        <h1 className="mt-5 text-[34px] font-medium leading-[1.08] tracking-[-0.02em] text-[#131315] sm:text-[46px]">
          That page does not exist
        </h1>
        <p className="mt-4 max-w-[520px] text-[15px] leading-7 text-[#54595e]">
          The link may be out of date, or the page may have moved. Everything below is reachable right now.
        </p>
        <div className="mt-9 grid gap-3 sm:grid-cols-2">
          {[
            { label: "Trade", href: "/trade/", note: "Spreads, instruments, conditions" },
            { label: "Markets", href: "/markets/", note: "Live prices across six asset classes" },
            { label: "Platforms", href: "/platforms/", note: "MT4, MT5, Axi app, web trading" },
            { label: "Open an account", href: "/register/", note: "Takes a few minutes" },
            { label: "Funding", href: "/funding/", note: "Deposits and withdrawals" },
            { label: "Help centre", href: "/help/", note: "Answers and contact routes" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-[6px] border border-[#e6e8ea] bg-white p-5 transition-colors hover:border-[#131315]"
            >
              <div className="text-[15px] font-semibold text-[#131315] group-hover:text-[#e4002e]">{item.label}</div>
              <div className="mt-1 text-[12.5px] leading-5 text-[#939699]">{item.note}</div>
            </Link>
          ))}
        </div>
      </div>
    </PublicPage>
  );
}
