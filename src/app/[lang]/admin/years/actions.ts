"use server";

import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export type YearSaveState =
  | { status: "success"; yearId: string }
  | { status: "error"; code: "validation" | "in-use" | "unauthorized" | "unavailable" };

const yearSchema = z
  .object({
    name: z.string().trim().regex(/^\d{4}-\d{4}$/),
    startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(["UPCOMING", "ACTIVE", "COMPLETED"]),
    isCurrent: z.boolean().default(false),
  })
  .refine((v) => new Date(`${v.endsAt}T00:00:00.000Z`) > new Date(`${v.startsAt}T00:00:00.000Z`));

function parseYear(formData: FormData) {
  return yearSchema.safeParse({
    name: formData.get("name"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    status: formData.get("status"),
    isCurrent: formData.get("isCurrent") === "on",
  });
}

export async function createYear(_lang: Locale, formData: FormData): Promise<YearSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "years:manage")) return { status: "error", code: "unauthorized" };
  const parsed = parseYear(formData);
  if (!parsed.success) return { status: "error", code: "validation" };
  const data = parsed.data;

  try {
    const taken = await prisma.academicYear.findUnique({ where: { name: data.name } });
    if (taken) return { status: "error", code: "validation" };

    const created = await prisma.$transaction(async (tx) => {
      if (data.isCurrent) {
        await tx.academicYear.updateMany({ data: { isCurrent: false } });
      }
      const row = await tx.academicYear.create({
        data: {
          name: data.name,
          startsAt: new Date(`${data.startsAt}T00:00:00.000Z`),
          endsAt: new Date(`${data.endsAt}T00:00:00.000Z`),
          status: data.status,
          isCurrent: data.isCurrent,
        },
        select: { id: true },
      });
      await writeAuditLog(
        { actorId: user!.id, action: "CREATE", entityType: "AcademicYear", entityId: row.id, newValues: data },
        tx,
      );
      return row;
    });
    return { status: "success", yearId: created.id };
  } catch (error) {
    console.error("[years] create failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function updateYear(
  _lang: Locale,
  yearId: string,
  formData: FormData,
): Promise<YearSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "years:manage")) return { status: "error", code: "unauthorized" };
  const parsed = parseYear(formData);
  if (!parsed.success) return { status: "error", code: "validation" };
  const data = parsed.data;

  try {
    const existing = await prisma.academicYear.findUnique({ where: { id: yearId } });
    if (!existing) return { status: "error", code: "validation" };
    if (data.name !== existing.name) {
      const taken = await prisma.academicYear.findUnique({ where: { name: data.name } });
      if (taken) return { status: "error", code: "validation" };
    }

    await prisma.$transaction(async (tx) => {
      if (data.isCurrent) {
        await tx.academicYear.updateMany({ where: { id: { not: yearId } }, data: { isCurrent: false } });
      }
      await tx.academicYear.update({
        where: { id: yearId },
        data: {
          name: data.name,
          startsAt: new Date(`${data.startsAt}T00:00:00.000Z`),
          endsAt: new Date(`${data.endsAt}T00:00:00.000Z`),
          status: data.status,
          isCurrent: data.isCurrent,
        },
      });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "UPDATE",
          entityType: "AcademicYear",
          entityId: yearId,
          oldValues: {
            name: existing.name,
            status: existing.status,
            isCurrent: existing.isCurrent,
          },
          newValues: data,
        },
        tx,
      );
    });
    return { status: "success", yearId };
  } catch (error) {
    console.error("[years] update failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function deleteYear(_lang: Locale, yearId: string): Promise<YearSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "years:manage")) return { status: "error", code: "unauthorized" };

  try {
    const existing = await prisma.academicYear.findUnique({ where: { id: yearId } });
    if (!existing) return { status: "error", code: "validation" };

    await prisma.$transaction(async (tx) => {
      await tx.academicYear.delete({ where: { id: yearId } });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "DELETE",
          entityType: "AcademicYear",
          entityId: yearId,
          oldValues: { name: existing.name, status: existing.status },
        },
        tx,
      );
    });
    return { status: "success", yearId };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "P2003") return { status: "error", code: "in-use" };
    console.error("[years] delete failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
