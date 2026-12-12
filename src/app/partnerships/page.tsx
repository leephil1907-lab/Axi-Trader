import Link from "next/link";
import { ArrowRight, Building2, Handshake, Megaphone, Users } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = { title: "Partnerships", description: "Introducing broker, affiliate and fund manager programmes." };

/**
 * Partnership programmes.
 *
 * Programme terms are commercial and must be confirmed by the operating entity:
 * commission rates are deliberately absent rather than invented. Each card ends in
 * a real enquiry route.
 */

const PROGRAMMES = [
  {
    icon: Handshake,
    title: "Introducing Brokers",
    body: "Refer clients to the platform and earn commission on their trading activity. Suitable if you already support traders and want the relationship to be recognised.",
    needs: ["Client base or network", "Identity verification", "A signed agreement"],
  },
  {
    icon: Megaphone,
    title: "Affiliate Programme",
    body: "For publishers, educators and comparison sites. Traffic is tracked and referred accounts are attributed to your channel.",
    needs: ["A public channel", "Compliant marketing materials", "A signed agreement"],
  },
  {
    icon: Building2,
    title: "MT4 PAMM Manager",
    body: "Manage pooled capital on MetaTrader 4 with performance fees, subject to the platform's PAMM rules and the manager's own licensing position.",
    needs: ["Verified manager identity", "Track record disclosure", "A signed agreement"],
  },
  {
    icon: Users,
    title: "Institutional and corporate",
    body: "Multiple accounts, segregation of client money and operational reporting for firms placing volume through the platform.",
    needs: ["Entity documentation", "Authorised signatories", "A signed agreement"],
  },
];

export default function PartnershipsPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Partnerships</Kicker>
          <h1 className="mt-4 max-w-[820px] text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Build a business on the platform.</h1>
          <p className="mt-4 max-w-[700px] text-[14px] leading-7 text-[#54585a]">
            Four routes for partners. Commercial terms are agreed in writing with the operating entity — no rate is published here because none has been confirmed.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          {PROGRAMMES.map(({ icon: Icon, title, body, needs }) => (
            <article key={title} className="flex flex-col rounded-[5px] border border-[#e5e3df] p-6">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#e4002e]/10 text-[#e4002e]"><Icon className="h-5 w-5" /></span>
              <h2 className="mt-4 text-[18px] font-extrabold tracking-[-.01em]">{title}</h2>
              <p className="mt-2 text-[12.5px] leading-6 text-[#54585a]">{body}</p>
              <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[.14em] text-[#8a8d8e]">What you will be asked for</p>
              <ul className="mt-2 space-y-1.5">
                {needs.map((need) => <li key={need} className="text-[12px] text-[#54585a]">· {need}</li>)}
              </ul>
              <Link href="/contact/" className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Start an enquiry <ArrowRight className="h-3 w-3" /></Link>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-6">
          <h2 className="text-[16px] font-extrabold">How enquiries are handled</h2>
          <p className="mt-2 max-w-[760px] text-[12.5px] leading-6 text-[#54585a]">
            An enquiry is reviewed by the partnerships team against the requirements above. Approval is a real decision
            made by a person, recorded against your entity, and followed by a written agreement. Nothing is auto-approved.
          </p>
          <Link href="/contact/" className="mt-4 inline-flex text-[11px] font-extrabold uppercase tracking-[.12em] text-[#e4002e]">Contact the team</Link>
        </div>
      </section>
    </PublicPage>
  );
}
