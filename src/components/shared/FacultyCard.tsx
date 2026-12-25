import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface FacultyCardProps {
  name: string;
  email: string;
  employeeId: string;
  designation: string;
  assignedCount: number;
  maxCapacity: number;
  departmentCode?: string;
}

export function FacultyCard({
  name,
  email,
  employeeId,
  designation,
  assignedCount,
  maxCapacity,
  departmentCode,
}: FacultyCardProps) {
  const remaining = Math.max(0, maxCapacity - assignedCount);
  return (
    <Card>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">{name}</h4>
            <p className="text-xs text-slate-500">{designation}</p>
          </div>
          {departmentCode && <Badge variant="purple">{departmentCode}</Badge>}
        </div>
        <p className="text-xs text-slate-600 truncate">{email}</p>
        <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
          <span className="font-mono text-slate-500">ID: {employeeId}</span>
          <span className="font-medium text-slate-700">
            {assignedCount}/{maxCapacity} assigned ({remaining} left)
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
