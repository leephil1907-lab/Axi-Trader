"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { CATEGORIES, instrumentsIn } from "@/lib/markets-catalogue";

/**
 * Category carousel — the horizontal strip the reference uses to show asset
 * classes (01–05 pagination in the hero, then a scrolling card row).
 *
 * Native horizontal scroll is used rather than a JS carousel: trackpad, touch
 * and keyboard all work without any code, and there is no state to desync.
 * Snap points give it the paged feel; the fade masks hide the clipped edge.
 * Every card is a real link to a page that exists.
 */

const TINTS: Record<string, string> = {
  forex: "from-[#0c2233] to-[#061621]",
  commodities: "from-[#2b2413] to-[#191408]",
  energy: "from-[#1f2413] to-[#11140a]",
  indices: "from-[#101a33] to-[#080d1a]",
  shares: "from-[#241320] to-[#140a11]",
  crypto: "from-[#2a1a0e] to-[#170e07]",
};

export function CategoryRail() {
  const reduced = useReducedMotion();

  return (
    <section className="bg-[#090a0d] py-16 text-white lg:py-20">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-[#f5c842]">
              <span className="mr-2">///</span>Asset classes
            </p>
            <h2 className="mt-4 max-w-[560px] text-[32px] font-normal leading-[1.06] tracking-[-.035em] sm:text-[42px]">
              Six markets. One account.
            </h2>
          </div>
          <Link
            href="/trade/markets/"
            className="inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-5 py-3 text-[13.5px] font-medium transition hover:border-white/70"
          >
            All markets <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-9 overflow-x-auto overscroll-x-contain px-4 pb-4 sm:px-6 lg:px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max snap-x snap-mandatory gap-3">
          {CATEGORIES.map((category, index) => (
            <motion.div
              key={category.id}
              initial={reduced ? false : { opacity: 0, y: 18 }}
              whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.4, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="snap-start"
            >
              <Link
                href={`/trade/markets/${category.slug}/`}
                className={`group relative flex h-[248px] w-[248px] flex-col justify-between overflow-hidden rounded-[6px] border border-white/10 bg-gradient-to-br p-5 transition hover:border-white/30 sm:w-[268px] ${TINTS[category.id] ?? "from-[#16171a] to-[#0b0c0e]"}`}
              >
                <span className="flex items-start justify-between">
                  <span className="font-mono text-[10px] font-bold tabular-nums text-white/35">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-white/30 transition group-hover:text-white" />
                </span>
                <span>
                  <span className="block text-[10px] font-extrabold uppercase tracking-[.16em] text-white/40">{category.short}</span>
                  <span className="mt-1.5 block text-[26px] font-normal leading-none tracking-[-.03em]">{category.label}</span>
                  <span className="mt-2.5 block text-[12px] leading-5 text-white/50">{category.blurb}</span>
                  <span className="mt-3 inline-block text-[10px] font-bold uppercase tracking-[.14em] text-[#f5c842]">
                    {instrumentsIn(category.id).length} {category.unit}
                  </span>
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
