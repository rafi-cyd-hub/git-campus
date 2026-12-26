import { describe, expect, it } from "vitest";
import {
  exportReportToCsv,
  exportReportToExcel,
  exportReportToPdf,
} from "@/services/report.service";

describe("Report Exports (ExcelJS, PDF & CSV)", () => {
  const sampleReport = {
    title: "Department Student Report",
    generatedAt: "2026-12-25T12:00:00.000Z",
    columns: ["Reg No", "Name", "GitHub"],
    rows: [["23091A0501", "Aarav Kumar", "aarav-dev"]],
  };

  it("exports CSV with RGMCET college header", () => {
    const csv = exportReportToCsv(sampleReport);
    expect(csv).toContain("RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING & TECHNOLOGY");
    expect(csv).toContain("Reg No,Name,GitHub");
    expect(csv).toContain("23091A0501,Aarav Kumar,aarav-dev");
  });

  it("exports valid XLSX workbook buffer", async () => {
    const buf = await exportReportToExcel(sampleReport);
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(100);
    // XLSX files are ZIP archives starting with PK
    expect(buf.subarray(0, 2).toString("utf8")).toBe("PK");
  });

  it("exports valid PDF document buffer", () => {
    const buf = exportReportToPdf(sampleReport);
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.subarray(0, 4).toString("utf8")).toBe("%PDF");
  });
});
