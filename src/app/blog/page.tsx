import Link from "next/link";
import { Kicker, PublicPage } from "@/components/SiteChrome";

export const metadata = { title: "Blog", description: "Market education and company updates from Axi Trader." };

/**
 * Blog index.
 *
 * No article is listed here that does not exist. Publishing empty article cards
 * would be the same failure as a fake testimonial, so the index is honest about
 * the state of the editorial pipeline and points readers at what is available.
 */

export default function BlogPage() {
  return (
    <PublicPage>
      <section className="border-b border-[#e5e3df] bg-white">
        <div className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <Kicker>Blog</Kicker>
          <h1 className="mt-4 text-[36px] font-extrabold leading-[1.05] tracking-[-.04em] sm:text-[46px]">Insight, in plain language.</h1>
          <p className="mt-4 max-w-[700px] text-[14px] leading-7 text-[#54585a]">
            Written market education and company updates. We publish when there is something to say, not to fill a feed.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-[5px] border border-[#e5e3df] bg-[#faf9f7] p-8">
          <p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#8a8d8e]">Editorial</p>
          <h2 className="mt-3 text-[22px] font-extrabold tracking-[-.02em]">No articles have been published yet.</h2>
          <p className="mt-3 max-w-[680px] text-[13px] leading-7 text-[#54585a]">
            This deployment has no published articles, so the index is empty rather than a wall of placeholder cards. The
            education tracks cover the same material in the meantime, and the trading tools show what the platform
            actually knows.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/learn/" className="inline-flex items-center gap-2 rounded-[3px] bg-[#e4002e] px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.12em] text-white hover:bg-[#c00026]">Education tracks</Link>
            <Link href="/trading-tools/" className="inline-flex items-center gap-2 rounded-[3px] border border-[#d3d1cc] bg-white px-5 py-3 text-[10px] font-extrabold uppercase tracking-[.12em]">Trading tools</Link>
          </div>
        </div>

        <div className="mt-8">
          <h2 className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#8a8d8e]">Where to read instead</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { title: "Market mechanics", body: "How a quote is formed, and why bid and ask differ.", href: "/learn/" },
              { title: "Risk and leverage", body: "What leverage does to a position in both directions.", href: "/legal/#risk" },
              { title: "Platform guides", body: "MetaTrader 4, MetaTrader 5 and the web platform.", href: "/platforms/" },
            ].map((card) => (
              <Link key={card.title} href={card.href} className="rounded-[5px] border border-[#e5e3df] p-5 transition hover:border-[#17191a]">
                <p className="text-[14px] font-extrabold">{card.title}</p>
                <p className="mt-1.5 text-[12px] leading-6 text-[#54585a]">{card.body}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
