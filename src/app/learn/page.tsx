import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, LineChart, ShieldCheck } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = { title: "Education", description: "Learning paths for forex, CFDs and risk management, plus the Axi Academy and free eBooks." };

/**
 * Education hub. Every link leads to a page that exists on this deployment.
 * Lesson material that has not been written is not advertised as available.
 */

const TRACKS = [
  {
    icon: BookOpen,
    level: "Start here",
    title: "The basics of leveraged trading",
    body: "What a CFD is, why leverage magnifies both directions, and how margin and free margin relate to an open position.",
    links: [{ label: "Risk disclosure", href: "/legal/#risk" }, { label: "Trading hours", href: "/trading-tools/holidays/" }],
  },
  {
    icon: LineChart,
    level: "Core",
    title: "Reading a market",
    body: "Bid, ask and spread; why the price you see on a chart is not always a price you can trade at; sessions and liquidity.",
    links: [{ label: "Markets", href: "/markets/" }, { label: "Pricing", href: "/pricing/" }],
  },
  {
    icon: ShieldCheck,
    level: "Risk",
    title: "Managing exposure",
    body: "Position sizing, stop placement and the arithmetic of drawdown. The calculators page shows how size follows from risk.",
    links: [{ label: "Position size calculator", href: "/trading-tools/calculators/#position-size" }],
  },
  {
    icon: GraduationCap,
    level: "Platform",
    title: "Placing an order",
    body: "Market and pending orders, stops and limits, and what the platform records when an order is accepted or rejected.",
    links: [{ label: "MetaTrader 5", href: "/platforms/#mt5" }, { label: "MetaTrader 4", href: "/platforms/#mt4" }],
  },
];

export default function LearnPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Education</Kicker>
          <h1 className="mt-4 max-w-[820px] text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Learn the mechanics before the market teaches you.</h1>
          <p className="mt-4 max-w-[700px] text-[14px] leading-7 text-[#54585a]">
            Four short paths that cover what leveraged trading actually is, how a market is quoted, how to size a position, and how an order is handled. They link to the same tools the platform uses.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          {TRACKS.map(({ icon: Icon, level, title, body, links }) => (
            <article key={title} className="flex flex-col rounded-[5px] border border-[#e5e3df] p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[#e4002e]/10 text-[#e4002e]"><Icon className="h-5 w-5" /></span>
                <span className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#8a8d8e]">{level}</span>
              </div>
              <h2 className="mt-4 text-[18px] font-extrabold tracking-[-.01em]">{title}</h2>
              <p className="mt-2 flex-1 text-[12.5px] leading-6 text-[#54585a]">{body}</p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                {links.map((link) => (
                  <Link key={link.href} href={link.href} className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">
                    {link.label} <ArrowRight className="h-3 w-3" />
                  </Link>
                ))}
              </div>
            </article>
          ))}
        </div>

        <div id="ebooks" className="mt-8 scroll-mt-24 rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-6">
          <h2 className="text-[18px] font-extrabold tracking-[-.01em]">Free eBooks</h2>
          <p className="mt-2 max-w-[720px] text-[12.5px] leading-6 text-[#54585a]">
            No eBook files are hosted on this deployment yet, so this section does not offer downloads it cannot deliver.
            Written guides will be listed here once they exist; in the meantime the paths above cover the same ground and
            the support team can point you to material on a specific topic.
          </p>
          <Link href="/contact/" className="mt-4 inline-flex text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Ask support for material</Link>
        </div>

        <div id="academy" className="mt-5 scroll-mt-24 rounded-[5px] border border-[#e5e3df] p-6">
          <h2 className="text-[16px] font-extrabold">Axi Academy</h2>
          <p className="mt-2 max-w-[720px] text-[12.5px] leading-6 text-[#54585a]">
            The Academy is our structured learning programme. Course enrolment is handled by the support team while the
            in-platform classroom is being built — nothing is advertised as enrolable until it can be completed end to end.
          </p>
          <Link href="/contact/" className="mt-4 inline-flex text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Contact the education team</Link>
        </div>
      </section>
    </PublicPage>
  );
}
