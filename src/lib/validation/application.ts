import { z } from "zod";

/**
 * Shared admission validation — used by the wizard (per-step, in the browser)
 * and by the Server Action (full parse, on the server). Never trust the
 * client copy: the server re-validates everything here.
 */

export const DOCUMENT_TYPES = [
  "BIRTH_CERTIFICATE",
  "NATIONAL_ID",
  "PHOTO",
  "TRANSCRIPT",
  "MEDICAL_RECORD",
  "OTHER",
] as const;
export type DocumentTypeValue = (typeof DOCUMENT_TYPES)[number];

export const MAX_DOCUMENTS = 5;
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB per file
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

const phoneSchema = z
  .string()
  .trim()
  .min(8)
  .max(24)
  .regex(/^\+?[0-9\s().-]+$/, "invalid phone");

export function ageAt(date: Date): number {
  const now = new Date();
  let age = now.getFullYear() - date.getFullYear();
  const monthDiff = now.getMonth() - date.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < date.getDate())) age -= 1;
  return age;
}

export const studentInfoSchema = z.object({
  studentName: z.string().trim().min(3).max(80),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const dob = new Date(`${value}T00:00:00.000Z`);
      if (Number.isNaN(dob.getTime())) return false;
      const age = ageAt(dob);
      return age >= 3 && age <= 20;
    }, "age"),
  gender: z.enum(["MALE", "FEMALE"]),
  gradeLevel: z.coerce.number().int().min(1).max(12),
  previousSchool: z.string().trim().max(80).default(""),
});

export const guardianInfoSchema = z.object({
  guardianName: z.string().trim().min(3).max(80),
  guardianPhone: phoneSchema,
  guardianEmail: z
    .string()
    .trim()
    .max(120)
    .default("")
    .refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "email"),
  notes: z.string().trim().max(500).default(""),
});

/** Full submission (student + guardian). Files are validated separately. */
export const applicationInfoSchema = studentInfoSchema.merge(guardianInfoSchema);

export type StudentInfoInput = z.infer<typeof studentInfoSchema>;
export type GuardianInfoInput = z.infer<typeof guardianInfoSchema>;
export type ApplicationInfoInput = z.infer<typeof applicationInfoSchema>;

/** Validate one uploaded file's metadata. Returns an error code or null. */
export function validateDocumentFile(
  file: { name: string; size: number; type: string },
): "too-many" | "too-large" | "invalid-type" | null {
  if (file.size > MAX_DOCUMENT_BYTES) return "too-large";
  if (!(ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "invalid-type";
  }
  return null;
}
