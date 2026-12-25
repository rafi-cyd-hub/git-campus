import { Building2, Users, GraduationCap } from "lucide-react";
import { AccountStatus } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface DepartmentCardProps {
  department: {
    id: string;
    name: string;
    code: string;
    status: AccountStatus;
    hod?: { name: string; email: string } | null;
    facultyCount: number;
    studentCount: number;
    connectedGitHubCount?: number;
    repositoryCount?: number;
  };
  onSelect?: (id: string) => void;
}

export function DepartmentCard({ department, onSelect }: DepartmentCardProps) {
  return (
    <Card
      className={
        onSelect
          ? "cursor-pointer hover:border-blue-300 hover:bg-white transition-all"
          : ""
      }
      onClick={() => onSelect?.(department.id)}
    >
      <CardContent className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-200">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-slate-900 truncate">
                {department.name}
              </h4>
              <p className="text-xs font-mono text-slate-500">
                {department.code}
              </p>
            </div>
          </div>
          <Badge
            variant={department.status === "ACTIVE" ? "green" : "secondary"}
          >
            {department.status}
          </Badge>
        </div>

        <div className="text-xs text-slate-600">
          <span className="font-medium text-slate-700">HOD: </span>
          {department.hod ? department.hod.name : "Not assigned"}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-purple-600" />
            <span>{department.facultyCount} Faculty</span>
          </div>
          <div className="flex items-center gap-1.5">
            <GraduationCap className="h-3.5 w-3.5 text-cyan-600" />
            <span>{department.studentCount} Students</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
