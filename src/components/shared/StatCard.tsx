import { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Accent = "blue" | "purple" | "green" | "cyan" | "orange";

const ACCENT_MAP: Record<Accent, string> = {
  blue: "bg-blue-50 text-blue-600 border-blue-200",
  purple: "bg-purple-50 text-purple-600 border-purple-200",
  green: "bg-emerald-50 text-emerald-600 border-emerald-200",
  cyan: "bg-cyan-50 text-cyan-600 border-cyan-200",
  orange: "bg-orange-50 text-orange-600 border-orange-200",
};

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accent?: Accent;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = "blue",
}: StatCardProps) {
  return (
    <Card className="bg-slate-50/80 hover:bg-white transition-colors">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">{title}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
              {value}
            </p>
            {subtitle && (
              <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg border",
              ACCENT_MAP[accent]
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
