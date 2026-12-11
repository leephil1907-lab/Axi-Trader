import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = { title: "About Axi Trader", description: "What this trading platform is, how it is built, and what it deliberately does not do." };

export default function AboutPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>About</Kicker>
          <h1 className="mt-4 max-w-[780px] text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[48px]">A trading platform honest about its own state.</h1>
          <p className="mt-4 max-w-[700px] text-[14px] leading-7 text-[#54585a]">
            This deployment pairs a client portal with a market data gateway, a reviewed funding workflow and an execution integration point. Where a component is not connected, the interface says so instead of showing a placeholder that looks live.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-[26px] font-extrabold tracking-[-.03em]">What is real</h2>
            <ul className="mt-5 space-y-3">
              {[
                "Prices come from a connected market data provider and fail closed when it is down.",
                "Balances are stored in PostgreSQL and change only through reviewed, audited transactions.",
                "Identity documents are stored in the database and served only to you or a reviewer.",
                "Sessions are revocable, so signing out actually ends access.",
                "Orders are recorded only from a broker-confirmed fill.",
              ].map((item) => (
                <li key={item} className="flex gap-3 text-[13px] leading-6 text-[#26282a]"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e4002e]" />{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-[26px] font-extrabold tracking-[-.03em]">What we refuse to do</h2>
            <ul className="mt-5 space-y-3">
              {[
                "Show invented trader profiles, win rates or returns.",
                "Pre-approve identity verification or auto-credit deposits.",
                "Display a terminal or platform that cannot execute.",
                "Publish fixed spread or execution-speed claims we cannot verify.",
                "Let a client-side value decide a balance.",
              ].map((item) => (
                <li key={item} className="flex gap-3 text-[13px] leading-6 text-[#54585a]"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c3c5c5]" />{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 rounded-[5px] bg-[#0b0b0c] p-8 text-white sm:p-10">
          <h2 className="text-[24px] font-extrabold tracking-[-.02em]">Operating entity and licensing</h2>
          <p className="mt-3 max-w-[720px] text-[13px] leading-7 text-white/60">
            The software does not assert a regulatory licence on its own. Entity details, authorisations and jurisdiction restrictions are set by the operator of this deployment. See <Link href="/legal/#regulation" className="text-[#e4002e] underline">regulation</Link> before depositing funds.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/register/" className="inline-flex items-center gap-2 rounded-[3px] bg-[#e4002e] px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white">Open account <ArrowRight className="h-3.5 w-3.5" /></Link>
            <Link href="/contact/" className="rounded-[3px] border border-white/25 px-6 py-3.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-white">Contact us</Link>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
