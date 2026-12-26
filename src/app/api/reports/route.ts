import { NextRequest, NextResponse } from "next/server";
import { AcademicYear } from "@prisma/client";
import { badRequest, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import {
  exportReportToCsv,
  exportReportToExcel,
  exportReportToPdf,
  generateReportData,
  ReportType,
} from "@/services/report.service";

const VALID_TYPES: ReportType[] = [
  "college-overview",
  "department",
  "faculty-students",
  "student-github",
  "repositories",
  "projects",
  "commits-prs",
  "technology-stack",
  "login-history",
];

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const sp = req.nextUrl.searchParams;
    const type = (sp.get("type") ?? "student-github") as ReportType;
    const format = sp.get("format") ?? "json";

    if (!VALID_TYPES.includes(type)) {
      return badRequest(`Invalid report type. Allowed: ${VALID_TYPES.join(", ")}`);
    }

    const report = await generateReportData(actor, type, {
      departmentId: sp.get("departmentId") ?? undefined,
      academicYear: (sp.get("academicYear") as AcademicYear) || undefined,
      facultyId: sp.get("facultyId") ?? undefined,
      studentId: sp.get("studentId") ?? undefined,
      repositoryId: sp.get("repositoryId") ?? undefined,
      projectId: sp.get("projectId") ?? undefined,
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
    });

    if (format === "xlsx") {
      const buffer = await exportReportToExcel(report);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="campusgit-${type}.xlsx"`,
        },
      });
    }

    if (format === "pdf") {
      const buffer = exportReportToPdf(report);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="campusgit-${type}.pdf"`,
        },
      });
    }

    if (format === "csv") {
      const csv = exportReportToCsv(report);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="campusgit-${type}.csv"`,
        },
      });
    }

    return ok(report);
  } catch (err) {
    return handleApiError(err);
  }
}
