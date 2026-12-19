"use server";

/**
 * Staff student mutations (create / update / soft-delete / restore / assign).
 * No authenticated session exists yet, so audit actorId is null (actor shown
 * as "System") — add auth checks here when the login layer lands.
 * Every mutation writes an AuditLog row inside the same transaction.
 */
import type { GuardianRelationship, Prisma } from "@prisma/client";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { nextStudentCode } from "@/lib/students";
import { phoneVariants } from "@/lib/phone";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  guardianLinksSchema,
  studentFormSchema,
  type GuardianLinkInput,
  type StudentFormInput,
} from "@/lib/validation/student";

export type StudentSaveState =
  | { status: "success"; studentId: string; studentCode: string }
  | { status: "error"; code: "validation" | "code-taken" | "unauthorized" | "unavailable" };

export type StudentMutationState =
  | { status: "success" }
  | { status: "error"; code: "validation" | "unauthorized" | "unavailable" };

type Tx = Prisma.TransactionClient;

async function resolveGuardian(tx: Tx, link: GuardianLinkInput): Promise<string> {
  if (link.mode === "existing") {
    const guardian = await tx.guardian.findUnique({
      where: { id: link.guardianId },
      select: { id: true },
    });
    if (!guardian) throw new Error("guardian-not-found");
    return guardian.id;
  }

  const existing = await tx.guardian.findFirst({
    where: {
      OR: [
        ...phoneVariants(link.phone).map((phone) => ({ phone })),
        ...(link.email ? [{ email: link.email }] : []),
      ],
    },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await tx.guardian.create({
    data: {
      fullNameEn: link.fullNameEn,
      fullNameAr: link.fullNameAr,
      phone: link.phone,
      email: link.email || undefined,
    },
    select: { id: true },
  });
  return created.id;
}

interface ParsedStudentForm {
  fields: StudentFormInput;
  links: GuardianLinkInput[];
}

function parseStudentForm(formData: FormData): ParsedStudentForm | null {
  const fields = studentFormSchema.safeParse({
    studentCode: formData.get("studentCode") ?? "",
    fullNameEn: formData.get("fullNameEn"),
    fullNameAr: formData.get("fullNameAr"),
    dateOfBirth: formData.get("dateOfBirth"),
    gender: formData.get("gender"),
    status: formData.get("status") ?? "ACTIVE",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    address: formData.get("address") ?? "",
    classId: formData.get("classId") ?? "",
  });
  if (!fields.success) return null;

  let linksRaw: unknown;
  try {
    linksRaw = JSON.parse(String(formData.get("guardianLinks") ?? "[]"));
  } catch {
    return null;
  }
  const links = guardianLinksSchema.safeParse(linksRaw);
  if (!links.success) return null;

  return { fields: fields.data, links: links.data };
}

/** Enforce exactly one primary guardian (first marked, else the first row). */
function withSinglePrimary(links: GuardianLinkInput[]): GuardianLinkInput[] {
  if (links.length === 0) return links;
  const primaryIndex = Math.max(
    links.findIndex((l) => l.isPrimary),
    0,
  );
  return links.map((link, i) => ({ ...link, isPrimary: i === primaryIndex }));
}

async function assertClassExists(classId: string): Promise<boolean> {
  if (!classId) return true;
  const found = await prisma.class.findUnique({ where: { id: classId }, select: { id: true } });
  return Boolean(found);
}

export async function createStudent(
  _lang: Locale,
  formData: FormData,
): Promise<StudentSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "students:create")) {
    return { status: "error", code: "unauthorized" };
  }
  const parsed = parseStudentForm(formData);
  if (!parsed) return { status: "error", code: "validation" };
  const { fields, links } = parsed;
  const normalizedLinks = withSinglePrimary(links);

  try {
    if (!(await assertClassExists(fields.classId))) {
      return { status: "error", code: "validation" };
    }

    let studentCode = fields.studentCode.toUpperCase();
    if (studentCode) {
      const taken = await prisma.student.findUnique({
        where: { studentCode },
        select: { id: true },
      });
      if (taken) return { status: "error", code: "code-taken" };
    }

    if (fields.email) {
      const taken = await prisma.student.findFirst({
        where: { email: fields.email },
        select: { id: true },
      });
      if (taken) return { status: "error", code: "validation" };
    }

    const created = await prisma.$transaction(async (tx) => {
      if (!studentCode) {
        const currentYear = await tx.academicYear.findFirst({
          where: { isCurrent: true },
          select: { name: true },
        });
        studentCode = await nextStudentCode((currentYear?.name ?? "2026-2027").slice(0, 4));
      }

      const student = await tx.student.create({
        data: {
          studentCode,
          fullNameEn: fields.fullNameEn,
          fullNameAr: fields.fullNameAr,
          dateOfBirth: new Date(`${fields.dateOfBirth}T00:00:00.000Z`),
          gender: fields.gender,
          status: fields.status,
          email: fields.email || undefined,
          phone: fields.phone || undefined,
          address: fields.address || undefined,
          classId: fields.classId || undefined,
        },
        select: { id: true, studentCode: true },
      });

      const seen = new Set<string>();
      for (const [index, link] of normalizedLinks.entries()) {
        const guardianId = await resolveGuardian(tx, link);
        if (seen.has(guardianId)) continue;
        seen.add(guardianId);
        await tx.studentGuardian.create({
          data: {
            studentId: student.id,
            guardianId,
            relationship: link.relationship as GuardianRelationship,
            isPrimary: link.isPrimary,
          },
        });
        void index;
      }

      await writeAuditLog(
        {
          actorId: user!.id,
          action: "CREATE",
          entityType: "Student",
          entityId: student.id,
          newValues: {
            studentCode,
            status: fields.status,
            classId: fields.classId || null,
            guardians: [...seen],
            source: "staff-form",
          },
        },
        tx,
      );

      return student;
    });

    return { status: "success", studentId: created.id, studentCode: created.studentCode };
  } catch (error) {
    console.error("[students] create failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function updateStudent(
  _lang: Locale,
  studentId: string,
  formData: FormData,
): Promise<StudentSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "students:edit")) {
    return { status: "error", code: "unauthorized" };
  }
  const parsed = parseStudentForm(formData);
  if (!parsed) return { status: "error", code: "validation" };
  const { fields, links } = parsed;
  const normalizedLinks = withSinglePrimary(links);

  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
      include: { guardianLinks: true },
    });
    if (!existing) return { status: "error", code: "validation" };
    if (!(await assertClassExists(fields.classId))) {
      return { status: "error", code: "validation" };
    }

    const studentCode = (fields.studentCode || existing.studentCode).toUpperCase();
    if (studentCode !== existing.studentCode) {
      const taken = await prisma.student.findUnique({
        where: { studentCode },
        select: { id: true },
      });
      if (taken) return { status: "error", code: "code-taken" };
    }
    if (fields.email && fields.email !== existing.email) {
      const taken = await prisma.student.findFirst({
        where: { email: fields.email },
        select: { id: true },
      });
      if (taken) return { status: "error", code: "validation" };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const student = await tx.student.update({
        where: { id: studentId },
        data: {
          studentCode,
          fullNameEn: fields.fullNameEn,
          fullNameAr: fields.fullNameAr,
          dateOfBirth: new Date(`${fields.dateOfBirth}T00:00:00.000Z`),
          gender: fields.gender,
          status: fields.status,
          email: fields.email || null,
          phone: fields.phone || null,
          address: fields.address || null,
          classId: fields.classId || null,
        },
        select: { id: true, studentCode: true },
      });

      const resolved = new Map<string, GuardianLinkInput>();
      for (const link of normalizedLinks) {
        const guardianId = await resolveGuardian(tx, link);
        if (!resolved.has(guardianId)) resolved.set(guardianId, link);
      }

      await tx.studentGuardian.deleteMany({
        where: { studentId, guardianId: { notIn: [...resolved.keys()] } },
      });
      for (const [guardianId, link] of resolved) {
        await tx.studentGuardian.upsert({
          where: { studentId_guardianId: { studentId, guardianId } },
          update: {
            relationship: link.relationship as GuardianRelationship,
            isPrimary: link.isPrimary,
          },
          create: {
            studentId,
            guardianId,
            relationship: link.relationship as GuardianRelationship,
            isPrimary: link.isPrimary,
          },
        });
      }

      await writeAuditLog(
        {
          actorId: user!.id,
          action: "UPDATE",
          entityType: "Student",
          entityId: studentId,
          oldValues: {
            studentCode: existing.studentCode,
            status: existing.status,
            classId: existing.classId,
            guardians: existing.guardianLinks.map((l) => l.guardianId),
          },
          newValues: {
            studentCode,
            status: fields.status,
            classId: fields.classId || null,
            guardians: [...resolved.keys()],
            source: "staff-form",
          },
        },
        tx,
      );

      return student;
    });

    return { status: "success", studentId: updated.id, studentCode: updated.studentCode };
  } catch (error) {
    console.error("[students] update failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function softDeleteStudent(studentId: string): Promise<StudentMutationState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "students:delete")) {
    return { status: "error", code: "unauthorized" };
  }
  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, deletedAt: true, studentCode: true },
    });
    if (!existing) return { status: "error", code: "validation" };
    if (existing.deletedAt) return { status: "success" };

    await prisma.$transaction(async (tx) => {
      await tx.student.update({ where: { id: studentId }, data: { deletedAt: new Date() } });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "DELETE",
          entityType: "Student",
          entityId: studentId,
          oldValues: { studentCode: existing.studentCode, deletedAt: null },
          newValues: { studentCode: existing.studentCode, deletedAt: "soft-delete" },
        },
        tx,
      );
    });
    return { status: "success" };
  } catch (error) {
    console.error("[students] soft-delete failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function restoreStudent(studentId: string): Promise<StudentMutationState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "students:delete")) {
    return { status: "error", code: "unauthorized" };
  }
  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, deletedAt: true, studentCode: true },
    });
    if (!existing) return { status: "error", code: "validation" };
    if (!existing.deletedAt) return { status: "success" };
    const deletedAtIso = existing.deletedAt.toISOString();

    await prisma.$transaction(async (tx) => {
      await tx.student.update({ where: { id: studentId }, data: { deletedAt: null } });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "UPDATE",
          entityType: "Student",
          entityId: studentId,
          oldValues: { studentCode: existing.studentCode, deletedAt: deletedAtIso },
          newValues: { studentCode: existing.studentCode, restored: true },
        },
        tx,
      );
    });
    return { status: "success" };
  } catch (error) {
    console.error("[students] restore failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function assignStudentClass(
  studentId: string,
  classId: string | null,
): Promise<StudentMutationState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "students:edit")) {
    return { status: "error", code: "unauthorized" };
  }
  try {
    const existing = await prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, classId: true, studentCode: true },
    });
    if (!existing) return { status: "error", code: "validation" };
    if (classId && !(await assertClassExists(classId))) {
      return { status: "error", code: "validation" };
    }
    if ((existing.classId ?? null) === (classId ?? null)) return { status: "success" };

    await prisma.$transaction(async (tx) => {
      await tx.student.update({ where: { id: studentId }, data: { classId } });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "UPDATE",
          entityType: "Student",
          entityId: studentId,
          oldValues: { studentCode: existing.studentCode, classId: existing.classId },
          newValues: { studentCode: existing.studentCode, classId },
        },
        tx,
      );
    });
    return { status: "success" };
  } catch (error) {
    console.error("[students] assign class failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
