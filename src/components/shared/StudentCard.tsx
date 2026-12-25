import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface StudentCardProps {
  name: string;
  email: string;
  registrationNumber: string;
  academicYear: string;
  githubUsername?: string | null;
  githubStatus?: string | null;
  repoCount?: number;
  onClick?: () => void;
}

export function StudentCard({
  name,
  email,
  registrationNumber,
  academicYear,
  githubUsername,
  githubStatus,
  repoCount = 0,
  onClick,
}: StudentCardProps) {
  const connected = githubStatus === "CONNECTED";
  return (
    <Card
      className={onClick ? "cursor-pointer hover:border-blue-300" : ""}
      onClick={onClick}
    >
      <CardContent className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">{name}</h4>
            <p className="text-xs font-mono text-slate-500">
              {registrationNumber}
            </p>
          </div>
          <Badge variant={connected ? "green" : "secondary"}>
            {connected ? "GitHub Connected" : "Not Connected"}
          </Badge>
        </div>
        <p className="text-xs text-slate-600 truncate">{email}</p>
        <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs text-slate-600">
          <span>{academicYear.replace("_", " ")}</span>
          <span>
            {githubUsername ? `@${githubUsername} · ` : ""}
            {repoCount} repos
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
