import Link from "next/link";
import { ArrowRight, Handshake, Users } from "lucide-react";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = {
  title: "Sponsorship",
  description: "Sports and community partnerships. What a sponsorship is, and what it is not, for a trading broker.",
};

export default function SponsorshipPage() {
  return (
    <PublicPage active="Partnerships">
      <section className="border-b border-[#eef0f1] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
          <Kicker>Company</Kicker>
          <h1 className="mt-4 max-w-[860px] text-[36px] font-normal leading-[1.05] tracking-[-.04em] sm:text-[48px]">
            Sponsorship is not a track record.
          </h1>
          <p className="mt-4 max-w-[680px] text-[14px] leading-7 text-[#54595e]">
            A sponsorship buys brand visibility for the broker. It says nothing about the returns available to you,
            the quality of execution, or the risk of the products. This page sets out the partnerships this
            deployment is prepared to describe, and separates that from anything that could be read as an endorsement
            of trading outcomes.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-[5px] border border-[#eef0f1] p-7">
            <Handshake className="h-5 w-5 text-[#e4002e]" />
            <h2 className="mt-4 text-[22px] font-normal tracking-[-.02em]">What a sponsorship is</h2>
            <p className="mt-3 text-[13px] leading-6 text-[#54595e]">
              A commercial agreement between the broker and a sports or community organisation. Branding appears on
              kits, broadcasts and events; the partner is paid a fee. Neither side is buying or selling investment
              advice.
            </p>
            <ul className="mt-4 grid gap-2 text-[12.5px] leading-6 text-[#242528]">
              <li>· Marketing and brand exposure only.</li>
              <li>· No influence over the partner&rsquo;s editorial or sporting decisions.</li>
              <li>· No representation that a partner endorses the products.</li>
            </ul>
          </article>

          <article className="rounded-[5px] border border-[#eef0f1] p-7">
            <Users className="h-5 w-5 text-[#e4002e]" />
            <h2 className="mt-4 text-[22px] font-normal tracking-[-.02em]">Community and education</h2>
            <p className="mt-3 text-[13px] leading-6 text-[#54595e]">
              The education material on this site is produced in-house and reviewed against the same standard as any
              other product claim: it explains mechanics and risk, and it does not promise returns.
            </p>
            <Link href="/learn/" className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#e4002e]">
              Read the education tracks <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </article>
        </div>

        <div className="mt-10 rounded-[5px] bg-[#f9f9f9] p-7">
          <p className="text-[11px] leading-6 text-[#54595e]">
            Named partnership announcements are published only when the agreement is in force and the partner has
            approved the wording. This deployment does not display partner logos or quotes it cannot substantiate, so
            no club, tour or athlete is named on this page unless a live agreement exists.
          </p>
          <Link href="/about/" className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#e4002e]">
            About the company <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </PublicPage>
  );
}
