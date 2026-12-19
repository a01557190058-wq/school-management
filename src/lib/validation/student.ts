import { z } from "zod";
import { ageAt } from "@/lib/validation/application";

/** Shared staff-side student validation (client form + server actions). */

export const STUDENT_STATUSES = [
  "ACTIVE",
  "SUSPENDED",
  "ON_LEAVE",
  "GRADUATED",
  "WITHDRAWN",
] as const;
export type StudentStatusValue = (typeof STUDENT_STATUSES)[number];

export const GUARDIAN_RELATIONSHIPS = ["FATHER", "MOTHER", "GUARDIAN", "OTHER"] as const;
export type GuardianRelationshipValue = (typeof GUARDIAN_RELATIONSHIPS)[number];

const optionalEmail = z
  .string()
  .trim()
  .max(140)
  .default("")
  .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "email");

const optionalPhone = z
  .string()
  .trim()
  .max(24)
  .default("")
  .refine((v) => v === "" || /^\+?[0-9\s().-]+$/.test(v), "phone");

export const studentFormSchema = z.object({
  studentCode: z
    .string()
    .trim()
    .max(24)
    .regex(/^[A-Za-z0-9-]*$/, "code")
    .default(""),
  fullNameEn: z.string().trim().min(2).max(80),
  fullNameAr: z.string().trim().min(2).max(80),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const dob = new Date(`${value}T00:00:00.000Z`);
      if (Number.isNaN(dob.getTime())) return false;
      const age = ageAt(dob);
      return age >= 3 && age <= 25;
    }, "age"),
  gender: z.enum(["MALE", "FEMALE"]),
  status: z.enum(STUDENT_STATUSES).default("ACTIVE"),
  email: optionalEmail,
  phone: optionalPhone,
  address: z.string().trim().max(200).default(""),
  classId: z.string().trim().max(40).default(""),
});

export const guardianLinkSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("existing"),
    guardianId: z.string().min(1),
    relationship: z.enum(GUARDIAN_RELATIONSHIPS),
    isPrimary: z.boolean(),
  }),
  z.object({
    mode: z.literal("new"),
    fullNameEn: z.string().trim().min(2).max(80),
    fullNameAr: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(8).max(24).regex(/^\+?[0-9\s().-]+$/, "phone"),
    email: optionalEmail,
    relationship: z.enum(GUARDIAN_RELATIONSHIPS),
    isPrimary: z.boolean(),
  }),
]);

export const guardianLinksSchema = z.array(guardianLinkSchema).max(5);

export type StudentFormInput = z.infer<typeof studentFormSchema>;
export type GuardianLinkInput = z.infer<typeof guardianLinkSchema>;
