import ExcelJS from "exceljs";
import type { Prisma } from "@prisma/client";
import type { Locale } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { isStudentStatus } from "@/lib/students";

/**
 * Student export: same filters as the list page, one row per student.
 * Column order MUST stay aligned with dict.students.module.exportColumns
 * and with the importer's header aliases.
 */
export const EXPORT_COLUMN_KEYS = [
  "studentCode",
  "fullNameAr",
  "fullNameEn",
  "gender",
  "dateOfBirth",
  "status",
  "grade",
  "className",
  "academicYear",
  "primaryGuardian",
  "guardianPhone",
  "guardianEmail",
  "studentEmail",
  "studentPhone",
  "address",
] as const;

export type ExportColumnKey = (typeof EXPORT_COLUMN_KEYS)[number];

export interface StudentExportFilters {
  q?: string;
  status?: string;
  classId?: string;
  gradeId?: string;
}

type ExportRow = Record<ExportColumnKey, string>;

export async function fetchStudentExportRows(
  lang: Locale,
  filters: StudentExportFilters,
): Promise<ExportRow[]> {
  const where: Prisma.StudentWhereInput = { deletedAt: null };
  if (filters.q?.trim()) {
    const q = filters.q.trim();
    where.OR = [
      { fullNameEn: { contains: q, mode: "insensitive" } },
      { fullNameAr: { contains: q, mode: "insensitive" } },
      { studentCode: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
    ];
  }
  if (filters.status && isStudentStatus(filters.status)) where.status = filters.status;
  if (filters.classId) where.classId = filters.classId;
  if (filters.gradeId) where.class = { is: { gradeId: filters.gradeId } };

  const students = await prisma.student.findMany({
    where,
    orderBy: { studentCode: "asc" },
    take: 10000,
    include: {
      class: { include: { grade: true, academicYear: true } },
      guardianLinks: { where: { isPrimary: true }, include: { guardian: true }, take: 1 },
    },
  });

  return students.map((s) => {
    const guardian = s.guardianLinks[0]?.guardian;
    return {
      studentCode: s.studentCode,
      fullNameAr: s.fullNameAr,
      fullNameEn: s.fullNameEn,
      gender: s.gender,
      dateOfBirth: s.dateOfBirth.toISOString().slice(0, 10),
      status: s.status,
      grade: s.class ? (lang === "ar" ? s.class.grade.nameAr : s.class.grade.nameEn) : "",
      className: s.class?.name ?? "",
      academicYear: s.class?.academicYear.name ?? "",
      primaryGuardian: guardian ? (lang === "ar" ? guardian.fullNameAr : guardian.fullNameEn) : "",
      guardianPhone: guardian?.phone ?? "",
      guardianEmail: guardian?.email ?? "",
      studentEmail: s.email ?? "",
      studentPhone: s.phone ?? "",
      address: s.address ?? "",
    };
  });
}

function escapeCsvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

export function buildCsv(headers: string[], rows: ExportRow[]): string {
  const lines = [
    headers.join(","),
    ...rows.map((row) =>
      EXPORT_COLUMN_KEYS.map((key) => escapeCsvCell(row[key] ?? "")).join(","),
    ),
  ];
  // BOM so Excel opens Arabic text correctly.
  return `\uFEFF${lines.join("\r\n")}`;
}

export async function buildXlsx(headers: string[], rows: ExportRow[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Al-Noor Modern School";
  const sheet = workbook.addWorksheet("Students", {
    views: [{ state: "frozen", ySplit: 1, rightToLeft: true }],
  });
  sheet.columns = EXPORT_COLUMN_KEYS.map((key, i) => ({
    key,
    header: headers[i] ?? key,
    width: Math.max(16, (headers[i]?.length ?? 10) + 4),
  }));

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
  headerRow.alignment = { vertical: "middle", wrapText: true };
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: EXPORT_COLUMN_KEYS.length },
  };

  for (const row of rows) {
    sheet.addRow({ ...row });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer as unknown as ArrayBuffer);
}
