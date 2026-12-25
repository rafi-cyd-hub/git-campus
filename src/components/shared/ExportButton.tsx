"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ExportButtonProps {
  reportType: string;
  format: "xlsx" | "csv";
  departmentId?: string;
  label?: string;
}

export function ExportButton({
  reportType,
  format,
  departmentId,
  label,
}: ExportButtonProps) {
  const params = new URLSearchParams({
    type: reportType,
    format,
  });
  if (departmentId) {
    params.set("departmentId", departmentId);
  }

  return (
    <Button variant="outline" size="sm" asChild>
      <a href={`/api/reports?${params.toString()}`}>
        <Download className="h-4 w-4" />
        {label || (format === "xlsx" ? "Export Excel" : "Export CSV")}
      </a>
    </Button>
  );
}
