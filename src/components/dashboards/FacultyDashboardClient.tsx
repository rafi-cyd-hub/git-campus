"use client";

import { useEffect, useState } from "react";
import { FolderGit2, GitBranch, GraduationCap, UserCheck } from "lucide-react";
import { TechCategory } from "@prisma/client";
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
    maxCapacity: number;
    assignedCount: number;
    remainingCapacity: number;
    department: { name: string; code: string };
  };
  stats: {
    assignedStudents: number;
    connectedStudents: number;
    totalRepositories: number;
  };
  assignedStudents: AssignedStudent[];
}

export function FacultyDashboardClient() {
  const [data, setData] = useState<FacultyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [calendarData, setCalendarData] = useState<{
    connected: boolean;
    status: string;
    lastSyncAt: string | null;
    lastSyncError: string | null;
    historyCoverageStart: string | null;
    days: CalendarDayData[];
  } | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((json) => {
        if (!json.success) {
          setError(json.error || "Failed to load faculty dashboard");
          return;
        }
        setData(json.data);
      })
      .catch(() => setError("Network error loading dashboard"))
      .finally(() => setLoading(false));
  }, []);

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
            Faculty Mentoring Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            {data.profile.designation} · {data.profile.department.name} (
            {data.profile.employeeId})
          </p>
        </div>
        <div className="flex gap-2">
          <ExportButton reportType="faculty-students" format="xlsx" />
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
          title="GitHub Connected"
          value={data.stats.connectedStudents}
          icon={GitBranch}
          accent="green"
        />
        <StatCard
          title="Tracked Repositories"
          value={data.stats.totalRepositories}
          icon={FolderGit2}
          accent="blue"
        />
        <StatCard
          title="Department"
          value={data.profile.department.code}
          icon={GraduationCap}
          accent="cyan"
        />
      </div>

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
