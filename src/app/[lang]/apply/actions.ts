"use server";

/**
 * Public admission application submission (multi-step wizard, final submit).
 *
 * Security posture (per Next.js server-actions guidance): this endpoint is
 * intentionally unauthenticated, so every input is treated as hostile —
 * shared zod validation re-run on the server, constrained enum/range
 * fields, document type/size/count checks, a honeypot trap, minimal return
 * values (only the application number), and no raw DB errors leaked.
 * Rate-limiting/abuse monitoring should be added at the edge before prod.
 */
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { sendApplicationConfirmation } from "@/lib/email";
import { phoneVariants } from "@/lib/phone";
import { hasValidDocumentSignature, saveApplicationDocuments } from "@/lib/uploads";
import { clientIpFromHeaders, rateLimit } from "@/lib/rate-limit";
import {
  applicationInfoSchema,
  validateDocumentFile,
  DOCUMENT_TYPES,
  MAX_DOCUMENTS,
  type DocumentTypeValue,
} from "@/lib/validation/application";

export type ApplyFormState =
  | { status: "idle" }
  | { status: "success"; applicationNumber: string; documentsCount: number; emailSent: boolean }
  | { status: "error"; code: "validation" | "closed" | "rate-limited" | "unavailable" };

type UploadedDocument = { file: File; type: DocumentTypeValue };

function isDocumentType(value: string): value is DocumentTypeValue {
  return (DOCUMENT_TYPES as readonly string[]).includes(value);
}

export async function submitApplication(
  _lang: Locale,
  _prevState: ApplyFormState,
  formData: FormData,
): Promise<ApplyFormState> {
  // Honeypot: humans never fill the hidden "website" field.
  if (String(formData.get("website") ?? "").trim() !== "") {
    return { status: "success", applicationNumber: "—", documentsCount: 0, emailSent: false };
  }

  const ip = await clientIpFromHeaders();
  if (!rateLimit(`apply:${ip}`, 5, 60 * 60 * 1000).allowed) {
    return { status: "error", code: "rate-limited" };
  }

  const parsed = applicationInfoSchema.safeParse({
    studentName: formData.get("studentName"),
    dateOfBirth: formData.get("dateOfBirth"),
    gender: formData.get("gender"),
    gradeLevel: formData.get("gradeLevel"),
    previousSchool: formData.get("previousSchool") ?? "",
    guardianName: formData.get("guardianName"),
    guardianPhone: formData.get("guardianPhone"),
    guardianEmail: formData.get("guardianEmail") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { status: "error", code: "validation" };
  const data = parsed.data;
  const email = data.guardianEmail || undefined;

  // --- Documents (validated before any DB writes) ----------------------------
  const rawFiles = formData.getAll("documents").filter((v): v is File => v instanceof File && v.size > 0);
  if (rawFiles.length > MAX_DOCUMENTS) return { status: "error", code: "validation" };

  let declaredTypes: string[] = [];
  try {
    const parsedTypes: unknown = JSON.parse(String(formData.get("documentTypes") ?? "[]"));
    if (Array.isArray(parsedTypes)) declaredTypes = parsedTypes.map(String);
  } catch {
    return { status: "error", code: "validation" };
  }

  const uploads: UploadedDocument[] = [];
  for (const [index, file] of rawFiles.entries()) {
    if (validateDocumentFile(file) !== null) return { status: "error", code: "validation" };
    if (!(await hasValidDocumentSignature(file))) return { status: "error", code: "validation" };
    const declared = declaredTypes[index] ?? "OTHER";
    uploads.push({ file, type: isDocumentType(declared) ? declared : "OTHER" });
  }

  const dob = new Date(`${data.dateOfBirth}T00:00:00.000Z`);

  try {
    const setting = await prisma.schoolSetting.findUnique({
      where: { singletonKey: "default" },
      select: { admissionsOpen: true, emailNotifications: true },
    });
    if (setting && !setting.admissionsOpen) return { status: "error", code: "closed" };

    const grade = await prisma.grade.findUnique({ where: { level: data.gradeLevel } });
    // Prefer the intake year advertised on the public site; fall back to the current year.
    const academicYear =
      (await prisma.academicYear.findFirst({ where: { name: "2027-2028" } })) ??
      (await prisma.academicYear.findFirst({ where: { isCurrent: true } }));
    if (!grade || !academicYear) return { status: "error", code: "unavailable" };

    // Reuse an existing guardian with the same phone (any formatting) or email.
    const guardian =
      (await prisma.guardian.findFirst({
        where: {
          OR: [
            ...phoneVariants(data.guardianPhone).map((phone) => ({ phone })),
            ...(email ? [{ email }] : []),
          ],
        },
      })) ??
      (await prisma.guardian.create({
        data: {
          // Single public name fields are stored in both bilingual columns;
          // admissions staff can refine them when reviewing.
          fullNameEn: data.guardianName,
          fullNameAr: data.guardianName,
          phone: data.guardianPhone,
          email,
        },
      }));

    // Sequential, human-readable number: APP-<intake-year>-0001, -0002, …
    const prefix = `APP-${academicYear.name.slice(0, 4)}-`;
    let applicationNumber = "";
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const count = await prisma.application.count({
        where: { applicationNumber: { startsWith: prefix } },
      });
      const candidate = `${prefix}${String(count + 1 + attempt).padStart(4, "0")}`;
      const exists = await prisma.application.findUnique({
        where: { applicationNumber: candidate },
        select: { id: true },
      });
      if (!exists) {
        applicationNumber = candidate;
        break;
      }
    }
    if (!applicationNumber) return { status: "error", code: "unavailable" };

    const application = await prisma.application.create({
      data: {
        applicationNumber,
        applicantFullNameEn: data.studentName,
        applicantFullNameAr: data.studentName,
        dateOfBirth: dob,
        gender: data.gender,
        previousSchool: data.previousSchool || undefined,
        notes: data.notes || undefined,
        status: "SUBMITTED",
        desiredGradeId: grade.id,
        academicYearId: academicYear.id,
        guardianId: guardian.id,
      },
      select: { id: true, applicationNumber: true },
    });

    // --- Persist uploaded files + Document rows (compensate on failure) -----
    if (uploads.length > 0) {
      try {
        const stored = await saveApplicationDocuments(
          application.id,
          uploads.map((u) => u.file),
        );
        await prisma.document.createMany({
          data: stored.map((doc, i) => ({
            fileName: doc.fileName,
            fileUrl: doc.fileUrl,
            mimeType: doc.mimeType,
            sizeBytes: doc.sizeBytes,
            type: uploads[i]?.type ?? "OTHER",
            uploadedById: null, // public submission — no authenticated user
            applicationId: application.id,
          })),
        });
      } catch (error) {
        console.error("[apply] document persistence failed:", error);
        await prisma.application.delete({ where: { id: application.id } }).catch(() => undefined);
        return { status: "error", code: "unavailable" };
      }
    }

    // --- Confirmation email (best-effort; never fails the submission) -------
    let emailSent = false;
    let emailChannel: string | undefined;
    if (email && setting?.emailNotifications !== false) {
      try {
        const result = await sendApplicationConfirmation({
          to: email,
          lang: _lang,
          guardianName: data.guardianName,
          studentName: data.studentName,
          applicationNumber,
          gradeName: _lang === "ar" ? grade.nameAr : grade.nameEn,
          academicYearName: academicYear.name,
        });
        emailSent = result.delivered;
        emailChannel = result.channel;
      } catch (error) {
        console.error("[apply] confirmation email failed:", error);
      }
    }

    try {
      await writeAuditLog({
        action: "CREATE",
        entityType: "Application",
        entityId: application.id,
        newValues: {
          applicationNumber,
          source: "public-apply-wizard",
          documents: uploads.length,
          email: emailChannel ?? (email ? "failed" : "skipped-no-email"),
        },
      });
    } catch {
      // Audit failure must not fail a received application.
    }

    return {
      status: "success",
      applicationNumber,
      documentsCount: uploads.length,
      emailSent,
    };
  } catch (error) {
    console.error("[apply] submission failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
