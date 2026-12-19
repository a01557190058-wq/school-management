import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { STUDENT_STATUSES, type StudentStatusValue } from "@/lib/validation/student";

/**
 * Server-side data helpers for the Student Management module.
 * All student queries exclude soft-deleted rows unless `trash` is requested.
 */

export interface ClassOption {
  id: string;
  name: string;
  room: string | null;
  gradeId: string;
  gradeLevel: number;
  gradeNameEn: string;
  gradeNameAr: string;
  yearName: string;
}

export interface GuardianOption {
  id: string;
  fullNameEn: string;
  fullNameAr: string;
  phone: string;
  email: string | null;
}

export interface StudentListItem {
  id: string;
  studentCode: string;
  fullNameEn: string;
  fullNameAr: string;
  dateOfBirth: string;
  gender: string;
  status: string;
  email: string | null;
  phone: string | null;
  deletedAt: string | null;
  class: { id: string; name: string; gradeNameEn: string; gradeNameAr: string; yearName: string } | null;
  primaryGuardian: { fullNameEn: string; fullNameAr: string; phone: string } | null;
}

export interface StudentListFilters {
  q?: string;
  status?: string;
  classId?: string;
  gradeId?: string;
  trash?: boolean;
  page?: number;
  pageSize?: number;
}

export function isStudentStatus(value: string): value is StudentStatusValue {
  return (STUDENT_STATUSES as readonly string[]).includes(value);
}

/** Next sequential code for a year prefix, e.g. STU-2026-0007. */
export async function nextStudentCode(yearStart: string): Promise<string> {
  const prefix = `STU-${yearStart}-`;
  const count = await prisma.student.count({ where: { studentCode: { startsWith: prefix } } });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

export async function getStudentFormOptions() {
  const [classes, guardians, currentYear] = await Promise.all([
    prisma.class.findMany({
      include: { grade: true, academicYear: true },
      orderBy: [{ academicYear: { isCurrent: "desc" } }, { grade: { level: "asc" } }, { name: "asc" }],
      take: 300,
    }),
    prisma.guardian.findMany({
      select: { id: true, fullNameEn: true, fullNameAr: true, phone: true, email: true },
      orderBy: { fullNameEn: "asc" },
      take: 300,
    }),
    prisma.academicYear.findFirst({ where: { isCurrent: true }, select: { name: true } }),
  ]);

  const classOptions: ClassOption[] = classes.map((c) => ({
    id: c.id,
    name: c.name,
    room: c.room,
    gradeId: c.gradeId,
    gradeLevel: c.grade.level,
    gradeNameEn: c.grade.nameEn,
    gradeNameAr: c.grade.nameAr,
    yearName: c.academicYear.name,
  }));

  const suggestedCode = await nextStudentCode((currentYear?.name ?? "2026-2027").slice(0, 4));

  return { classes: classOptions, guardians, suggestedCode };
}

export async function getGradesForFilter() {
  return prisma.grade.findMany({
    select: { id: true, level: true, nameEn: true, nameAr: true },
    orderBy: { level: "asc" },
  });
}

export async function getStudentList(filters: StudentListFilters) {
  const page = Math.max(filters.page ?? 1, 1);
  const pageSize = Math.min(Math.max(filters.pageSize ?? 10, 1), 100);

  const where: Prisma.StudentWhereInput = {
    deletedAt: filters.trash ? { not: null } : null,
  };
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

  const [total, rows] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      orderBy: { studentCode: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        class: { include: { grade: true, academicYear: true } },
        guardianLinks: {
          where: { isPrimary: true },
          include: { guardian: true },
          take: 1,
        },
      },
    }),
  ]);

  const students: StudentListItem[] = rows.map((s) => ({
    id: s.id,
    studentCode: s.studentCode,
    fullNameEn: s.fullNameEn,
    fullNameAr: s.fullNameAr,
    dateOfBirth: s.dateOfBirth.toISOString().slice(0, 10),
    gender: s.gender,
    status: s.status,
    email: s.email,
    phone: s.phone,
    deletedAt: s.deletedAt?.toISOString() ?? null,
    class: s.class
      ? {
          id: s.class.id,
          name: s.class.name,
          gradeNameEn: s.class.grade.nameEn,
          gradeNameAr: s.class.grade.nameAr,
          yearName: s.class.academicYear.name,
        }
      : null,
    primaryGuardian: s.guardianLinks[0]
      ? {
          fullNameEn: s.guardianLinks[0].guardian.fullNameEn,
          fullNameAr: s.guardianLinks[0].guardian.fullNameAr,
          phone: s.guardianLinks[0].guardian.phone,
        }
      : null,
  }));

  return {
    students,
    total,
    page,
    pageSize,
    totalPages: Math.max(Math.ceil(total / pageSize), 1),
  };
}

export const studentProfileInclude = {
  class: {
    include: {
      grade: true,
      academicYear: true,
      homeroomTeacher: { select: { fullName: true, email: true } },
    },
  },
  guardianLinks: {
    include: { guardian: true },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
  },
  documents: { orderBy: { createdAt: "desc" as const } },
  application: {
    include: {
      desiredGrade: true,
      academicYear: true,
      guardian: true,
      documents: { orderBy: { createdAt: "desc" as const } },
    },
  },
  user: { select: { fullName: true, email: true, role: true } },
} satisfies Prisma.StudentInclude;

export async function getStudentProfile(id: string) {
  return prisma.student.findUnique({ where: { id }, include: studentProfileInclude });
}
