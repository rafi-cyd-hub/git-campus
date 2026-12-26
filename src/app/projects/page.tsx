"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { KanbanSquare, Plus } from "lucide-react";
import { AcademicYear, ProjectStatus, Role } from "@prisma/client";
import { SearchBar } from "@/components/shared/SearchBar";
import { FilterPanel } from "@/components/shared/FilterPanel";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ProjectItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  status: ProjectStatus;
  academicYear: AcademicYear | null;
  batch: string | null;
  section: string | null;
  department: { id: string; code: string; name: string };
  facultyAssignments: Array<{ faculty: { user: { name: string } } }>;
  studentAssignments: Array<{ student: { user: { name: string } } }>;
  repositories: Array<{
    repository: {
      id: string;
      fullName: string;
      _count: { commits: number; pullRequests: number; issues: number };
    };
  }>;
}

const STATUS_BADGE: Record<
  ProjectStatus,
  "default" | "purple" | "green" | "cyan" | "secondary"
> = {
  PROPOSED: "secondary",
  APPROVED: "cyan",
  ACTIVE: "green",
  COMPLETED: "default",
  ARCHIVED: "purple",
};

export default function ProjectsPage() {
  const [items, setItems] = useState<ProjectItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);

  const [departments, setDepartments] = useState<
    Array<{ id: string; code: string; name: string }>
  >([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    code: "",
    description: "",
    departmentId: "",
    academicYear: AcademicYear.FINAL_YEAR as AcademicYear,
    batch: "",
    section: "",
    techStackSummary: "",
  });
  const [formError, setFormError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (statusFilter) qs.set("status", statusFilter);
      const [projRes, meRes, deptRes] = await Promise.all([
        fetch(`/api/projects?${qs.toString()}`),
        fetch("/api/auth/me"),
        fetch("/api/departments?pageSize=100"),
      ]);
      const [projJson, meJson, deptJson] = await Promise.all([
        projRes.json(),
        meRes.json(),
        deptRes.json(),
      ]);
      if (!projJson.success) {
        setError(projJson.error || "Failed to load projects");
        return;
      }
      setItems(projJson.data.items || []);
      if (meJson.success) setRole(meJson.data.user?.role ?? null);
      if (deptJson.success) setDepartments(deptJson.data.items || []);
    } catch {
      setError("Network error loading projects");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        departmentId: form.departmentId || undefined,
      }),
    });
    const json = await res.json();
    if (!json.success) {
      setFormError(json.error || "Failed to create project");
      return;
    }
    setModalOpen(false);
    setForm({
      title: "",
      code: "",
      description: "",
      departmentId: "",
      academicYear: AcademicYear.FINAL_YEAR,
      batch: "",
      section: "",
      techStackSummary: "",
    });
    loadProjects();
  }

  const canCreate =
    role === Role.SUPER_ADMIN || role === Role.HOD || role === Role.FACULTY;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Institutional Software Projects
          </h1>
          <p className="text-sm text-slate-500">
            Academic project lifecycle (Proposed → Approved → Active → Completed →
            Archived)
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Register Project
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search project title or code..."
        />
        <FilterPanel
          filters={[
            {
              key: "status",
              label: "All Statuses",
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: "Proposed", value: ProjectStatus.PROPOSED },
                { label: "Approved", value: ProjectStatus.APPROVED },
                { label: "Active", value: ProjectStatus.ACTIVE },
                { label: "Completed", value: ProjectStatus.COMPLETED },
                { label: "Archived", value: ProjectStatus.ARCHIVED },
              ],
            },
          ]}
        />
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProjects} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No Projects Found"
          description="Register academic projects and link student teams, faculty guides, and GitHub repositories."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((p) => (
            <Card key={p.id} className="bg-slate-50/70 hover:bg-white transition-colors">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/projects/${p.id}`}
                      className="text-sm font-semibold text-blue-700 hover:underline flex items-center gap-1.5"
                    >
                      <KanbanSquare className="h-4 w-4" />
                      {p.title}
                    </Link>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      {p.code} · {p.department.code}
                      {p.section ? ` · Sec ${p.section}` : ""}
                    </p>
                  </div>
                  <Badge variant={STATUS_BADGE[p.status]}>{p.status}</Badge>
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">
                  {p.description || "No description provided."}
                </p>
                <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-200 text-xs text-slate-500">
                  <span>
                    {p.facultyAssignments.length} Guide(s) ·{" "}
                    {p.studentAssignments.length} Student(s)
                  </span>
                  <span>{p.repositories.length} Linked Repo(s)</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Register Institutional Project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateProject} className="space-y-3">
            {formError && <p className="text-xs text-red-600">{formError}</p>}
            <div className="space-y-1">
              <Label>Project Title</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Project Code</Label>
                <Input
                  required
                  placeholder="CSE-2026-P01"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Academic Year</Label>
                <select
                  value={form.academicYear}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      academicYear: e.target.value as AcademicYear,
                    })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value={AcademicYear.FIRST_YEAR}>First Year</option>
                  <option value={AcademicYear.SECOND_YEAR}>Second Year</option>
                  <option value={AcademicYear.THIRD_YEAR}>Third Year</option>
                  <option value={AcademicYear.FINAL_YEAR}>Final Year</option>
                </select>
              </div>
            </div>
            {role === Role.SUPER_ADMIN && (
              <div className="space-y-1">
                <Label>Department</Label>
                <select
                  required
                  value={form.departmentId}
                  onChange={(e) =>
                    setForm({ ...form, departmentId: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">Select department...</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Batch (optional)</Label>
                <Input
                  placeholder="2023-2027"
                  value={form.batch}
                  onChange={(e) => setForm({ ...form, batch: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Section (optional)</Label>
                <Input
                  placeholder="A"
                  value={form.section}
                  onChange={(e) => setForm({ ...form, section: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Technology Stack Summary</Label>
              <Input
                placeholder="Next.js, TypeScript, PostgreSQL"
                value={form.techStackSummary}
                onChange={(e) =>
                  setForm({ ...form, techStackSummary: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Create Project</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
