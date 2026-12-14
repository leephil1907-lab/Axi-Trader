"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";

/**
 * The reference site's numbered hero carousel (01–05).
 *
 * Behaviour notes that differ from a typical marketing slider:
 *  - it advances only while on screen and only when the reader has not asked for
 *    reduced motion, and the pause control is always visible;
 *  - slides are stacked and cross-faded with opacity, so every slide is in the
 *    DOM for crawlers and for a reader with JavaScript disabled the first one
 *    still renders;
 *  - each control is a real button with an accessible name that states the slide.
 */

export type HeroSlide = {
  eyebrow: string;
  title: string[];
  /** Words in the title to tint red, matched exactly. */
  accent: string;
  body: string;
  note?: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  poster: string;
};

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(true);
  const root = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    if (mq.matches) setPlaying(false);
    const onChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
      if (event.matches) setPlaying(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => setInView(entries.some((entry) => entry.isIntersecting)), { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const advance = useCallback(() => setIndex((value) => (value + 1) % slides.length), [slides.length]);

  useEffect(() => {
    if (!playing || reduced || !inView) return;
    const timer = setInterval(advance, 9000);
    return () => clearInterval(timer);
  }, [advance, playing, reduced, inView]);

  const active = slides[index];

  return (
    <section ref={root} aria-roledescription="carousel" aria-label="Axi highlights" className="relative bg-[#090a0d] text-white">
      {/* Every poster is mounted; only the active one is opaque. */}
      <div aria-hidden className="absolute inset-0">
        {slides.map((slide, slideIndex) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={slide.poster}
            src={slide.poster}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[900ms] ${slideIndex === index ? "opacity-100" : "opacity-0"}`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-[#090a0d] via-[#090a0d]/88 to-[#090a0d]/25" />
      </div>

      <div className="relative mx-auto flex min-h-[560px] max-w-[1320px] flex-col justify-between px-4 py-10 sm:px-6 lg:min-h-[640px] lg:px-8 lg:py-14">
        <div className="flex items-start justify-between gap-6">
          <p className="text-[10px] font-extrabold uppercase tracking-[.26em] text-white/40">
            <span className="mr-2 text-[#e4002e]">///</span>
            <span key={`eyebrow-${index}`} className="animate-[fadeIn_.5s_ease]">{active.eyebrow}</span>
          </p>
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            aria-label={playing ? "Pause the highlights carousel" : "Play the highlights carousel"}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/25 text-white/70 transition hover:border-white/60 hover:text-white"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="py-10">
          <h1 key={`title-${index}`} className="max-w-[880px] text-[38px] font-normal leading-[1.03] tracking-[-.04em] sm:text-[54px] lg:text-[66px]">
            {active.title.map((line) => (
              <span key={line} className="block">
                {line === active.accent ? <span className="text-[#e4002e]">{line}</span> : line}
              </span>
            ))}
          </h1>
          <p key={`body-${index}`} className="mt-5 max-w-[560px] text-[14px] leading-7 text-white/65 sm:text-[15px]">{active.body}</p>
          {active.note && <p className="mt-2 text-[10.5px] text-white/35">{active.note}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={active.primary.href} className="inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#b20024]">
              {active.primary.label} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href={active.secondary.href} className="inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-6 py-3.5 text-[14px] font-medium text-white transition hover:border-white/70">
              {active.secondary.label}
            </Link>
          </div>
        </div>

        {/* Numbered pager, exactly the 01 02 03 04 05 pattern from the reference. */}
        <div className="flex items-center gap-4" role="tablist" aria-label="Choose a highlight">
          {slides.map((slide, slideIndex) => {
            const current = slideIndex === index;
            return (
              <button
                key={slide.eyebrow}
                type="button"
                role="tab"
                aria-selected={current}
                aria-label={`${String(slideIndex + 1).padStart(2, "0")}: ${slide.eyebrow}`}
                onClick={() => setIndex(slideIndex)}
                className="group flex items-center gap-2"
              >
                <span className={`text-[11px] font-bold tabular-nums transition ${current ? "text-white" : "text-white/35 group-hover:text-white/70"}`}>
                  {String(slideIndex + 1).padStart(2, "0")}
                </span>
                <span className={`h-[3px] w-9 overflow-hidden rounded-full transition ${current ? "bg-white/20" : "bg-white/10 group-hover:bg-white/20"}`}>
                  <span
                    className={`block h-full rounded-full bg-[#e4002e] transition-all duration-[9000ms] ease-linear ${current ? "w-full" : "w-0"}`}
                    style={{ transitionDuration: current && playing && !reduced ? "9000ms" : "300ms" }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
