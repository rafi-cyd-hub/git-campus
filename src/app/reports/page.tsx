"use client";

import { useEffect, useState } from "react";
import { AcademicYear } from "@prisma/client";
import { ExportButton } from "@/components/shared/ExportButton";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const REPORT_TYPES = [
  { value: "student-github", label: "Student GitHub Report" },
  { value: "repositories", label: "Repository Report" },
  { value: "projects", label: "Institutional Projects Report" },
  { value: "commits-prs", label: "Commit Activity Report" },
  { value: "technology-stack", label: "Technology Stack Report" },
  { value: "login-history", label: "CAMPUSGIT Login History Report" },
  { value: "department", label: "Department Student Report" },
  { value: "faculty-students", label: "Faculty-Student Mapping Report" },
  { value: "college-overview", label: "College Overview Report" },
];

interface ReportPayload {
  title: string;
  generatedAt: string;
  columns: string[];
  rows: (string | number)[][];
}

export default function ReportsPage() {
  const [selectedType, setSelectedType] = useState("student-github");
  const [departmentId, setDepartmentId] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [departments, setDepartments] = useState<
    Array<{ id: string; code: string; name: string }>
  >([]);
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/departments?pageSize=100")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data?.items)) {
          setDepartments(json.data.items);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const qs = new URLSearchParams({ type: selectedType, format: "json" });
    if (departmentId) qs.set("departmentId", departmentId);
    if (academicYear) qs.set("academicYear", academicYear);
    if (fromDate) qs.set("from", fromDate);
    if (toDate) qs.set("to", toDate);

    fetch(`/api/reports?${qs.toString()}`)
      .then((r) => r.json())
      .then((json) => {
        if (!json.success) {
          setError(json.error || "Unable to load this report for your role");
          setReport(null);
          return;
        }
        setReport(json.data);
      })
      .catch(() => setError("Network error loading report"))
      .finally(() => setLoading(false));
  }, [selectedType, departmentId, academicYear, fromDate, toDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Institutional Reports &amp; Exports
          </h1>
          <p className="text-sm text-slate-500">
            RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING &amp; TECHNOLOGY (AUTONOMOUS)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportButton
            reportType={selectedType}
            format="xlsx"
            departmentId={departmentId || undefined}
            academicYear={academicYear || undefined}
            from={fromDate || undefined}
            to={toDate || undefined}
          />
          <ExportButton
            reportType={selectedType}
            format="pdf"
            departmentId={departmentId || undefined}
            academicYear={academicYear || undefined}
            from={fromDate || undefined}
            to={toDate || undefined}
          />
          <ExportButton
            reportType={selectedType}
            format="csv"
            departmentId={departmentId || undefined}
            academicYear={academicYear || undefined}
            from={fromDate || undefined}
            to={toDate || undefined}
          />
        </div>
      </div>

      {/* Report Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <select
          aria-label="Report Type"
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
        >
          {REPORT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        {departments.length > 0 && (
          <select
            aria-label="Department Filter"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Academic Year Filter"
          value={academicYear}
          onChange={(e) => setAcademicYear(e.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
        >
          <option value="">All Years</option>
          <option value={AcademicYear.FIRST_YEAR}>First Year</option>
          <option value={AcademicYear.SECOND_YEAR}>Second Year</option>
          <option value={AcademicYear.THIRD_YEAR}>Third Year</option>
          <option value={AcademicYear.FINAL_YEAR}>Final Year</option>
        </select>

        <input
          type="date"
          aria-label="From Date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
        />
        <input
          type="date"
          aria-label="To Date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
        />
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} />
      ) : report ? (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>{report.title}</CardTitle>
            <p className="text-xs text-slate-500">
              Generated: {new Date(report.generatedAt).toLocaleString()} ·{" "}
              {report.rows.length} record(s)
            </p>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {report.rows.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No data available for the selected filters.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    {report.columns.map((col) => (
                      <th key={col} className="px-3 py-2 font-semibold text-slate-700">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rows.slice(0, 100).map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 text-slate-600">
                          {String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
