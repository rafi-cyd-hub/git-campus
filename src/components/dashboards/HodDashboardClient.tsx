"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FolderGit2,
  GitBranch,
  GraduationCap,
  UserCheck,
  Users,
} from "lucide-react";
import { AcademicYear } from "@prisma/client";
import { StatCard } from "@/components/shared/StatCard";
import { FacultyCard } from "@/components/shared/FacultyCard";
import { StudentCard } from "@/components/shared/StudentCard";
import { ExportButton } from "@/components/shared/ExportButton";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { FilterPanel } from "@/components/shared/FilterPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface HodData {
  department: { id: string; name: string; code: string };
  stats: {
    facultyCount: number;
    studentCount: number;
    connectedStudents: number;
    totalRepositories: number;
    activeMappings: number;
  };
  faculty: Array<{
    id: string;
    employeeId: string;
    designation: string;
    maxCapacity: number;
    user: { id: string; name: string; email: string };
    _count: { assignments: number };
  }>;
  students: Array<{
    id: string;
    registrationNumber: string;
    academicYear: AcademicYear;
    user: { id: string; name: string; email: string };
    githubAccount?: {
      githubUsername: string;
      status: string;
      _count: { repositories: number };
    } | null;
    assignments: Array<{
      id: string;
      faculty: { user: { id: string; name: string } };
    }>;
  }>;
}

export function HodDashboardClient() {
  const [data, setData] = useState<HodData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [yearFilter, setYearFilter] = useState("");
  const [selectedFacultyId, setSelectedFacultyId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [mappingStatus, setMappingStatus] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (!json.success) {
        setError(json.error || "Failed to load HOD dashboard");
        return;
      }
      setData(json.data);
    } catch {
      setError("Network error loading department dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setMappingStatus(null);
    const res = await fetch("/api/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        facultyId: selectedFacultyId,
        studentId: selectedStudentId,
      }),
    });
    const json = await res.json();
    if (!json.success) {
      setMappingStatus(json.error || "Mapping failed");
      return;
    }
    setMappingStatus("Student mapped to faculty mentor successfully.");
    setSelectedStudentId("");
    loadData();
  }

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !data) return <ErrorState message={error || "Unavailable"} onRetry={loadData} />;

  const filteredStudents = yearFilter
    ? data.students.filter((s) => s.academicYear === yearFilter)
    : data.students;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {data.department.name} ({data.department.code})
          </h1>
          <p className="text-sm text-slate-500">
            Head of Department Portal — RGMCET
          </p>
        </div>
        <div className="flex gap-2">
          <ExportButton
            reportType="department"
            format="xlsx"
            departmentId={data.department.id}
            label="Department Excel"
          />
          <ExportButton
            reportType="faculty-students"
            format="csv"
            label="Mappings CSV"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Department Faculty"
          value={data.stats.facultyCount}
          icon={Users}
          accent="purple"
        />
        <StatCard
          title="Department Students"
          value={data.stats.studentCount}
          icon={GraduationCap}
          accent="blue"
        />
        <StatCard
          title="GitHub Connected"
          value={data.stats.connectedStudents}
          subtitle={`${data.stats.totalRepositories} repositories`}
          icon={FolderGit2}
          accent="green"
        />
        <StatCard
          title="Active Mentor Mappings"
          value={data.stats.activeMappings}
          icon={UserCheck}
          accent="cyan"
        />
      </div>

      {/* Faculty-Student Mapping Module */}
      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-blue-600" />
            Faculty–Student Mentoring & GitHub Monitoring Mapping
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleAssign}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">
                Select Faculty Mentor
              </label>
              <select
                required
                value={selectedFacultyId}
                onChange={(e) => setSelectedFacultyId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Choose faculty...</option>
                {data.faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.user.name} ({f._count.assignments}/{f.maxCapacity})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">
                Select Student
              </label>
              <select
                required
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Choose student...</option>
                {data.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.registrationNumber} — {s.user.name}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit">Assign / Reassign Mentor</Button>
          </form>
          {mappingStatus && (
            <p className="mt-2 text-xs font-medium text-blue-700">
              {mappingStatus}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Faculty List */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-3">
          Department Faculty
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.faculty.map((f) => (
            <FacultyCard
              key={f.id}
              name={f.user.name}
              email={f.user.email}
              employeeId={f.employeeId}
              designation={f.designation}
              assignedCount={f._count.assignments}
              maxCapacity={f.maxCapacity}
              departmentCode={data.department.code}
            />
          ))}
        </div>
      </div>

      {/* Students by Academic Year */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            Department Students
          </h2>
          <FilterPanel
            filters={[
              {
                key: "year",
                label: "All Academic Years",
                value: yearFilter,
                onChange: setYearFilter,
                options: [
                  { label: "First Year", value: AcademicYear.FIRST_YEAR },
                  { label: "Second Year", value: AcademicYear.SECOND_YEAR },
                  { label: "Third Year", value: AcademicYear.THIRD_YEAR },
                  { label: "Final Year", value: AcademicYear.FINAL_YEAR },
                ],
              },
            ]}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStudents.map((s) => (
            <StudentCard
              key={s.id}
              name={s.user.name}
              email={s.user.email}
              registrationNumber={s.registrationNumber}
              academicYear={s.academicYear}
              githubUsername={s.githubAccount?.githubUsername}
              githubStatus={s.githubAccount?.status}
              repoCount={s.githubAccount?._count.repositories ?? 0}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
