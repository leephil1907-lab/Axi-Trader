import type { NextRequest } from "next/server";
import { getAdminUser } from "./session-user";

/**
 * Admin authorization is decided from the database on every request (role +
 * active status + live session). A stale JWT with role "admin" is not enough.
 */
export async function requireAdmin(request: NextRequest) {
  return getAdminUser(request);
}

export function requestAuditContext(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ipAddress = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || null;
  return {
    ipAddress,
    userAgent: request.headers.get("user-agent"),
    requestId: request.headers.get("x-request-id"),
  };
}
