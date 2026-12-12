import Link from "next/link";
import { ArrowRight, Calculator, CalendarClock, CalendarDays, PieChart, Repeat } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = { title: "Trading tools", description: "Session times, trading holidays and calculators for Axi Trader instruments." };

const TOOLS = [
  { icon: CalendarClock, title: "Trading hours", body: "Weekly sessions for every asset class, quoted in the exchange's own timezone so daylight saving is handled for you.", href: "/trading-tools/holidays/#sessions", cta: "Session matrix" },
  { icon: CalendarDays, title: "Trading holidays", body: "The holiday dates this deployment knows about, and an explicit warning about dates that have not been entered yet.", href: "/trading-tools/holidays/", cta: "Holiday calendar" },
  { icon: Calculator, title: "Position size calculator", body: "Work out the volume for a given risk amount once a broker feed supplies the instrument's tick value.", href: "/trading-tools/calculators/", cta: "Open calculators" },
  { icon: PieChart, title: "Margin calculator", body: "Required margin from notional exposure and leverage. Estimates only — your platform's margin is authoritative.", href: "/trading-tools/calculators/#margin", cta: "Margin calculator" },
  { icon: Repeat, title: "Futures rollovers", body: "Rollover handling is defined per contract by the venue. This deployment publishes no rollover schedule because none is configured.", href: "/trading-tools/holidays/#rollovers", cta: "How rollovers work" },
];

export default function TradingToolsPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Tools</Kicker>
          <h1 className="mt-4 text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Tools that tell you the truth.</h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54585a]">
            Every tool here reports what the platform actually knows. Where a schedule, holiday or tick value has not been configured, it says so instead of guessing.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map(({ icon: Icon, title, body, href, cta }) => (
            <Link key={title} href={href} className="group flex flex-col rounded-[5px] border border-[#e5e3df] p-6 transition hover:border-[#17191a]">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#e4002e]/10 text-[#e4002e]"><Icon className="h-5 w-5" /></span>
              <h2 className="mt-4 text-[17px] font-extrabold">{title}</h2>
              <p className="mt-2 flex-1 text-[12px] leading-6 text-[#54585a]">{body}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">{cta} <ArrowRight className="h-3 w-3" /></span>
            </Link>
          ))}
        </div>
      </section>
    </PublicPage>
  );
}
