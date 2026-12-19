"use server";

import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export type SettingsSaveState =
  | { status: "success" }
  | { status: "error"; code: "validation" | "unauthorized" | "unavailable" };

const settingsSchema = z.object({
  admissionsOpen: z.boolean().default(false),
  applicationDeadline: z.string().trim().default(""),
  supportEmail: z
    .string()
    .trim()
    .max(140)
    .default("")
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)),
  supportPhone: z.string().trim().max(24).default(""),
  emailNotifications: z.boolean().default(false),
});

export async function updateSchoolSettings(
  _lang: Locale,
  formData: FormData,
): Promise<SettingsSaveState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "settings:manage")) return { status: "error", code: "unauthorized" };

  const parsed = settingsSchema.safeParse({
    admissionsOpen: formData.get("admissionsOpen") === "on",
    applicationDeadline: formData.get("applicationDeadline") ?? "",
    supportEmail: formData.get("supportEmail") ?? "",
    supportPhone: formData.get("supportPhone") ?? "",
    emailNotifications: formData.get("emailNotifications") === "on",
  });
  if (!parsed.success) return { status: "error", code: "validation" };
  const data = parsed.data;

  const deadline = data.applicationDeadline ? new Date(data.applicationDeadline) : null;
  if (data.applicationDeadline && (deadline === null || Number.isNaN(deadline.getTime()))) {
    return { status: "error", code: "validation" };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const before = await tx.schoolSetting.findUnique({ where: { singletonKey: "default" } });
      const row = await tx.schoolSetting.upsert({
        where: { singletonKey: "default" },
        update: {
          admissionsOpen: data.admissionsOpen,
          applicationDeadline: deadline,
          supportEmail: data.supportEmail || null,
          supportPhone: data.supportPhone || null,
          emailNotifications: data.emailNotifications,
          updatedById: user!.id,
        },
        create: {
          singletonKey: "default",
          admissionsOpen: data.admissionsOpen,
          applicationDeadline: deadline,
          supportEmail: data.supportEmail || null,
          supportPhone: data.supportPhone || null,
          emailNotifications: data.emailNotifications,
          updatedById: user!.id,
        },
      });
      await writeAuditLog(
        {
          actorId: user!.id,
          action: "UPDATE",
          entityType: "SchoolSetting",
          entityId: row.id,
          oldValues: before
            ? {
                admissionsOpen: before.admissionsOpen,
                emailNotifications: before.emailNotifications,
                supportEmail: before.supportEmail,
              }
            : undefined,
          newValues: {
            admissionsOpen: data.admissionsOpen,
            emailNotifications: data.emailNotifications,
            supportEmail: data.supportEmail || null,
            applicationDeadline: deadline?.toISOString() ?? null,
          },
        },
        tx,
      );
    });
    return { status: "success" };
  } catch (error) {
    console.error("[settings] update failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
