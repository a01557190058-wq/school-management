"use server";

import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export type GradeSaveState =
  | { status: "success"; gradeId: string }
  | { status: "error"; code: "validation" | "in-use" | "unauthorized" | "unavailable" };

const gradeSchema = z.object({
  level: z.coerce.number().int().min(1).max(12),
  nameEn: z.string().trim().min(1).max(40),
  nameAr: z.string().trim().min(1).max(40),
  stage: z.enum(["ELEMENTARY", "MIDDLE", "SECONDARY"]),
});

function parseGrade(formData: FormData) {
  return gradeSchema.safeParse({
    level: formData.get("level"),
    nameEn: formData.get("nameEn"),
    nameAr: formData.get("nameAr"),
    stage: formData.get("stage"),
  });
}

export async function createGrade(_lang: Locale, formData: FormData): Promise<GradeSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "grades:manage")) return { status: "error", code: "unauthorized" };
  const parsed = parseGrade(formData);
  if (!parsed.success) return { status: "error", code: "validation" };

  try {
    const taken = await prisma.grade.findUnique({ where: { level: parsed.data.level } });
    if (taken) return { status: "error", code: "validation" };

    const grade = await prisma.$transaction(async (tx) => {
      const created = await tx.grade.create({ data: parsed.data, select: { id: true } });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "CREATE",
          entityType: "Grade",
          entityId: created.id,
          newValues: parsed.data,
        },
        tx,
      );
      return created;
    });
    return { status: "success", gradeId: grade.id };
  } catch (error) {
    console.error("[grades] create failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function updateGrade(
  _lang: Locale,
  gradeId: string,
  formData: FormData,
): Promise<GradeSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "grades:manage")) return { status: "error", code: "unauthorized" };
  const parsed = parseGrade(formData);
  if (!parsed.success) return { status: "error", code: "validation" };

  try {
    const existing = await prisma.grade.findUnique({ where: { id: gradeId } });
    if (!existing) return { status: "error", code: "validation" };
    if (parsed.data.level !== existing.level) {
      const taken = await prisma.grade.findUnique({ where: { level: parsed.data.level } });
      if (taken) return { status: "error", code: "validation" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.grade.update({ where: { id: gradeId }, data: parsed.data });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "UPDATE",
          entityType: "Grade",
          entityId: gradeId,
          oldValues: { level: existing.level, nameEn: existing.nameEn, nameAr: existing.nameAr, stage: existing.stage },
          newValues: parsed.data,
        },
        tx,
      );
    });
    return { status: "success", gradeId };
  } catch (error) {
    console.error("[grades] update failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function deleteGrade(_lang: Locale, gradeId: string): Promise<GradeSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "grades:manage")) return { status: "error", code: "unauthorized" };

  try {
    const existing = await prisma.grade.findUnique({ where: { id: gradeId } });
    if (!existing) return { status: "error", code: "validation" };

    await prisma.$transaction(async (tx) => {
      await tx.grade.delete({ where: { id: gradeId } });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "DELETE",
          entityType: "Grade",
          entityId: gradeId,
          oldValues: { level: existing.level, nameEn: existing.nameEn, nameAr: existing.nameAr },
        },
        tx,
      );
    });
    return { status: "success", gradeId };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "P2003") return { status: "error", code: "in-use" };
    console.error("[grades] delete failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
