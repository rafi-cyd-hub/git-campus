"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  FolderGit2,
  GitCommitHorizontal,
  GraduationCap,
  KanbanSquare,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AccountStatus } from "@prisma/client";
import { StatCard } from "@/components/shared/StatCard";
import { DepartmentCard } from "@/components/shared/DepartmentCard";
import { StudentCard } from "@/components/shared/StudentCard";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { ExportButton } from "@/components/shared/ExportButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DepartmentSummary {
  id: string;
  name: string;
  code: string;
  status: AccountStatus;
  hod?: { id: string; name: string; email: string } | null;
  facultyCount: number;
  studentCount: number;
  projectCount: number;
  connectedGitHubCount: number;
  repositoryCount: number;
  activeRepositoryCount: number;
}

interface YearTrend {
  year: string;
  students: number;
  connected: number;
  repositories: number;
}

interface DrilldownStudent {
  id: string;
  name: string;
  email: string;
  studentProfile?: {
    id: string;
    registrationNumber: string;
    academicYear: string;
    githubAccount?: {
      githubUsername: string;
      status: string;
    } | null;
  } | null;
}

export function PrincipalDashboardClient() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [yearTrends, setYearTrends] = useState<YearTrend[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [drilldownStudents, setDrilldownStudents] = useState<DrilldownStudent[]>([]);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((json) => {
        if (!json.success) {
          setError(json.error || "Failed to load Dean / Director overview");
          return;
        }
        setStats(json.data.stats);
        setDepartments(json.data.departments || []);
        setYearTrends(json.data.yearTrends || []);
      })
      .catch(() => setError("Network error loading dashboard"))
      .finally(() => setLoading(false));
  }, []);

  async function handleSelectDepartment(deptId: string) {
    setSelectedDeptId(deptId);
    const res = await fetch(
      `/api/students?departmentId=${encodeURIComponent(deptId)}&pageSize=50`
    );
    const json = await res.json();
    if (json.success) {
      setDrilldownStudents(json.data.items);
    }
  }

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error) return <ErrorState message={error} />;

  const selectedDept = departments.find((d) => d.id === selectedDeptId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Dean / Director Institutional Overview
          </h1>
          <p className="text-sm text-slate-500">
            Read-only college-wide GitHub adoption, projects, and department comparison
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportButton reportType="college-overview" format="xlsx" />
          <ExportButton reportType="college-overview" format="pdf" />
          <ExportButton reportType="college-overview" format="csv" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Departments & HODs"
          value={stats.totalDepartments ?? 0}
          subtitle={`${stats.totalHods ?? 0} active HODs`}
          icon={Building2}
          accent="blue"
        />
        <StatCard
          title="Faculty"
          value={stats.totalFaculty ?? 0}
          icon={Users}
          accent="purple"
        />
        <StatCard
          title="Students"
          value={stats.totalStudents ?? 0}
          subtitle={`${stats.connectedGitHubStudents ?? 0} GitHub connected`}
          icon={GraduationCap}
          accent="cyan"
        />
        <StatCard
          title="Repositories (30d Active)"
          value={`${stats.totalRepositories ?? 0} (${stats.activeRepositories ?? 0})`}
          subtitle={`${stats.publicRepositories ?? 0} public · ${stats.privateRepositories ?? 0} private`}
          icon={FolderGit2}
          accent="green"
        />
        <StatCard
          title="Projects"
          value={stats.totalProjects ?? 0}
          subtitle={`${stats.activeProjects ?? 0} active · ${stats.interdepartmentalProjects ?? 0} cross-dept`}
          icon={KanbanSquare}
          accent="purple"
        />
        <StatCard
          title="Commits / PRs / Issues"
          value={stats.totalCommits ?? 0}
          subtitle={`${stats.totalPullRequests ?? 0} PRs · ${stats.totalIssues ?? 0} Issues`}
          icon={GitCommitHorizontal}
          accent="orange"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {departments.length > 0 && (
          <Card className="bg-white">
            <CardHeader>
              <CardTitle>Department GitHub Adoption &amp; Active Repositories</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departments}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="code" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar
                    dataKey="connectedGitHubCount"
                    name="Connected Students"
                    fill="#2563eb"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="activeRepositoryCount"
                    name="Active Repositories (30d)"
                    fill="#10b981"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {yearTrends.length > 0 && (
          <Card className="bg-white">
            <CardHeader>
              <CardTitle>Academic Year GitHub Trends</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={yearTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="year" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="connected"
                    name="GitHub Connected Students"
                    stroke="#2563eb"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="repositories"
                    name="Repositories"
                    stroke="#9333ea"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-3">
          Department Drill-Down (Click a department to inspect)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <DepartmentCard
              key={dept.id}
              department={dept}
              onSelect={handleSelectDepartment}
            />
          ))}
        </div>
      </div>

      {selectedDept && (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>
              {selectedDept.name} ({selectedDept.code}) — Students
            </CardTitle>
          </CardHeader>
          <CardContent>
            {drilldownStudents.length === 0 ? (
              <p className="text-xs text-slate-500">No data available.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {drilldownStudents.map((s) => (
                  <StudentCard
                    key={s.id}
                    name={s.name}
                    email={s.email}
                    registrationNumber={
                      s.studentProfile?.registrationNumber ?? "N/A"
                    }
                    academicYear={s.studentProfile?.academicYear ?? "FIRST_YEAR"}
                    githubUsername={
                      s.studentProfile?.githubAccount?.githubUsername
                    }
                    githubStatus={s.studentProfile?.githubAccount?.status}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
