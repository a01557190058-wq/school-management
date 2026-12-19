import { headers } from "next/headers";
import type { AuditAction, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface WriteAuditLogInput {
  actorId?: string | null;
  action: AuditAction;
  entityType: string; // e.g. "Student", "Application", "Announcement"
  entityId?: string | null;
  oldValues?: Prisma.InputJsonValue;
  newValues?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/**
 * Append one AuditLog row. Business writes that must be auditable should call
 * this inside the same prisma.$transaction as the mutation itself.
 */
export async function writeAuditLog(
  input: WriteAuditLogInput,
  tx: Prisma.TransactionClient = prisma,
) {
  let ipAddress = input.ipAddress ?? null;
  let userAgent = input.userAgent ?? null;

  if (!ipAddress || !userAgent) {
    try {
      const h = await headers();
      ipAddress ??= h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
      userAgent ??= h.get("user-agent");
    } catch {
      // Outside a request scope (seed/scripts) — leave null.
    }
  }

  return tx.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      oldValues: input.oldValues,
      newValues: input.newValues,
      ipAddress,
      userAgent,
    },
  });
}
