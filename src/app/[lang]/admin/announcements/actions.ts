"use server";

import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export type AnnouncementSaveState =
  | { status: "success"; announcementId: string }
  | { status: "error"; code: "validation" | "unauthorized" | "unavailable" };

const announcementSchema = z.object({
  titleEn: z.string().trim().min(3).max(160),
  titleAr: z.string().trim().min(3).max(160),
  bodyEn: z.string().trim().min(3).max(5000),
  bodyAr: z.string().trim().min(3).max(5000),
  audience: z.enum(["ALL", "STUDENTS", "GUARDIANS", "TEACHERS", "ADMINS"]),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
  isPinned: z.boolean().default(false),
  publishedAt: z.string().min(1),
  expiresAt: z.string().trim().default(""),
  academicYearId: z.string().trim().default(""),
  gradeId: z.string().trim().default(""),
  classId: z.string().trim().default(""),
});

function parseAnnouncement(formData: FormData) {
  return announcementSchema.safeParse({
    titleEn: formData.get("titleEn"),
    titleAr: formData.get("titleAr"),
    bodyEn: formData.get("bodyEn"),
    bodyAr: formData.get("bodyAr"),
    audience: formData.get("audience"),
    priority: formData.get("priority"),
    isPinned: formData.get("isPinned") === "on",
    publishedAt: formData.get("publishedAt"),
    expiresAt: formData.get("expiresAt") ?? "",
    academicYearId: formData.get("academicYearId") ?? "",
    gradeId: formData.get("gradeId") ?? "",
    classId: formData.get("classId") ?? "",
  });
}

function toData(data: z.infer<typeof announcementSchema>) {
  return {
    titleEn: data.titleEn,
    titleAr: data.titleAr,
    bodyEn: data.bodyEn,
    bodyAr: data.bodyAr,
    audience: data.audience,
    priority: data.priority,
    isPinned: data.isPinned,
    publishedAt: new Date(data.publishedAt),
    expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    academicYearId: data.academicYearId || null,
    gradeId: data.gradeId || null,
    classId: data.classId || null,
  };
}

async function assertTargets(data: z.infer<typeof announcementSchema>): Promise<boolean> {
  if (data.academicYearId) {
    const found = await prisma.academicYear.findUnique({ where: { id: data.academicYearId }, select: { id: true } });
    if (!found) return false;
  }
  if (data.gradeId) {
    const found = await prisma.grade.findUnique({ where: { id: data.gradeId }, select: { id: true } });
    if (!found) return false;
  }
  if (data.classId) {
    const found = await prisma.class.findUnique({ where: { id: data.classId }, select: { id: true } });
    if (!found) return false;
  }
  if (Number.isNaN(new Date(data.publishedAt).getTime())) return false;
  if (data.expiresAt && Number.isNaN(new Date(data.expiresAt).getTime())) return false;
  return true;
}

export async function createAnnouncement(
  _lang: Locale,
  formData: FormData,
): Promise<AnnouncementSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "announcements:manage")) return { status: "error", code: "unauthorized" };
  const parsed = parseAnnouncement(formData);
  if (!parsed.success || !(await assertTargets(parsed.data))) {
    return { status: "error", code: "validation" };
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.announcement.create({
        data: { ...toData(parsed.data), authorId: user!.id },
        select: { id: true },
      });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "CREATE",
          entityType: "Announcement",
          entityId: row.id,
          newValues: { titleEn: parsed.data.titleEn, audience: parsed.data.audience, priority: parsed.data.priority },
        },
        tx,
      );
      return row;
    });
    return { status: "success", announcementId: created.id };
  } catch (error) {
    console.error("[announcements] create failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function updateAnnouncement(
  _lang: Locale,
  announcementId: string,
  formData: FormData,
): Promise<AnnouncementSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "announcements:manage")) return { status: "error", code: "unauthorized" };
  const parsed = parseAnnouncement(formData);
  if (!parsed.success || !(await assertTargets(parsed.data))) {
    return { status: "error", code: "validation" };
  }

  try {
    const existing = await prisma.announcement.findUnique({ where: { id: announcementId } });
    if (!existing) return { status: "error", code: "validation" };

    await prisma.$transaction(async (tx) => {
      await tx.announcement.update({ where: { id: announcementId }, data: toData(parsed.data) });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "UPDATE",
          entityType: "Announcement",
          entityId: announcementId,
          oldValues: { titleEn: existing.titleEn },
          newValues: { titleEn: parsed.data.titleEn, audience: parsed.data.audience, priority: parsed.data.priority },
        },
        tx,
      );
    });
    return { status: "success", announcementId };
  } catch (error) {
    console.error("[announcements] update failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function deleteAnnouncement(
  _lang: Locale,
  announcementId: string,
): Promise<AnnouncementSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "announcements:manage")) return { status: "error", code: "unauthorized" };

  try {
    const existing = await prisma.announcement.findUnique({ where: { id: announcementId } });
    if (!existing) return { status: "error", code: "validation" };

    await prisma.$transaction(async (tx) => {
      await tx.announcement.delete({ where: { id: announcementId } });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "DELETE",
          entityType: "Announcement",
          entityId: announcementId,
          oldValues: { titleEn: existing.titleEn },
        },
        tx,
      );
    });
    return { status: "success", announcementId };
  } catch (error) {
    console.error("[announcements] delete failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
