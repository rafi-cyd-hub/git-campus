"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FolderGit2,
  GitBranch,
  GraduationCap,
  KanbanSquare,
  UserCheck,
} from "lucide-react";
import { ProjectStatus, TechCategory } from "@prisma/client";
import { StatCard } from "@/components/shared/StatCard";
import { StudentCard } from "@/components/shared/StudentCard";
import { RepositoryCard, RepositoryCardData } from "@/components/shared/RepositoryCard";
import {
  CalendarDayData,
  ContributionCalendar,
} from "@/components/shared/ContributionCalendar";
import { ExportButton } from "@/components/shared/ExportButton";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface AssignedStudent {
  id: string;
  registrationNumber: string;
  academicYear: string;
  user: { id: string; name: string; email: string };
  githubAccount?: {
    id: string;
    githubUsername: string;
    status: string;
    lastSyncAt: string | null;
    lastSyncError: string | null;
    historyCoverageStart: string | null;
    repositories: Array<
      RepositoryCardData & {
        technologies: Array<{
          evidenceSource: string;
          technologyTag: { id: string; name: string; category: TechCategory };
        }>;
      }
    >;
  } | null;
}

interface FacultyData {
  profile: {
    employeeId: string;
    designation: string;
    githubUsername: string | null;
    maxCapacity: number;
    assignedCount: number;
    remainingCapacity: number;
    department: { name: string; code: string };
  };
  stats: {
    assignedStudents: number;
    connectedStudents: number;
    totalRepositories: number;
    assignedProjects: number;
    totalCommits: number;
    totalPRs: number;
    totalIssues: number;
  };
  assignedProjects: Array<{
    id: string;
    code: string;
    title: string;
    status: ProjectStatus;
    _count: { studentAssignments: number; repositories: number };
  }>;
  assignedStudents: AssignedStudent[];
}

export function FacultyDashboardClient() {
  const [data, setData] = useState<FacultyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [ghUsername, setGhUsername] = useState("");
  const [ghSavedMsg, setGhSavedMsg] = useState<string | null>(null);
  const [calendarData, setCalendarData] = useState<{
    connected: boolean;
    status: string;
    lastSyncAt: string | null;
    lastSyncError: string | null;
    historyCoverageStart: string | null;
    summary?: { weeklyTotal: number; monthlyTotal: number };
    days: CalendarDayData[];
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (!json.success) {
        setError(json.error || "Failed to load faculty dashboard");
        return;
      }
      setData(json.data);
      setGhUsername(json.data.profile.githubUsername || "");
    } catch {
      setError("Network error loading dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleLinkFacultyGitHub(e: React.FormEvent) {
    e.preventDefault();
    setGhSavedMsg(null);
    const res = await fetch("/api/profile/github", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ githubUsername: ghUsername }),
    });
    const json = await res.json();
    if (json.success) {
      setGhSavedMsg(`Linked GitHub handle @${ghUsername}`);
      loadData();
    } else {
      setGhSavedMsg(json.error || "Failed to link GitHub username");
    }
  }

  async function handleSelectStudent(studentId: string) {
    setSelectedStudentId(studentId);
    const res = await fetch(
      `/api/activities?studentId=${encodeURIComponent(studentId)}`
    );
    const json = await res.json();
    if (json.success) {
      setCalendarData(json.data);
    }
  }

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !data) return <ErrorState message={error || "Unavailable"} />;

  const selectedStudent = data.assignedStudents.find(
    (s) => s.id === selectedStudentId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Faculty Mentoring &amp; Project Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            {data.profile.designation} · {data.profile.department.name} (
            {data.profile.employeeId})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportButton reportType="faculty-students" format="xlsx" />
          <ExportButton reportType="faculty-students" format="pdf" />
          <ExportButton reportType="student-github" format="csv" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Assigned Students"
          value={`${data.profile.assignedCount}/${data.profile.maxCapacity}`}
          subtitle={`${data.profile.remainingCapacity} capacity remaining`}
          icon={UserCheck}
          accent="purple"
        />
        <StatCard
          title="Assigned Projects"
          value={data.stats.assignedProjects}
          subtitle={`${data.stats.connectedStudents} connected students`}
          icon={KanbanSquare}
          accent="cyan"
        />
        <StatCard
          title="Tracked Repositories"
          value={data.stats.totalRepositories}
          subtitle={`${data.stats.totalCommits} commits`}
          icon={FolderGit2}
          accent="blue"
        />
        <StatCard
          title="PRs & Issues"
          value={data.stats.totalPRs}
          subtitle={`${data.stats.totalIssues} GitHub issues`}
          icon={GitBranch}
          accent="green"
        />
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <GraduationCap className="h-4 w-4 text-purple-600" />
            Faculty GitHub Account Link
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleLinkFacultyGitHub}
            className="flex flex-wrap items-center gap-2 max-w-md"
          >
            <Input
              required
              placeholder="your-github-username"
              value={ghUsername}
              onChange={(e) => setGhUsername(e.target.value)}
            />
            <Button type="submit" size="sm">
              Link GitHub
            </Button>
          </form>
          {ghSavedMsg && (
            <p className="mt-2 text-xs text-emerald-700">{ghSavedMsg}</p>
          )}
        </CardContent>
      </Card>

      {data.assignedProjects.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-slate-900 mb-3">
            Guided Projects
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.assignedProjects.map((p) => (
              <Card key={p.id} className="bg-slate-50/70 hover:bg-white">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/projects/${p.id}`}
                      className="text-sm font-semibold text-blue-700 hover:underline truncate"
                    >
                      {p.title}
                    </Link>
                    <Badge variant="purple">{p.status}</Badge>
                  </div>
                  <p className="text-xs font-mono text-slate-500">{p.code}</p>
                  <p className="text-xs text-slate-600">
                    {p._count.studentAssignments} Student(s) ·{" "}
                    {p._count.repositories} Repository(ies)
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-3">
          Assigned Students (Click a student to inspect GitHub activity)
        </h2>
        {data.assignedStudents.length === 0 ? (
          <EmptyState
            title="No Students Assigned Yet"
            description="Your HOD will map students to your mentoring roster."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.assignedStudents.map((s) => (
              <StudentCard
                key={s.id}
                name={s.user.name}
                email={s.user.email}
                registrationNumber={s.registrationNumber}
                academicYear={s.academicYear}
                githubUsername={s.githubAccount?.githubUsername}
                githubStatus={s.githubAccount?.status}
                repoCount={s.githubAccount?.repositories.length ?? 0}
                onClick={() => handleSelectStudent(s.id)}
              />
            ))}
          </div>
        )}
      </div>

      {selectedStudent && (
        <div className="space-y-4 pt-2 border-t border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            {selectedStudent.user.name} ({selectedStudent.registrationNumber}) —
            GitHub Overview
          </h2>
          {calendarData && <ContributionCalendar {...calendarData} />}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(selectedStudent.githubAccount?.repositories ?? []).map((repo) => (
              <RepositoryCard key={repo.id} repo={repo} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
