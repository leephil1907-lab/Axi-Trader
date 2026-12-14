"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { useViewer } from "@/lib/use-viewer";

/**
 * The reference site's numbered hero carousel (01–05).
 *
 * Motion comes from framer-motion so the transition matches the reference's
 * crossfade-and-lift rather than a CSS approximation. Behaviour that protects
 * the reader:
 *
 *  - `useReducedMotion()` drops every transform and auto-advance;
 *  - auto-advance pauses off-screen, and whenever the pointer is over the
 *    slide or the reader has paused it;
 *  - swipe/drag advances on touch, with a dead zone so a tap is not a swipe;
 *  - slides are absolutely stacked, so there is never a layout jump, and the
 *    first slide is server-rendered for crawlers and no-JS readers;
 *  - videos are lazy, muted, looped, and fall back to their poster on error.
 */

export type HeroSlide = {
  eyebrow: string;
  title: string[];
  accent?: string;
  body: string;
  note?: string;
  primary: { label: string; href: string };
  secondary: { label: string; href: string };
  /** Shown instead once the visitor is signed in: the prospect CTA is wrong for a customer. */
  signedInPrimary?: { label: string; href: string };
  poster: string;
  /** Optional encode prefix, e.g. `/media/axi/hero/climber` → `-1440.webm`. */
  video?: string;
  align?: "left" | "center";
};

const SWIPE_THRESHOLD = 60;

/** Where a signed-in visitor is sent instead of the sign-up CTA. */
const SIGNED_IN_DEFAULT = { label: "Go to dashboard", href: "/dashboard/" };

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  // Resolved on the client: the page is static, so a signed-in visitor would
  // otherwise be asked to open an account they already have.
  const { viewer, ready } = useViewer();
  const signedIn = ready && Boolean(viewer);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(true);
  const [hovering, setHovering] = useState(false);
  const [videoOk, setVideoOk] = useState<Record<number, boolean>>({});
  const root = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => setInView(entries.some((entry) => entry.isIntersecting)), {
      threshold: 0.2,
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const advance = useCallback((delta = 1) => setIndex((value) => (value + delta + slides.length) % slides.length), [slides.length]);

  useEffect(() => {
    if (!playing || reduced || !inView || hovering) return;
    const timer = window.setInterval(() => advance(1), 9000);
    return () => window.clearInterval(timer);
  }, [advance, playing, reduced, inView, hovering]);

  // Arrow keys on the carousel region move between slides.
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (!node.contains(document.activeElement)) return;
      event.preventDefault();
      advance(event.key === "ArrowRight" ? 1 : -1);
    };
    node.addEventListener("keydown", onKey);
    return () => node.removeEventListener("keydown", onKey);
  }, [advance]);

  const active = slides[index];
  const showVideo = Boolean(active.video) && !reduced && videoOk[index] !== false;

  return (
    <section
      ref={root}
      aria-roledescription="carousel"
      aria-label="Axi highlights"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      className="relative isolate overflow-hidden bg-[#090a0d] text-white"
    >
      {/* Posters: every slide mounted, cross-faded. A slow Ken Burns push adds the
          sense of motion the reference gets from video. */}
      <div aria-hidden className="absolute inset-0">
        {slides.map((slide, slideIndex) => (
          <motion.div
            key={slide.poster}
            className="absolute inset-0"
            initial={false}
            animate={{ opacity: slideIndex === index ? 1 : 0 }}
            transition={{ duration: reduced ? 0 : 0.7, ease: "easeInOut" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <motion.img
              src={slide.poster}
              alt=""
              className="h-full w-full object-cover"
              initial={false}
              animate={slideIndex === index && !reduced ? { scale: [1.02, 1.09] } : { scale: 1.02 }}
              transition={{ duration: 14, ease: "linear" }}
            />
          </motion.div>
        ))}
        {showVideo && (
          <video
            key={active.video}
            className="absolute inset-0 h-full w-full object-cover"
            poster={active.poster}
            autoPlay
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            onError={() => setVideoOk((state) => ({ ...state, [index]: false }))}
          >
            <source src={`${active.video}-1440.webm`} type="video/webm" media="(max-width: 2559.98px)" />
            <source src={`${active.video}-2560.webm`} type="video/webm" />
          </video>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#090a0d] via-[#090a0d]/88 to-[#090a0d]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090a0d]/85 via-transparent to-transparent" />
      </div>

      <div className="relative mx-auto flex min-h-[540px] max-w-[1320px] flex-col justify-between px-4 py-9 sm:px-6 lg:min-h-[640px] lg:px-8 lg:py-14">
        <div className="flex items-start justify-between gap-6">
          <AnimatePresence mode="wait">
            <motion.p
              key={`eyebrow-${index}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: reduced ? 0 : 0.28 }}
              className="text-[10px] font-extrabold uppercase tracking-[.26em] text-white/45"
            >
              <span className="mr-2 text-[#e4002e]">///</span>
              {active.eyebrow}
            </motion.p>
          </AnimatePresence>
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            aria-label={playing ? "Pause the highlights carousel" : "Play the highlights carousel"}
            aria-pressed={!playing}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/25 text-white/70 transition hover:border-white/60 hover:text-white"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div
          className="py-10"
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${slides.length}: ${active.eyebrow}`}
          onTouchStart={(event) => {
            root.current?.setAttribute("data-touch-x", String(event.touches[0].clientX));
          }}
          onTouchEnd={(event) => {
            const start = Number(root.current?.getAttribute("data-touch-x") ?? NaN);
            if (!Number.isFinite(start)) return;
            const delta = event.changedTouches[0].clientX - start;
            if (Math.abs(delta) > SWIPE_THRESHOLD) advance(delta < 0 ? 1 : -1);
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={`content-${index}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: reduced ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.06}
              onDragEnd={(_, info) => {
                if (info.offset.x < -SWIPE_THRESHOLD) advance(1);
                else if (info.offset.x > SWIPE_THRESHOLD) advance(-1);
              }}
            >
              <h1 className="max-w-[900px] text-[36px] font-normal leading-[1.03] tracking-[-.04em] sm:text-[52px] lg:text-[66px]">
                {active.title.map((line) => (
                  <span key={line} className="block">
                    {line === active.accent ? <span className="text-[#e4002e]">{line}</span> : line}
                  </span>
                ))}
              </h1>
              <p className="mt-5 max-w-[560px] text-[14px] leading-7 text-white/65 sm:text-[15px]">{active.body}</p>
              {active.note && <p className="mt-2 text-[10.5px] text-white/35">{active.note}</p>}
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={signedIn ? (active.signedInPrimary ?? SIGNED_IN_DEFAULT).href : active.primary.href}
                  className="group inline-flex items-center gap-2 rounded-[6px] bg-[#e4002e] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#b20024]"
                >
                  {signedIn ? (active.signedInPrimary ?? SIGNED_IN_DEFAULT).label : active.primary.label}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href={active.secondary.href}
                  className="inline-flex items-center gap-2 rounded-[3px] border border-white/30 px-6 py-3.5 text-[14px] font-medium text-white transition hover:border-white/70"
                >
                  {active.secondary.label}
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-between gap-4">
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
                  className="group flex items-center gap-2 py-2"
                >
                  <span className={`text-[11px] font-bold tabular-nums transition ${current ? "text-white" : "text-white/35 group-hover:text-white/70"}`}>
                    {String(slideIndex + 1).padStart(2, "0")}
                  </span>
                  <span className={`relative h-[3px] w-9 overflow-hidden rounded-full ${current ? "bg-white/20" : "bg-white/10 group-hover:bg-white/20"}`}>
                    {current && (
                      <motion.span
                        key={`bar-${index}-${playing}`}
                        className="absolute inset-y-0 left-0 rounded-full bg-[#e4002e]"
                        initial={{ width: playing && !reduced ? "0%" : "100%" }}
                        animate={{ width: "100%" }}
                        transition={{ duration: playing && !reduced ? 9 : 0.25, ease: "linear" }}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="hidden font-mono text-[10px] tabular-nums text-white/30 sm:block">
            {String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
          </p>
        </div>
      </div>
    </section>
  );
}
