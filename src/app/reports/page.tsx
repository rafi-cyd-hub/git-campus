"use client";

import { useEffect, useState } from "react";
import { ExportButton } from "@/components/shared/ExportButton";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const REPORT_TYPES = [
  { value: "student-github", label: "Student GitHub Report" },
  { value: "repositories", label: "Repository Report" },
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
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/reports?type=${encodeURIComponent(selectedType)}&format=json`)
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
  }, [selectedType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Reports & Exports
          </h1>
          <p className="text-sm text-slate-500">
            Rajeev Gandhi Memorial College of Engineering and Technology (RGMCET)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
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
          <ExportButton reportType={selectedType} format="xlsx" />
          <ExportButton reportType={selectedType} format="csv" />
        </div>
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
                {report.rows.slice(0, 50).map((row, idx) => (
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
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
