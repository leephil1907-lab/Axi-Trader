import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccountUser } from "@/lib/session-user";
import { sendKycSubmittedEmail } from "@/lib/email";
import { alertOperators } from "@/lib/alerts";
import { rateLimit } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const DOC_TYPES = new Set([
  "passport",
  "national_id",
  "drivers_license",
  "proof_of_address",
  "selfie",
  "other",
]);
// Compliance retention: documents are marked for deletion after this window.
const RETENTION_DAYS = 365 * 5;

export async function GET(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const documents = await prisma.kycDocument.findMany({
    where: { userId: account.id },
    orderBy: { submittedAt: "desc" },
    select: {
      id: true, type: true, status: true, fileName: true, mimeType: true,
      fileSize: true, submittedAt: true, reviewedAt: true, rejectionReason: true,
    },
  });
  return NextResponse.json({ kycStatus: account.kycStatus, documents });
}

/**
 * Accepts a multipart upload of the actual identity document and stores the
 * bytes in PostgreSQL. The document is only readable by its owner (or an admin)
 * through /api/user/kyc/[id]/, so no file is exposed on a public URL.
 *
 * Submitting a document sets the account to "pending" — it never approves it.
 * Only an admin decision (POST /api/admin/kyc) can verify an identity.
 */
export async function POST(req: NextRequest) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = await rateLimit("kyc-upload", account.id, 10, 60 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many document uploads. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt.getTime() - Date.now()) / 1000))) } },
    );
  }

  if (account.kycStatus === "verified") {
    return NextResponse.json({ error: "Your identity is already verified", code: "ALREADY_VERIFIED" }, { status: 409 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Send the document as multipart/form-data" }, { status: 400 });
  }

  const type = String(form.get("type") || "").trim().toLowerCase();
  const file = form.get("file");

  if (!DOC_TYPES.has(type)) {
    return NextResponse.json({ error: "Select a valid document type" }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Attach a document file" }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "The uploaded file is empty" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Documents must be 5 MB or smaller" }, { status: 413 });
  }
  const mimeType = file.type || "application/octet-stream";
  if (!ALLOWED.has(mimeType)) {
    return NextResponse.json({ error: "Upload a JPG, PNG, WEBP or PDF document" }, { status: 415 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 4).toString("hex") === "25504446" && mimeType !== "application/pdf") {
    return NextResponse.json({ error: "File contents do not match the declared type" }, { status: 415 });
  }

  const retentionEndsAt = new Date(Date.now() + RETENTION_DAYS * 24 * 60 * 60_000);

  const document = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const created = await tx.kycDocument.create({
      data: {
        userId: account.id,
        type,
        status: "pending",
        fileName: file.name.slice(0, 200),
        mimeType,
        fileSize: bytes.byteLength,
        fileData: bytes,
        retentionEndsAt,
      },
      select: { id: true, type: true, status: true, fileName: true, mimeType: true, fileSize: true, submittedAt: true },
    });
    // Any prior approved document is superseded by this new submission.
    await tx.user.update({ where: { id: account.id }, data: { kycStatus: "pending" } });
    return created;
  });

  await writeAuditLog({
    actorUserId: account.id,
    action: "kyc.document.submitted",
    resource: "kyc_document",
    resourceId: document.id,
    ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip"),
    userAgent: req.headers.get("user-agent"),
    requestId: req.headers.get("x-request-id"),
    metadata: { type, fileName: document.fileName, fileSize: document.fileSize, mimeType },
  });

  void sendKycSubmittedEmail({ email: account.email, firstName: account.firstName });
  void alertOperators("KYC documents submitted", [
    ["Client", account.email],
    ["Review", "Verification queue in the admin dashboard"],
  ]);

  return NextResponse.json({ document, kycStatus: "pending" }, { status: 201 });
}
