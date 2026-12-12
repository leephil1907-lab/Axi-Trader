"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Reference-style hero video.
 *
 * The reference site swaps a different encode per breakpoint and falls back to a
 * poster still. We do the same, with three deliberate differences that protect
 * the visitor rather than the brand:
 *
 *  - `prefers-reduced-motion` is honoured: the poster is shown, no video loads.
 *  - Nothing is fetched until the element is near the viewport.
 *  - If the video fails, the poster stays. There is no empty frame.
 */
export default function HeroVideo({
  base,
  poster,
  className = "",
  overlayClassName = "",
  children,
}: {
  /** Path prefix, e.g. `/media/axi/hero/climber`. Files are `<base>-1440.webm` / `-2560.webm`. */
  base: string;
  poster: string;
  className?: string;
  overlayClassName?: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node || reduced) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced]);

  return (
    <div ref={ref} className={`relative overflow-hidden bg-[#090a0d] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
      {visible && !reduced && (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          onError={(event) => {
            // Keep the poster; never leave a black hole where the hero should be.
            event.currentTarget.style.display = "none";
          }}
        >
          <source src={`${base}-1440.webm`} type="video/webm" media="(max-width: 2559.98px)" />
          <source src={`${base}-2560.webm`} type="video/webm" />
        </video>
      )}
      <div className={`absolute inset-0 ${overlayClassName}`} />
      <div className="relative">{children}</div>
    </div>
  );
}
