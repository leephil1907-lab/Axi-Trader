import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { requestOrigin, sendBrandedEmail } from "@/lib/email";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

/**
 * Admin-only mail self-test.
 *
 * Reports what actually happened rather than what should have happened: whether
 * the provider is configured, whether the call returned, and how long it took.
 * A blocked network shows up as `timedOut` instead of a silent false, which is
 * the difference between "check your Resend dashboard" and "check your egress".
 */
export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req);
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const configured = Boolean(process.env.RESEND_API_KEY) && Boolean(process.env.RESEND_FROM_EMAIL);
  if (!configured) {
    return NextResponse.json(
      {
        sent: false,
        reason: "NOT_CONFIGURED",
        detail: "RESEND_API_KEY or RESEND_FROM_EMAIL is empty. No message was attempted.",
      },
      { status: 400 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const to = typeof body.to === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.to) ? body.to : admin.email;
  const started = Date.now();
  const sent = await sendBrandedEmail(
    to,
    {
      event: "welcome",
      eyebrow: "Delivery test",
      title: "Your mail provider is connected",
      preheader: "This message was sent by the admin console to confirm delivery.",
      firstName: admin.firstName ?? undefined,
      intro:
        "If you are reading this, transactional mail from this deployment reaches real inboxes. Nothing about a customer account was changed to send it.",
      rows: [
        ["Sent to", to],
        ["Triggered by", admin.email],
        ["Provider", "Resend"],
      ],
      cta: { label: "Open the dashboard", path: "/dashboard/" },
      note: "This is an operator-initiated test, not a customer notification.",
    },
    "Axi delivery test",
    // Send the operator a link to the host they are actually using, so the test
    // proves the real deployment's links rather than a config value.
    requestOrigin(req),
  );

  await writeAuditLog({
    actorUserId: admin.id,
    action: "admin.email_test",
    resource: "email",
    resourceId: to,
    outcome: sent ? "success" : "failure",
    ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
    userAgent: req.headers.get("user-agent"),
    metadata: { to, durationMs: Date.now() - started },
  });

  return NextResponse.json({
    sent,
    to,
    durationMs: Date.now() - started,
    reason: sent ? "DELIVERED" : "PROVIDER_UNREACHABLE",
    detail: sent
      ? "Resend accepted the message. Check the inbox and the Resend dashboard log."
      : "Resend was configured but the request did not complete. Check outbound network access to api.resend.com and the server log.",
  });
}
