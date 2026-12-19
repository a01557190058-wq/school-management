"use server";

/**
 * Staff admissions actions: status updates and the key conversion —
 * turning an ACCEPTED application into a Student record automatically
 * (guardian linked, initial class optional, application marked ENROLLED,
 * audit entries for both records in one transaction).
 */
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { nextStudentCode } from "@/lib/students";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export type ApplicationStatusState =
  | { status: "success" }
  | { status: "error"; code: "validation" | "unauthorized" | "unavailable" };

export type ConvertApplicationState =
  | { status: "success"; studentId: string; studentCode: string }
  | { status: "error"; code: "validation" | "not-accepted" | "unauthorized" | "unavailable" };

const MANUAL_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "ACCEPTED",
  "REJECTED",
  "WAITLISTED",
  "WITHDRAWN",
] as const;

const statusSchema = z.object({
  status: z.enum(MANUAL_STATUSES),
  decisionNotes: z.string().trim().max(500).default(""),
});

export async function updateApplicationStatus(
  _lang: Locale,
  applicationId: string,
  formData: FormData,
): Promise<ApplicationStatusState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "applications:review")) {
    return { status: "error", code: "unauthorized" };
  }
  const parsed = statusSchema.safeParse({
    status: formData.get("status"),
    decisionNotes: formData.get("decisionNotes") ?? "",
  });
  if (!parsed.success) return { status: "error", code: "validation" };

  try {
    const existing = await prisma.application.findUnique({
      where: { id: applicationId },
      select: { id: true, status: true, resultingStudent: { select: { id: true } } },
    });
    if (!existing) return { status: "error", code: "validation" };
    // Enrolled applications are terminal for manual status changes.
    if (existing.resultingStudent || existing.status === "ENROLLED") {
      return { status: "error", code: "validation" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.application.update({
        where: { id: applicationId },
        data: {
          status: parsed.data.status,
          decisionNotes: parsed.data.decisionNotes || undefined,
          reviewedAt: new Date(),
        },
      });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "STATUS_CHANGE",
          entityType: "Application",
          entityId: applicationId,
          oldValues: { status: existing.status },
          newValues: {
            status: parsed.data.status,
            decisionNotes: parsed.data.decisionNotes || null,
          },
        },
        tx,
      );
    });
    return { status: "success" };
  } catch (error) {
    console.error("[applications] status update failed:", error);
    return { status: "error", code: "unavailable" };
  }
}

export async function convertApplicationToStudent(
  _lang: Locale,
  applicationId: string,
  classId: string | null,
): Promise<ConvertApplicationState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "applications:convert")) {
    return { status: "error", code: "unauthorized" };
  }
  try {
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        guardian: true,
        academicYear: true,
        desiredGrade: true,
        resultingStudent: { select: { id: true, studentCode: true } },
      },
    });
    if (!application) return { status: "error", code: "validation" };

    // Idempotent: already converted -> return the existing student.
    if (application.resultingStudent) {
      return {
        status: "success",
        studentId: application.resultingStudent.id,
        studentCode: application.resultingStudent.studentCode,
      };
    }
    if (application.status !== "ACCEPTED") {
      return { status: "error", code: "not-accepted" };
    }

    if (classId) {
      const klass = await prisma.class.findUnique({
        where: { id: classId },
        select: { gradeId: true, academicYearId: true },
      });
      if (
        !klass ||
        klass.gradeId !== application.desiredGradeId ||
        klass.academicYearId !== application.academicYearId
      ) {
        return { status: "error", code: "validation" };
      }
    }

    const student = await prisma.$transaction(async (tx) => {
      const studentCode = await nextStudentCode(application.academicYear.name.slice(0, 4));

      const created = await tx.student.create({
        data: {
          studentCode,
          fullNameEn: application.applicantFullNameEn,
          fullNameAr: application.applicantFullNameAr,
          dateOfBirth: application.dateOfBirth,
          gender: application.gender,
          status: "ACTIVE",
          classId: classId ?? undefined,
          applicationId: application.id,
        },
        select: { id: true, studentCode: true },
      });

      if (application.guardianId) {
        await tx.studentGuardian.create({
          data: {
            studentId: created.id,
            guardianId: application.guardianId,
            relationship: "GUARDIAN",
            isPrimary: true,
          },
        });
      }

      await tx.application.update({
        where: { id: application.id },
        data: { status: "ENROLLED", reviewedAt: application.reviewedAt ?? new Date() },
      });

      await writeAuditLog(
        {
          actorId: user!.id,
          action: "CREATE",
          entityType: "Student",
          entityId: created.id,
          newValues: {
            studentCode,
            source: "application-conversion",
            applicationNumber: application.applicationNumber,
            previousSchool: application.previousSchool,
            classId: classId ?? null,
          },
        },
        tx,
      );
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "STATUS_CHANGE",
          entityType: "Application",
          entityId: application.id,
          oldValues: { status: application.status },
          newValues: { status: "ENROLLED", studentId: created.id, studentCode },
        },
        tx,
      );

      return created;
    });

    return { status: "success", studentId: student.id, studentCode: student.studentCode };
  } catch (error) {
    console.error("[applications] conversion failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
