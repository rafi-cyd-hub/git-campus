import { NextRequest, NextResponse } from "next/server";
import { badRequest, handleApiError, ok } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import {
  exportReportToCsv,
  exportReportToExcel,
  generateReportData,
  ReportType,
} from "@/services/report.service";

const VALID_TYPES: ReportType[] = [
  "college-overview",
  "department",
  "faculty-students",
  "student-github",
  "repositories",
  "commits-prs",
  "technology-stack",
  "login-history",
];

export async function GET(req: NextRequest) {
  try {
    const actor = await requireAuth();
    const type = (req.nextUrl.searchParams.get("type") ?? "student-github") as ReportType;
    const format = req.nextUrl.searchParams.get("format") ?? "json";
    const departmentId = req.nextUrl.searchParams.get("departmentId") ?? undefined;

    if (!VALID_TYPES.includes(type)) {
      return badRequest(`Invalid report type. Allowed: ${VALID_TYPES.join(", ")}`);
    }

    const report = await generateReportData(actor, type, { departmentId });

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
