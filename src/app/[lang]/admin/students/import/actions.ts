"use server";

/**
 * Staff Excel/CSV student import.
 * - Parses .csv (PapaParse) and .xlsx (ExcelJS) server-side into row arrays.
 * - Maps headers by alias (English export headers, Arabic export headers,
 *   plus common synonyms), so an exported file can be re-imported.
 * - Upserts by studentCode (blank codes are generated), links the primary
 *   guardian when guardian columns are present, assigns classes when
 *   grade/class/year columns match, and audits every created/updated row.
 * - Per-row failures are collected and returned; good rows still import.
 */
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { nextStudentCode } from "@/lib/students";
import { phoneVariants } from "@/lib/phone";
import { ageAt } from "@/lib/validation/application";
import { STUDENT_STATUSES } from "@/lib/validation/student";
import { EXPORT_COLUMN_KEYS, type ExportColumnKey } from "@/lib/students-export";
import enDict from "@/i18n/dictionaries/en.json";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import arDict from "@/i18n/dictionaries/ar.json";

export interface ImportRowError {
  row: number;
  message: string;
}

export type ImportState =
  | { status: "idle" }
  | { status: "error"; code: "validation" | "unauthorized" | "unavailable" }
  | {
      status: "success";
      total: number;
      created: number;
      updated: number;
      failed: number;
      errors: ImportRowError[];
    };

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

// --- Header aliasing ---------------------------------------------------------
function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_()-]+/g, "");
}

const HEADER_ALIASES = new Map<string, ExportColumnKey>();
for (const [index, key] of EXPORT_COLUMN_KEYS.entries()) {
  HEADER_ALIASES.set(normalizeHeader(enDict.students.module.exportColumns[index]), key);
  HEADER_ALIASES.set(normalizeHeader(arDict.students.module.exportColumns[index]), key);
}
for (const [alias, key] of [
  ["studentcode", "studentCode"],
  ["code", "studentCode"],
  ["fullnamearabic", "fullNameAr"],
  ["arabicname", "fullNameAr"],
  ["fullnameenglish", "fullNameEn"],
  ["englishname", "fullNameEn"],
  ["name", "fullNameEn"],
  ["studentname", "fullNameEn"],
  ["dateofbirth", "dateOfBirth"],
  ["dob", "dateOfBirth"],
  ["birthdate", "dateOfBirth"],
  ["gender", "gender"],
  ["status", "status"],
  ["grade", "grade"],
  ["gradelevel", "grade"],
  ["class", "className"],
  ["classname", "className"],
  ["academicyear", "academicYear"],
  ["year", "academicYear"],
  ["primaryguardian", "primaryGuardian"],
  ["guardianname", "primaryGuardian"],
  ["parentname", "primaryGuardian"],
  ["guardianphone", "guardianPhone"],
  ["parentphone", "guardianPhone"],
  ["guardianemail", "guardianEmail"],
  ["parentemail", "guardianEmail"],
  ["studentemail", "studentEmail"],
  ["email", "studentEmail"],
  ["studentphone", "studentPhone"],
  ["phone", "studentPhone"],
  ["address", "address"],
] as Array<[string, ExportColumnKey]>) {
  HEADER_ALIASES.set(normalizeHeader(alias), key);
}

// --- Row schema ----------------------------------------------------------------
function mapGender(value: unknown): string {
  const v = String(value ?? "").trim();
  if (/^(male|m|ذكر)$/i.test(v)) return "MALE";
  if (/^(female|f|أنثى|انثى)$/i.test(v)) return "FEMALE";
  return v;
}

const STATUS_BY_LABEL: Record<string, string> = {
  ACTIVE: "ACTIVE",
  نشط: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  موقوف: "SUSPENDED",
  ON_LEAVE: "ON_LEAVE",
  "في إجازة": "ON_LEAVE",
  GRADUATED: "GRADUATED",
  متخرج: "GRADUATED",
  متخرّج: "GRADUATED",
  WITHDRAWN: "WITHDRAWN",
  منسحب: "WITHDRAWN",
};

/** Accepts a level number ("5"), "Grade 5", or a localized grade name (export format). */
function mapGrade(value: unknown): number | undefined {
  const text = String(value ?? "").trim();
  if (text === "") return undefined;
  if (/^\d+(\.\d+)?$/.test(text)) return Number(text);
  const gradeMatch = text.match(/grade\s*(\d+)/i);
  if (gradeMatch) return Number(gradeMatch[1]);
  const arIndex = arDict.apply.form.gradeNames.indexOf(text);
  if (arIndex >= 0) return arIndex + 1;
  const enIndex = enDict.apply.form.gradeNames.indexOf(text);
  if (enIndex >= 0) return enIndex + 1;
  return Number.NaN;
}

function mapStatus(value: unknown): string {
  const v = String(value ?? "").trim();
  return STATUS_BY_LABEL[v] ?? STATUS_BY_LABEL[v.toUpperCase()] ?? v;
}

function toDateInput(value: unknown): string {
  if (value instanceof Date) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  const text = String(value ?? "").trim();
  const parsed = new Date(text);
  if (/^\d{4}-\d{2}-\d{2}/.test(text) && !Number.isNaN(parsed.getTime())) return text.slice(0, 10);
  return text;
}

const importRowSchema = z.object({
  studentCode: z.string().trim().max(24).regex(/^[A-Za-z0-9-]*$/).default(""),
  fullNameAr: z.string().trim().max(80).default(""),
  fullNameEn: z.string().trim().max(80).default(""),
  gender: z.preprocess(mapGender, z.enum(["MALE", "FEMALE"])),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const dob = new Date(`${value}T00:00:00.000Z`);
      if (Number.isNaN(dob.getTime())) return false;
      const age = ageAt(dob);
      return age >= 3 && age <= 25;
    }),
  status: z
    .preprocess(
      (v) => (String(v ?? "").trim() === "" ? "ACTIVE" : mapStatus(v)),
      z.enum(STUDENT_STATUSES),
    ),
  grade: z.preprocess(mapGrade, z.number().int().min(1).max(12).optional()),
  className: z.string().trim().max(20).default(""),
  academicYear: z.string().trim().max(20).default(""),
  primaryGuardian: z.string().trim().max(80).default(""),
  guardianPhone: z.string().trim().max(24).default(""),
  guardianEmail: z
    .string()
    .trim()
    .max(140)
    .default("")
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)),
  studentEmail: z
    .string()
    .trim()
    .max(140)
    .default("")
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)),
  studentPhone: z.string().trim().max(24).default(""),
  address: z.string().trim().max(200).default(""),
});

// --- File parsing ---------------------------------------------------------------
type CellMatrix = unknown[][];

async function parseCsv(buffer: Buffer): Promise<CellMatrix> {
  const text = buffer.toString("utf-8").replace(/^\uFEFF/, "");
  const parsed = Papa.parse<unknown[]>(text, { header: false, skipEmptyLines: true });
  if (parsed.errors.length > 0 && parsed.data.length === 0) throw new Error("csv-parse");
  return parsed.data;
}

async function parseXlsx(buffer: Buffer): Promise<CellMatrix> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error("no-sheet");
  const rows: CellMatrix = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values = row.values as unknown[];
    rows.push(values.slice(1));
  });
  return rows;
}

function cellText(value: unknown): string {
  if (value instanceof Date) return toDateInput(value);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (Array.isArray(obj.richText)) {
      return (obj.richText as Array<{ text?: unknown }>).map((part) => String(part.text ?? "")).join("");
    }
    if ("text" in obj) return String(obj.text ?? "");
    if ("result" in obj) return String(obj.result ?? "");
  }
  return value === null || value === undefined ? "" : String(value);
}

// --- Main action ------------------------------------------------------------------
export async function importStudents(
  _lang: Locale,
  _prevState: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const user = await getCurrentUser();
  if (!hasPermission(user, "students:import")) {
    return { status: "error", code: "unauthorized" };
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_IMPORT_BYTES) {
    return { status: "error", code: "validation" };
  }
  const fileName = file.name.toLowerCase();
  const isCsv = fileName.endsWith(".csv");
  const isXlsx = fileName.endsWith(".xlsx");
  if (!isCsv && !isXlsx) return { status: "error", code: "validation" };

  let matrix: CellMatrix;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    matrix = isCsv ? await parseCsv(buffer) : await parseXlsx(buffer);
  } catch {
    return { status: "error", code: "validation" };
  }
  if (matrix.length < 2 || matrix.length > 2001) return { status: "error", code: "validation" };

  const headerRow = matrix[0] ?? [];
  const columnIndex = new Map<ExportColumnKey, number>();
  headerRow.forEach((header, index) => {
    const key = HEADER_ALIASES.get(normalizeHeader(header));
    if (key && !columnIndex.has(key)) columnIndex.set(key, index);
  });
  if (!columnIndex.has("dateOfBirth") || !columnIndex.has("gender")) {
    return { status: "error", code: "validation" };
  }

  const errors: ImportRowError[] = [];
  let created = 0;
  let updated = 0;

  try {
    const [classes, currentYear] = await Promise.all([
      prisma.class.findMany({
        include: { grade: true, academicYear: true },
        take: 300,
      }),
      prisma.academicYear.findFirst({ where: { isCurrent: true }, select: { name: true } }),
    ]);

    const findClass = (grade: number | undefined, className: string, yearName: string) => {
      const wantedName = className.trim().toLowerCase();
      return classes.find((c) => {
        if (wantedName && c.name.toLowerCase() !== wantedName) return false;
        if (grade !== undefined && c.grade.level !== grade) return false;
        if (yearName && c.academicYear.name !== yearName) return false;
        return Boolean(wantedName || grade !== undefined);
      });
    };

    const seenCodes = new Set<string>();
    const dataRows = matrix.slice(1);

    for (const [offset, rawRow] of dataRows.entries()) {
      const sheetRow = offset + 2;
      try {
        const record: Record<string, unknown> = {};
        for (const [key, index] of columnIndex) {
          const cell = rawRow[index];
          record[key] = cell instanceof Date ? cell : cellText(cell);
        }
        // Raw Date cells (Excel) need date conversion before schema regex.
        if (record.dateOfBirth !== undefined) record.dateOfBirth = toDateInput(record.dateOfBirth);

        const parsed = importRowSchema.safeParse(record);
        if (!parsed.success) {
          throw new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
        }
        const row = parsed.data;
        const nameAr = row.fullNameAr || row.fullNameEn;
        const nameEn = row.fullNameEn || row.fullNameAr;
        if (nameAr.length < 2) throw new Error("missing student name");

        const code = row.studentCode.toUpperCase();
        if (code) {
          if (seenCodes.has(code)) throw new Error(`duplicate code in file: ${code}`);
          seenCodes.add(code);
        }

        const wantsClass = row.className.trim() !== "" || row.grade !== undefined;
        const klass = wantsClass ? findClass(row.grade, row.className, row.academicYear) : undefined;
        if (wantsClass && !klass) throw new Error("class not found for grade/class/year");

        const existing = code
          ? await prisma.student.findUnique({
              where: { studentCode: code },
              select: { id: true, fullNameAr: true, fullNameEn: true, deletedAt: true },
            })
          : null;
        if (existing?.deletedAt) throw new Error("code belongs to a deleted student");

        const wantsGuardian = row.guardianPhone.trim() !== "" || row.primaryGuardian.trim() !== "";

        await prisma.$transaction(async (tx) => {
          let studentId: string;
          let finalCode: string;
          const core = {
            fullNameEn: existing ? nameEn || existing.fullNameEn : nameEn,
            fullNameAr: existing ? nameAr || existing.fullNameAr : nameAr,
            dateOfBirth: new Date(`${row.dateOfBirth}T00:00:00.000Z`),
            gender: row.gender,
            status: row.status,
            email: row.studentEmail || null,
            phone: row.studentPhone || null,
            address: row.address || null,
            classId: klass?.id ?? null,
          };

          if (existing) {
            const updatedRow = await tx.student.update({
              where: { id: existing.id },
              data: wantsClass ? core : { ...core, classId: undefined },
              select: { id: true, studentCode: true },
            });
            studentId = updatedRow.id;
            finalCode = updatedRow.studentCode;
          } else {
            finalCode =
              code ||
              (await nextStudentCode(
                (klass?.academicYear.name ?? row.academicYear ?? currentYear?.name ?? "2026-2027").slice(0, 4),
              ));
            const createdRow = await tx.student.create({
              data: { studentCode: finalCode, ...core },
              select: { id: true, studentCode: true },
            });
            studentId = createdRow.id;
          }

          if (wantsGuardian) {
            if (!row.guardianPhone.trim()) throw new Error("guardian phone required");
            const guardian =
              (await tx.guardian.findFirst({
                where: {
                  OR: [
                    ...phoneVariants(row.guardianPhone).map((phone) => ({ phone })),
                    ...(row.guardianEmail ? [{ email: row.guardianEmail }] : []),
                  ],
                },
                select: { id: true },
              })) ??
              (await tx.guardian.create({
                data: {
                  fullNameEn: row.primaryGuardian || nameEn,
                  fullNameAr: row.primaryGuardian || nameAr,
                  phone: row.guardianPhone,
                  email: row.guardianEmail || undefined,
                },
                select: { id: true },
              }));

            await tx.studentGuardian.updateMany({
              where: { studentId },
              data: { isPrimary: false },
            });
            await tx.studentGuardian.upsert({
              where: { studentId_guardianId: { studentId, guardianId: guardian.id } },
              update: { isPrimary: true, relationship: "GUARDIAN" },
              create: { studentId, guardianId: guardian.id, relationship: "GUARDIAN", isPrimary: true },
            });
          }

          await writeAuditLog(
            {
              actorId: user!.id,
              action: existing ? "UPDATE" : "CREATE",
              entityType: "Student",
              entityId: studentId,
              newValues: { studentCode: finalCode, source: "import", sheetRow },
            },
            tx,
          );
        });

        if (existing) updated += 1;
        else created += 1;
      } catch (error) {
        errors.push({
          row: sheetRow,
          message: error instanceof Error ? error.message.slice(0, 200) : "failed",
        });
      }
    }

    return {
      status: "success",
      total: dataRows.length,
      created,
      updated,
      failed: errors.length,
      errors: errors.slice(0, 50),
    };
  } catch (error) {
    console.error("[students-import] failed:", error);
    return { status: "error", code: "unavailable" };
  }
}
