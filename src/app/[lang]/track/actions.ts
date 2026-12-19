"use server";

/**
 * Public application-status lookup by application number + guardian phone.
 * The pair acts as a shared secret: a wrong phone returns the same generic
 * "not found" as a wrong number, so neither can be probed independently.
 * Only minimal, public-safe fields are returned.
 */
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { phonesMatch } from "@/lib/phone";
import { clientIpFromHeaders, rateLimit } from "@/lib/rate-limit";

export interface TrackedApplication {
  applicationNumber: string;
  studentName: string;
  status: string;
  desiredGradeName: string;
  academicYearName: string;
  submittedAt: string;
  documents: Array<{ fileName: string; type: string }>;
}

export type TrackFormState =
  | { status: "idle" }
  | { status: "error"; code: "validation" | "rate-limited" }
  | { status: "notfound" }
  | { status: "found"; application: TrackedApplication };

const trackSchema = z.object({
  applicationNumber: z.string().trim().min(5).max(32),
  phone: z.string().trim().min(8).max(24),
});

export async function trackApplication(
  lang: Locale,
  _prevState: TrackFormState,
  formData: FormData,
): Promise<TrackFormState> {
  const ip = await clientIpFromHeaders();
  if (!rateLimit(`track:${ip}`, 10, 15 * 60 * 1000).allowed) {
    return { status: "error", code: "rate-limited" };
  }

  const parsed = trackSchema.safeParse({
    applicationNumber: formData.get("applicationNumber"),
    phone: formData.get("phone"),
  });
  if (!parsed.success) return { status: "error", code: "validation" };

  try {
    const application = await prisma.application.findUnique({
      where: { applicationNumber: parsed.data.applicationNumber.toUpperCase() },
      include: {
        guardian: { select: { phone: true } },
        desiredGrade: { select: { nameEn: true, nameAr: true } },
        academicYear: { select: { name: true } },
        documents: { select: { fileName: true, type: true }, orderBy: { createdAt: "asc" } },
      },
    });

    if (!application?.guardian || !phonesMatch(application.guardian.phone, parsed.data.phone)) {
      return { status: "notfound" };
    }

    return {
      status: "found",
      application: {
        applicationNumber: application.applicationNumber,
        studentName: lang === "ar" ? application.applicantFullNameAr : application.applicantFullNameEn,
        status: application.status,
        desiredGradeName: lang === "ar" ? application.desiredGrade.nameAr : application.desiredGrade.nameEn,
        academicYearName: application.academicYear.name,
        submittedAt: application.submittedAt.toISOString(),
        documents: application.documents.map((d) => ({ fileName: d.fileName, type: d.type })),
      },
    };
  } catch (error) {
    console.error("[track] lookup failed:", error);
    return { status: "notfound" };
  }
}
