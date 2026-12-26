"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ExportButtonProps {
  reportType: string;
  format: "xlsx" | "csv" | "pdf";
  departmentId?: string;
  academicYear?: string;
  from?: string;
  to?: string;
  label?: string;
}

export function ExportButton({
  reportType,
  format,
  departmentId,
  academicYear,
  from,
  to,
  label,
}: ExportButtonProps) {
  const params = new URLSearchParams({
    type: reportType,
    format,
  });
  if (departmentId) params.set("departmentId", departmentId);
  if (academicYear) params.set("academicYear", academicYear);
  if (from) params.set("from", from);
  if (to) params.set("to", to);

  const defaultLabel =
    format === "xlsx"
      ? "Export Excel"
      : format === "pdf"
        ? "Export PDF"
        : "Export CSV";

  return (
    <Button variant="outline" size="sm" asChild>
      <a href={`/api/reports?${params.toString()}`}>
        <Download className="h-4 w-4" />
        {label || defaultLabel}
      </a>
    </Button>
  );
}
