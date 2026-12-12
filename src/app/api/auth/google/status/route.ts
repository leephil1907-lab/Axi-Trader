import { NextResponse } from "next/server";
import { googleConfigured } from "@/lib/oauth";

/**
 * Reports whether Google sign-in can run on this deployment. The login and
 * signup pages read this so an unconfigured deployment says so on the page
 * instead of offering a button that cannot complete.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const configured = googleConfigured();
  return NextResponse.json(
    { configured, missing: configured ? [] : ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] },
    { headers: { "cache-control": "no-store" } },
  );
}
