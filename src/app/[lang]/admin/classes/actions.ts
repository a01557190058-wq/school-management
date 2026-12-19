"use server";

import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export type ClassSaveState =
  | { status: "success"; classId: string }
  | { status: "error"; code: "validation" | "in-use" | "unauthorized" | "unavailable" };

const classSchema = z.object({
  name: z.string().trim().min(1).max(12),
  gradeId: z.string().min(1),
  academicYearId: z.string().min(1),
  homeroomTeacherId: z.string().trim().default(""),
  room: z.string().trim().max(20).default(""),
  capacity: z.coerce.number().int().min(1).max(200),
});

function parseClass(formData: FormData) {
  return classSchema.safeParse({
    name: formData.get("name"),
    gradeId: formData.get("gradeId"),
    academicYearId: formData.get("academicYearId"),
    homeroomTeacherId: formData.get("homeroomTeacherId") ?? "",
    room: formData.get("room") ?? "",
    capacity: formData.get("capacity"),
  });
}

async function assertRefs(data: z.infer<typeof classSchema>): Promise<boolean> {
  const [grade, year, teacher] = await Promise.all([
    prisma.grade.findUnique({ where: { id: data.gradeId }, select: { id: true } }),
    prisma.academicYear.findUnique({ where: { id: data.academicYearId }, select: { id: true } }),
    data.homeroomTeacherId
      ? prisma.user.findFirst({ where: { id: data.homeroomTeacherId, role: "TEACHER" }, select: { id: true } })
      : Promise.resolve(null),
  ]);
  if (!grade || !year) return false;
  if (data.homeroomTeacherId && !teacher) return false;
  return true;
}

function toData(data: z.infer<typeof classSchema>) {
  return {
    name: data.name,
    gradeId: data.gradeId,
    academicYearId: data.academicYearId,
    homeroomTeacherId: data.homeroomTeacherId || null,
    room: data.room || null,
    capacity: data.capacity,
  };
}

export async function createClass(_lang: Locale, formData: FormData): Promise<ClassSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "classes:manage")) return { status: "error", code: "unauthorized" };
  const parsed = parseClass(formData);
  if (!parsed.success || !(await assertRefs(parsed.data))) {
    return { status: "error", code: "validation" };
  }

  try {
    const duplicate = await prisma.class.findUnique({
      where: {
        academicYearId_gradeId_name: {
          academicYearId: parsed.data.academicYearId,
          gradeId: parsed.data.gradeId,
          name: parsed.data.name,
        },
      },
      select: { id: true },
    });
    if (duplicate) return { status: "error", code: "validation" };

    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.class.create({ data: toData(parsed.data), select: { id: true } });
      await writeAuditLog(
        { actorId: user!.id, action: "CREATE", entityType: "Class", entityId: row.id, newValues: toData(parsed.data) },
        tx,
      );
      return row;
    });
    return { status: "success", classId: created.id };
  } catch (error) {
    console.error("[classes] create failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function updateClass(
  _lang: Locale,
  classId: string,
  formData: FormData,
): Promise<ClassSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "classes:manage")) return { status: "error", code: "unauthorized" };
  const parsed = parseClass(formData);
  if (!parsed.success || !(await assertRefs(parsed.data))) {
    return { status: "error", code: "validation" };
  }

  try {
    const existing = await prisma.class.findUnique({ where: { id: classId } });
    if (!existing) return { status: "error", code: "validation" };

    const duplicate = await prisma.class.findFirst({
      where: {
        id: { not: classId },
        academicYearId: parsed.data.academicYearId,
        gradeId: parsed.data.gradeId,
        name: parsed.data.name,
      },
      select: { id: true },
    });
    if (duplicate) return { status: "error", code: "validation" };

    await prisma.$transaction(async (tx) => {
      await tx.class.update({ where: { id: classId }, data: toData(parsed.data) });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "UPDATE",
          entityType: "Class",
          entityId: classId,
          oldValues: {
            name: existing.name,
            gradeId: existing.gradeId,
            academicYearId: existing.academicYearId,
            homeroomTeacherId: existing.homeroomTeacherId,
            room: existing.room,
            capacity: existing.capacity,
          },
          newValues: toData(parsed.data),
        },
        tx,
      );
    });
    return { status: "success", classId };
  } catch (error) {
    console.error("[classes] update failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function deleteClass(_lang: Locale, classId: string): Promise<ClassSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "classes:manage")) return { status: "error", code: "unauthorized" };

  try {
    const existing = await prisma.class.findUnique({ where: { id: classId } });
    if (!existing) return { status: "error", code: "validation" };

    await prisma.$transaction(async (tx) => {
      await tx.class.delete({ where: { id: classId } });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "DELETE",
          entityType: "Class",
          entityId: classId,
          oldValues: { name: existing.name, gradeId: existing.gradeId, academicYearId: existing.academicYearId },
        },
        tx,
      );
    });
    return { status: "success", classId };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "P2003") return { status: "error", code: "in-use" };
    console.error("[classes] delete failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
