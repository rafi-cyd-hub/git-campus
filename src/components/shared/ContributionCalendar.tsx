"use client";

import { useMemo, useState } from "react";
import { AlertCircle, Calendar, CheckCircle2, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface CalendarDayData {
  date: string;
  commits: number;
  prs: number;
  total: number;
  repositories: Array<{
    id: string;
    name: string;
    commits: number;
    prs: number;
  }>;
}

interface ContributionCalendarProps {
  connected: boolean;
  status: string;
  lastSyncAt: string | Date | null;
  lastSyncError: string | null;
  historyCoverageStart: string | Date | null;
  summary?: { weeklyTotal: number; monthlyTotal: number };
  days: CalendarDayData[];
}

function getShadeClass(count: number, hasHistory: boolean): string {
  if (!hasHistory) return "bg-slate-100 border border-dashed border-slate-300";
  if (count === 0) return "bg-slate-200/80";
  if (count <= 2) return "bg-emerald-200";
  if (count <= 5) return "bg-emerald-400";
  if (count <= 9) return "bg-emerald-500";
  return "bg-emerald-700";
}

export function ContributionCalendar({
  connected,
  status,
  lastSyncAt,
  lastSyncError,
  historyCoverageStart,
  summary,
  days,
}: ContributionCalendarProps) {
  const [selectedDay, setSelectedDay] = useState<CalendarDayData | null>(null);

  const dayMap = useMemo(() => {
    const map = new Map<string, CalendarDayData>();
    for (const d of days) {
      map.set(d.date, d);
    }
    return map;
  }, [days]);

  // Build 26 weeks (182 days) grid ending today
  const gridDays = useMemo(() => {
    const result: CalendarDayData[] = [];
    const today = new Date();
    for (let i = 181; i >= 0; i--) {
      const dt = new Date(today);
      dt.setUTCDate(today.getUTCDate() - i);
      const dateStr = dt.toISOString().slice(0, 10);
      result.push(
        dayMap.get(dateStr) ?? {
          date: dateStr,
          commits: 0,
          prs: 0,
          total: 0,
          repositories: [],
        }
      );
    }
    return result;
  }, [dayMap]);

  const hasHistory = connected && Boolean(historyCoverageStart || lastSyncAt);

  return (
    <Card className="bg-white">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-emerald-600" />
            <CardTitle>GitHub Contribution Calendar (Last 26 Weeks)</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {lastSyncError ? (
              <Badge variant="destructive">
                <AlertCircle className="h-3 w-3 mr-1" /> Sync Failed
              </Badge>
            ) : connected ? (
              <Badge variant="green">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                {lastSyncAt
                  ? `Synced ${new Date(lastSyncAt).toLocaleString()}`
                  : "Connected"}
              </Badge>
            ) : (
              <Badge variant="secondary">
                <Info className="h-3 w-3 mr-1" />
                {status === "DISCONNECTED"
                  ? "GitHub Not Connected"
                  : `Status: ${status}`}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {lastSyncError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            Synchronization issue: {lastSyncError}. Missing days do not indicate
            student absence.
          </div>
        )}

        {!hasHistory && !lastSyncError && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            History unavailable until GitHub authorization and initial sync
            complete.
          </div>
        )}

        <div className="overflow-x-auto pb-2">
          <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
            {gridDays.map((day) => {
              const title = hasHistory
                ? `${day.date}: ${day.commits} commits, ${day.prs} PRs`
                : `${day.date}: History unavailable`;
              return (
                <button
                  key={day.date}
                  type="button"
                  title={title}
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    "h-3.5 w-3.5 rounded-[3px] transition-transform hover:scale-125 focus:outline-none focus:ring-2 focus:ring-blue-500",
                    getShadeClass(day.total, hasHistory),
                    selectedDay?.date === day.date && "ring-2 ring-blue-600"
                  )}
                />
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>Less</span>
            <span className="h-3 w-3 rounded-[2px] bg-slate-200/80 inline-block" />
            <span className="h-3 w-3 rounded-[2px] bg-emerald-200 inline-block" />
            <span className="h-3 w-3 rounded-[2px] bg-emerald-400 inline-block" />
            <span className="h-3 w-3 rounded-[2px] bg-emerald-500 inline-block" />
            <span className="h-3 w-3 rounded-[2px] bg-emerald-700 inline-block" />
            <span>More</span>
          </div>
          {summary && hasHistory && (
            <span className="font-medium text-slate-600">
              7d: {summary.weeklyTotal} · 30d: {summary.monthlyTotal} activities
            </span>
          )}
          {historyCoverageStart && (
            <span>
              Coverage from{" "}
              {new Date(historyCoverageStart).toLocaleDateString()}
            </span>
          )}
        </div>

        {selectedDay && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
            <div className="font-semibold text-slate-900">
              {selectedDay.date} —{" "}
              {!hasHistory
                ? "History unavailable"
                : selectedDay.total === 0
                  ? "No activity recorded"
                  : `${selectedDay.commits} commit(s), ${selectedDay.prs} pull request(s) recorded`}
            </div>
            {selectedDay.repositories.length > 0 && (
              <ul className="space-y-1 text-slate-600">
                {selectedDay.repositories.map((r) => (
                  <li key={r.id}>
                    <span className="font-medium text-slate-800">{r.name}</span>:{" "}
                    {r.commits} commits, {r.prs} PRs
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
