import { NextResponse, connection, type NextRequest } from "next/server";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import {
  buildCsv,
  buildXlsx,
  fetchStudentExportRows,
} from "@/lib/students-export";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

/**
 * GET /api/students/export?lang=ar|en&format=csv|xlsx&q=&status=&classId=&gradeId=&template=1
 * Sends the filtered (non-deleted) student list as CSV or Excel.
 * `template=1` returns a headers-only CSV in the import layout.
 */
export async function GET(request: NextRequest) {
  // Cache Components: request-time execution instead of force-dynamic.
  await connection();
  if (!hasPermission(await getCurrentUser(), "students:export")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const params = request.nextUrl.searchParams;
  const langParam = params.get("lang") ?? "ar";
  const lang = hasLocale(langParam) ? langParam : "ar";
  const format = params.get("format") === "xlsx" ? "xlsx" : "csv";
  const isTemplate = params.get("template") === "1";

  try {
    const dict = await getDictionary(lang);
    const headers = dict.students.module.exportColumns;
    const rows = isTemplate
      ? []
      : await fetchStudentExportRows(lang, {
          q: params.get("q") ?? undefined,
          status: params.get("status") ?? undefined,
          classId: params.get("classId") ?? undefined,
          gradeId: params.get("gradeId") ?? undefined,
        });

    const dateStamp = new Date().toISOString().slice(0, 10);
    const baseName = isTemplate ? "students-template" : `students-${dateStamp}`;

    if (format === "xlsx") {
      const buffer = await buildXlsx(headers, rows);
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
        },
      });
    }

    return new NextResponse(buildCsv(headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseName}.csv"`,
      },
    });
  } catch (error) {
    console.error("[students-export] failed:", error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
