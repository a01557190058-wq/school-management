/**
 * Seed data — idempotent: safe to run repeatedly (`npm run db:seed`).
 *
 * Rows are upserted by their natural unique keys (User.email, Grade.level,
 * Class[year+grade+name], Guardian.phone, Student.studentCode,
 * Application.applicationNumber, StudentGuardian composite id).
 * Document/Announcement/AuditLog have no natural unique key, so they are
 * refreshed/guarded explicitly below.
 *
 * Demo passwords (dev only — change/disable before any real deployment):
 *   admin@school.local     ADMIN     School123!
 *   teacher@school.local   TEACHER   School123!
 *   guardian@school.local  GUARDIAN  School123!
 *   student@school.local   STUDENT   School123!
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "School123!";

const GRADES = [
  { level: 1, nameEn: "Grade 1", nameAr: "الصف الأول", stage: "ELEMENTARY" },
  { level: 2, nameEn: "Grade 2", nameAr: "الصف الثاني", stage: "ELEMENTARY" },
  { level: 3, nameEn: "Grade 3", nameAr: "الصف الثالث", stage: "ELEMENTARY" },
  { level: 4, nameEn: "Grade 4", nameAr: "الصف الرابع", stage: "ELEMENTARY" },
  { level: 5, nameEn: "Grade 5", nameAr: "الصف الخامس", stage: "ELEMENTARY" },
  { level: 6, nameEn: "Grade 6", nameAr: "الصف السادس", stage: "ELEMENTARY" },
  { level: 7, nameEn: "Grade 7", nameAr: "الصف السابع", stage: "MIDDLE" },
  { level: 8, nameEn: "Grade 8", nameAr: "الصف الثامن", stage: "MIDDLE" },
  { level: 9, nameEn: "Grade 9", nameAr: "الصف التاسع", stage: "MIDDLE" },
  { level: 10, nameEn: "Grade 10", nameAr: "الصف العاشر", stage: "SECONDARY" },
  { level: 11, nameEn: "Grade 11", nameAr: "الصف الحادي عشر", stage: "SECONDARY" },
  { level: 12, nameEn: "Grade 12", nameAr: "الصف الثاني عشر", stage: "SECONDARY" },
] as const;

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // --- Academic years -------------------------------------------------------
  const previousYear = await prisma.academicYear.upsert({
    where: { name: "2025-2026" },
    update: { status: "COMPLETED", isCurrent: false },
    create: {
      name: "2025-2026",
      startsAt: new Date("2025-09-01T00:00:00.000Z"),
      endsAt: new Date("2026-06-30T00:00:00.000Z"),
      status: "COMPLETED",
      isCurrent: false,
    },
  });

  const currentYear = await prisma.academicYear.upsert({
    where: { name: "2026-2027" },
    update: { status: "ACTIVE", isCurrent: true },
    create: {
      name: "2026-2027",
      startsAt: new Date("2026-09-01T00:00:00.000Z"),
      endsAt: new Date("2027-06-30T00:00:00.000Z"),
      status: "ACTIVE",
      isCurrent: true,
    },
  });
  void previousYear;

  // Upcoming intake year targeted by the public admissions form.
  await prisma.academicYear.upsert({
    where: { name: "2027-2028" },
    update: { status: "UPCOMING", isCurrent: false },
    create: {
      name: "2027-2028",
      startsAt: new Date("2027-09-01T00:00:00.000Z"),
      endsAt: new Date("2028-06-30T00:00:00.000Z"),
      status: "UPCOMING",
      isCurrent: false,
    },
  });

  // --- School settings (singleton) -------------------------------------------
  await prisma.schoolSetting.upsert({
    where: { singletonKey: "default" },
    update: {},
    create: {
      singletonKey: "default",
      admissionsOpen: true,
      applicationDeadline: new Date("2027-07-31T00:00:00.000Z"),
      supportEmail: "info@alnoor.edu.eg",
      supportPhone: "+20 100 000 0000",
      emailNotifications: true,
    },
  });

  // --- Grades 1..12 ---------------------------------------------------------
  const gradesByLevel = new Map<number, string>();
  for (const grade of GRADES) {
    const row = await prisma.grade.upsert({
      where: { level: grade.level },
      update: { nameEn: grade.nameEn, nameAr: grade.nameAr, stage: grade.stage },
      create: { level: grade.level, nameEn: grade.nameEn, nameAr: grade.nameAr, stage: grade.stage },
    });
    gradesByLevel.set(grade.level, row.id);
  }
  const gradeId = (level: number) => {
    const id = gradesByLevel.get(level);
    if (!id) throw new Error(`Missing grade ${level}`);
    return id;
  };

  // --- Users (one per role) -------------------------------------------------
  const user = (data: {
    email: string;
    role: "ADMIN" | "TEACHER" | "GUARDIAN" | "STUDENT";
    fullName: string;
    phone?: string;
    locale?: "AR" | "EN";
  }) =>
    prisma.user.upsert({
      where: { email: data.email },
      update: { role: data.role, fullName: data.fullName, phone: data.phone, locale: data.locale },
      create: { ...data, passwordHash },
    });

  const admin = await user({
    email: "admin@school.local",
    role: "ADMIN",
    fullName: "System Administrator",
    phone: "+20 100 000 0000",
    locale: "EN",
  });
  const teacher = await user({
    email: "teacher@school.local",
    role: "TEACHER",
    fullName: "Layla Haddad",
    phone: "+20 100 000 0002",
    locale: "AR",
  });
  const guardianUser = await user({
    email: "guardian@school.local",
    role: "GUARDIAN",
    fullName: "Omar Nasser",
    phone: "+20 100 000 0001",
    locale: "AR",
  });
  const studentUser = await user({
    email: "student@school.local",
    role: "STUDENT",
    fullName: "Youssef Omar",
    phone: "+20 100 000 0003",
    locale: "AR",
  });

  // --- Classes for the current year -----------------------------------------
  const upsertClass = (level: number, name: string, room: string) =>
    prisma.class.upsert({
      where: {
        academicYearId_gradeId_name: {
          academicYearId: currentYear.id,
          gradeId: gradeId(level),
          name,
        },
      },
      update: { room, homeroomTeacherId: teacher.id },
      create: {
        name,
        room,
        capacity: 30,
        academicYearId: currentYear.id,
        gradeId: gradeId(level),
        homeroomTeacherId: teacher.id,
      },
    });

  const class1A = await upsertClass(1, "1-A", "Room 101");
  const class5A = await upsertClass(5, "5-A", "Room 205");
  const class5B = await upsertClass(5, "5-B", "Room 206");
  const class6A = await upsertClass(6, "6-A", "Room 301");
  void class5B;

  // --- Guardians ------------------------------------------------------------
  const omar = await prisma.guardian.upsert({
    where: { phone: "+20 100 000 0001" },
    update: { fullNameEn: "Omar Nasser", fullNameAr: "عمر ناصر", email: "guardian@school.local", userId: guardianUser.id },
    create: {
      fullNameEn: "Omar Nasser",
      fullNameAr: "عمر ناصر",
      email: "guardian@school.local",
      phone: "+20 100 000 0001",
      occupation: "Engineer",
      address: "Cairo, Egypt",
      userId: guardianUser.id,
    },
  });

  const mona = await prisma.guardian.upsert({
    where: { phone: "+20 100 000 0004" },
    update: { fullNameEn: "Mona Salem", fullNameAr: "منى سالم", occupation: "Teacher" },
    create: {
      fullNameEn: "Mona Salem",
      fullNameAr: "منى سالم",
      phone: "+20 100 000 0004",
      occupation: "Teacher",
      address: "Giza, Egypt",
    },
  });

  // --- Applications (before students: ENROLLED ones link to a Student) ------
  const upsertApplication = (data: Parameters<typeof prisma.application.upsert>[0]["create"]) =>
    prisma.application.upsert({
      where: { applicationNumber: data.applicationNumber },
      update: {
        status: data.status,
        reviewedById: data.reviewedById,
        reviewedAt: data.reviewedAt,
        decisionNotes: data.decisionNotes,
      },
      create: data,
    });

  const appYoussef = await upsertApplication({
    applicationNumber: "APP-2026-0001",
    applicantFullNameEn: "Youssef Omar Nasser",
    applicantFullNameAr: "يوسف عمر ناصر",
    dateOfBirth: new Date("2015-03-04T00:00:00.000Z"),
    gender: "MALE",
    previousSchool: "Al-Noor Primary",
    status: "ENROLLED",
    desiredGradeId: gradeId(5),
    academicYearId: currentYear.id,
    guardianId: omar.id,
    reviewedById: admin.id,
    reviewedAt: new Date("2026-06-10T00:00:00.000Z"),
    decisionNotes: "Accepted and enrolled into 5-A.",
  });

  const appSalma = await upsertApplication({
    applicationNumber: "APP-2026-0002",
    applicantFullNameEn: "Salma Ahmed Ali",
    applicantFullNameAr: "سلمى أحمد علي",
    dateOfBirth: new Date("2015-07-19T00:00:00.000Z"),
    gender: "FEMALE",
    status: "ENROLLED",
    desiredGradeId: gradeId(5),
    academicYearId: currentYear.id,
    guardianId: mona.id,
    reviewedById: admin.id,
    reviewedAt: new Date("2026-06-12T00:00:00.000Z"),
  });

  const appNour = await upsertApplication({
    applicationNumber: "APP-2026-0003",
    applicantFullNameEn: "Nour Samy Farouk",
    applicantFullNameAr: "نور سامي فاروق",
    dateOfBirth: new Date("2014-01-25T00:00:00.000Z"),
    gender: "FEMALE",
    previousSchool: "Al-Noor Primary",
    status: "ENROLLED",
    desiredGradeId: gradeId(6),
    academicYearId: currentYear.id,
    reviewedById: admin.id,
    reviewedAt: new Date("2026-06-15T00:00:00.000Z"),
  });

  await upsertApplication({
    applicationNumber: "APP-2026-0004",
    applicantFullNameEn: "Adam Mostafa Kamal",
    applicantFullNameAr: "آدم مصطفى كمال",
    dateOfBirth: new Date("2019-11-02T00:00:00.000Z"),
    gender: "MALE",
    status: "UNDER_REVIEW",
    desiredGradeId: gradeId(1),
    academicYearId: currentYear.id,
    guardianId: mona.id,
  });

  await upsertApplication({
    applicationNumber: "APP-2026-0005",
    applicantFullNameEn: "Farida Khalil Ibrahim",
    applicantFullNameAr: "فريدة خليل إبراهيم",
    dateOfBirth: new Date("2015-05-30T00:00:00.000Z"),
    gender: "FEMALE",
    status: "SUBMITTED",
    desiredGradeId: gradeId(5),
    academicYearId: currentYear.id,
  });

  await upsertApplication({
    applicationNumber: "APP-2026-0006",
    applicantFullNameEn: "Hassan Ali Hassan",
    applicantFullNameAr: "حسن علي حسن",
    dateOfBirth: new Date("2016-02-11T00:00:00.000Z"),
    gender: "MALE",
    status: "REJECTED",
    desiredGradeId: gradeId(4),
    academicYearId: currentYear.id,
    reviewedById: admin.id,
    reviewedAt: new Date("2026-07-01T00:00:00.000Z"),
    decisionNotes: "Required documents were not submitted before the deadline.",
  });

  // --- Students ---------------------------------------------------------------
  const student = (data: Parameters<typeof prisma.student.upsert>[0]["create"]) =>
    prisma.student.upsert({
      where: { studentCode: data.studentCode },
      update: {
        fullNameEn: data.fullNameEn,
        fullNameAr: data.fullNameAr,
        status: data.status,
        classId: data.classId,
        userId: data.userId,
        applicationId: data.applicationId,
      },
      create: data,
    });

  const youssef = await student({
    studentCode: "STU-2026-0001",
    fullNameEn: "Youssef Omar Nasser",
    fullNameAr: "يوسف عمر ناصر",
    dateOfBirth: new Date("2015-03-04T00:00:00.000Z"),
    gender: "MALE",
    status: "ACTIVE",
    classId: class5A.id,
    userId: studentUser.id,
    applicationId: appYoussef.id,
  });

  const salma = await student({
    studentCode: "STU-2026-0002",
    fullNameEn: "Salma Ahmed Ali",
    fullNameAr: "سلمى أحمد علي",
    dateOfBirth: new Date("2015-07-19T00:00:00.000Z"),
    gender: "FEMALE",
    status: "ACTIVE",
    classId: class5A.id,
    applicationId: appSalma.id,
  });

  const karim = await student({
    studentCode: "STU-2026-0003",
    fullNameEn: "Karim Adel Mansour",
    fullNameAr: "كريم عادل منصور",
    dateOfBirth: new Date("2019-04-08T00:00:00.000Z"),
    gender: "MALE",
    status: "ACTIVE",
    classId: class1A.id,
  });

  const nour = await student({
    studentCode: "STU-2026-0004",
    fullNameEn: "Nour Samy Farouk",
    fullNameAr: "نور سامي فاروق",
    dateOfBirth: new Date("2014-01-25T00:00:00.000Z"),
    gender: "FEMALE",
    status: "ACTIVE",
    classId: class6A.id,
    applicationId: appNour.id,
  });

  // --- Student <-> Guardian links ---------------------------------------------
  const link = (
    studentId: string,
    guardianId: string,
    relationship: "FATHER" | "MOTHER" | "GUARDIAN",
    isPrimary: boolean,
  ) =>
    prisma.studentGuardian.upsert({
      where: { studentId_guardianId: { studentId, guardianId } },
      update: { relationship, isPrimary },
      create: { studentId, guardianId, relationship, isPrimary },
    });

  await link(youssef.id, omar.id, "FATHER", true);
  await link(salma.id, mona.id, "MOTHER", true);
  await link(karim.id, mona.id, "MOTHER", true);
  await link(nour.id, omar.id, "GUARDIAN", true);

  // --- Documents (placeholder fileUrls under /seed/ — no real files) ----------
  await prisma.document.deleteMany({ where: { fileUrl: { startsWith: "/seed/" } } });
  await prisma.document.createMany({
    data: [
      {
        fileName: "youssef-birth-certificate.pdf",
        fileUrl: "/seed/documents/youssef-birth-certificate.pdf",
        mimeType: "application/pdf",
        sizeBytes: 184320,
        type: "BIRTH_CERTIFICATE",
        uploadedById: guardianUser.id,
        studentId: youssef.id,
      },
      {
        fileName: "omar-national-id.jpg",
        fileUrl: "/seed/documents/omar-national-id.jpg",
        mimeType: "image/jpeg",
        sizeBytes: 96412,
        type: "NATIONAL_ID",
        uploadedById: guardianUser.id,
        guardianId: omar.id,
      },
      {
        fileName: "adam-birth-certificate.pdf",
        fileUrl: "/seed/documents/adam-birth-certificate.pdf",
        mimeType: "application/pdf",
        sizeBytes: 171008,
        type: "BIRTH_CERTIFICATE",
        uploadedById: mona.userId ?? admin.id,
        applicationId: (await prisma.application.findUniqueOrThrow({
          where: { applicationNumber: "APP-2026-0004" },
        })).id,
      },
      {
        fileName: "youssef-photo.png",
        fileUrl: "/seed/documents/youssef-photo.png",
        mimeType: "image/png",
        sizeBytes: 51200,
        type: "PHOTO",
        uploadedById: admin.id,
        userId: studentUser.id,
      },
    ],
  });

  // --- Announcements ------------------------------------------------------------
  const seedAnnouncementTitles = [
    "Welcome back — 2026–2027",
    "Grade 5 field trip — permission slips",
    "Admissions open for 2026–2027",
  ];
  await prisma.announcement.deleteMany({
    where: { titleEn: { in: seedAnnouncementTitles } },
  });
  await prisma.announcement.createMany({
    data: [
      {
        titleEn: "Welcome back — 2026–2027",
        titleAr: "مرحبًا بعودتكم — ٢٠٢٦–٢٠٢٧",
        bodyEn: "The new academic year starts on 1 September 2026. Class lists are announced this week.",
        bodyAr: "يبدأ العام الدراسي الجديد في الأول من سبتمبر ٢٠٢٦. سيتم إعلان قوائم الفصول هذا الأسبوع.",
        audience: "ALL",
        priority: "HIGH",
        isPinned: true,
        publishedAt: new Date("2026-08-25T09:00:00.000Z"),
        authorId: admin.id,
        academicYearId: currentYear.id,
      },
      {
        titleEn: "Grade 5 field trip — permission slips",
        titleAr: "رحلة الصف الخامس — تصاريح الموافقة",
        bodyEn: "Grade 5-A students: please return the signed permission slip by Sunday.",
        bodyAr: "طلاب الصف الخامس (أ): يُرجى إعادة تصريح الموافقة موقّعًا قبل يوم الأحد.",
        audience: "GUARDIANS",
        priority: "NORMAL",
        isPinned: false,
        publishedAt: new Date("2026-09-03T09:00:00.000Z"),
        authorId: teacher.id,
        academicYearId: currentYear.id,
        gradeId: gradeId(5),
        classId: class5A.id,
      },
      {
        titleEn: "Admissions open for 2026–2027",
        titleAr: "فتح باب القبول للعام ٢٠٢٦–٢٠٢٧",
        bodyEn: "Applications for Grade 1 are now open. Submit through the admissions page.",
        bodyAr: "باب التقديم للصف الأول مفتوح الآن. قدّموا عبر صفحة القبول.",
        audience: "ALL",
        priority: "NORMAL",
        isPinned: false,
        publishedAt: new Date("2026-03-01T09:00:00.000Z"),
        expiresAt: new Date("2026-07-31T00:00:00.000Z"),
        authorId: admin.id,
        academicYearId: currentYear.id,
        gradeId: gradeId(1),
      },
    ],
  });

  // --- Audit log (guarded: AuditLog has no unique key) -------------------------
  const auditEntries = [
    {
      actorId: admin.id,
      action: "CREATE" as const,
      entityType: "AcademicYear",
      entityId: currentYear.id,
      newValues: { name: currentYear.name, isCurrent: true },
    },
    {
      actorId: admin.id,
      action: "STATUS_CHANGE" as const,
      entityType: "Application",
      entityId: appYoussef.id,
      oldValues: { status: "ACCEPTED" },
      newValues: { status: "ENROLLED", studentCode: youssef.studentCode },
    },
    {
      actorId: guardianUser.id,
      action: "CREATE" as const,
      entityType: "Application",
      entityId: appYoussef.id,
      newValues: { applicationNumber: "APP-2026-0001" },
    },
  ];

  for (const entry of auditEntries) {
    const existing = await prisma.auditLog.findFirst({
      where: {
        actorId: entry.actorId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
      },
    });
    if (!existing) await prisma.auditLog.create({ data: entry });
  }

  console.log("Seed complete.");
  console.log("  Academic year (current): 2026-2027");
  console.log("  Grades: 1–12 · Classes: 1-A, 5-A, 5-B, 6-A");
  console.log("  Demo logins (password School123!):");
  console.log("    admin@school.local (ADMIN) · teacher@school.local (TEACHER)");
  console.log("    guardian@school.local (GUARDIAN) · student@school.local (STUDENT)");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
