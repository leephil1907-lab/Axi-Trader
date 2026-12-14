"use client";

import { useEffect, useState } from "react";

/**
 * Session state for marketing pages.
 *
 * The site is statically rendered, so no page can know at build time whether the
 * visitor is signed in. That means every "Open account" / "Client login" CTA in
 * page content has to resolve on the client — otherwise a signed-in customer is
 * still being sold a sign-up.
 *
 * The `axi_authed` hint cookie short-circuits the anonymous case: with no hint
 * there is no session, so `ready` flips immediately and nothing flashes. When
 * the hint is present the real answer comes from /api/auth/me/, which remains
 * the only authority — the hint carries no identity and grants nothing.
 */

export type Viewer = {
  id?: string;
  firstName?: string | null;
  name?: string;
  email?: string;
  role?: string;
} | null;

export function useViewer(): { viewer: Viewer; ready: boolean } {
  const [viewer, setViewer] = useState<Viewer>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const hinted =
      typeof document !== "undefined" &&
      document.cookie.split("; ").some((entry) => entry.startsWith("axi_authed=1"));

    if (!hinted) {
      setReady(true);
      return;
    }

    fetch("/api/auth/me/", { cache: "no-store", credentials: "same-origin" })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled) setViewer(payload?.user ?? null);
      })
      .catch(() => {
        if (!cancelled) setViewer(null);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { viewer, ready };
}
