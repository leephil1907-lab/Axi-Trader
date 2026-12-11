"use client";

/**
 * Client-side session helpers.
 *
 * The JWT lives in an httpOnly cookie set by the server, so it is not readable
 * from JavaScript. This module therefore never stores a token in localStorage;
 * it only calls the server to learn who is signed in and to sign out.
 */

export type ClientAccount = {
  id: string;
  email: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  status: string;
  kycStatus: string;
  currency: string;
  country: string | null;
  accountType: string;
  platform: string;
  balance: number;
  equity: number;
  margin: number;
  freeMargin: number;
  marginLevel: number;
  totalProfit: number;
  totalLoss: number;
};

/** fetch wrapper that always sends the session cookie and never caches. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(path, {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...(init.headers || {}) },
  });
}

export async function getSessionAccount(): Promise<ClientAccount | null> {
  const res = await apiFetch("/api/auth/me/");
  if (!res.ok) return null;
  const data = await res.json();
  return (data.user as ClientAccount) ?? null;
}

/** Clears the local hint and revokes the session server-side. */
export async function signOut(allDevices = false): Promise<void> {
  try {
    await apiFetch(`/api/auth/logout/${allDevices ? "?all=1" : ""}`, { method: "POST" });
  } finally {
    try { localStorage.removeItem("axi_user"); } catch { /* storage unavailable */ }
  }
}

/** @deprecated Token storage was removed; kept as a no-op for older call sites. */
export function getAuthToken(): string | null { return null; }
export function setAuthToken(): void { /* sessions are server-side only */ }
export function removeAuthToken(): void { /* sessions are server-side only */ }
export function clearClientAuth(): void {
  try { localStorage.removeItem("axi_user"); } catch { /* ignore */ }
}
export function getClientUser() {
  if (typeof window === "undefined") return null;
  try { const raw = localStorage.getItem("axi_user"); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function setClientUser(user: unknown): void {
  if (typeof window === "undefined") return;
  try { localStorage.setItem("axi_user", JSON.stringify(user)); } catch { /* ignore */ }
}
