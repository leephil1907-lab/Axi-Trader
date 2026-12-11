import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccountUser } from "@/lib/session-user";

/**
 * Serves a stored KYC document to its owner or an admin only.
 * Never cached by intermediaries because it contains identity data.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const account = await getAccountUser(req);
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const document = await prisma.kycDocument.findUnique({
    where: { id: params.id },
    select: { id: true, userId: true, fileName: true, mimeType: true, fileData: true },
  });

  if (!document || !document.fileData) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
  if (document.userId !== account.id && account.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = new Uint8Array(document.fileData);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": document.mimeType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${document.fileName.replace(/["\\\r\n]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
