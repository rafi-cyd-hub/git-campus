"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ExternalLink, GitPullRequest, Milestone, CircleDot } from "lucide-react";
import { ProjectStatus, Role } from "@prisma/client";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ProjectDetail {
  id: string;
  code: string;
  title: string;
  description: string | null;
  status: ProjectStatus;
  techStackSummary: string | null;
  readmeSummary: string | null;
  department: { id: string; code: string; name: string };
  facultyAssignments: Array<{
    faculty: { id: string; employeeId: string; user: { name: string } };
  }>;
  studentAssignments: Array<{
    student: { id: string; registrationNumber: string; user: { name: string } };
  }>;
  repositories: Array<{
    repository: {
      id: string;
      fullName: string;
      htmlUrl: string;
      issues: Array<{
        id: string;
        issueNumber: number;
        title: string;
        state: string;
        htmlUrl: string;
      }>;
      milestones: Array<{
        id: string;
        number: number;
        title: string;
        state: string;
        openIssues: number;
        closedIssues: number;
      }>;
      pullRequests: Array<{
        id: string;
        prNumber: number;
        title: string;
        state: string;
        htmlUrl: string;
        reviews: Array<{ id: string; reviewerUsername: string; state: string }>;
      }>;
    };
  }>;
}

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [projRes, meRes] = await Promise.all([
        fetch(`/api/projects/${params.id}`),
        fetch("/api/auth/me"),
      ]);
      const [projJson, meJson] = await Promise.all([
        projRes.json(),
        meRes.json(),
      ]);
      if (!projJson.success) {
        setError(projJson.error || "Unable to load project");
        return;
      }
      setProject(projJson.data);
      if (meJson.success) setRole(meJson.data.user?.role ?? null);
    } catch {
      setError("Network error loading project");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  async function handleStatusChange(nextStatus: ProjectStatus) {
    await fetch(`/api/projects/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    loadProject();
  }

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !project) return <ErrorState message={error || "Not found"} onRetry={loadProject} />;

  const canEdit =
    role === Role.SUPER_ADMIN || role === Role.HOD || role === Role.FACULTY;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Projects
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{project.title}</h1>
            <Badge variant="purple">{project.status}</Badge>
          </div>
          <p className="text-xs font-mono text-slate-500">
            {project.code} · {project.department.code} — {project.department.name}
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ProjectStatus.APPROVED,
                ProjectStatus.ACTIVE,
                ProjectStatus.COMPLETED,
                ProjectStatus.ARCHIVED,
              ] as ProjectStatus[]
            ).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={project.status === st ? "default" : "outline"}
                onClick={() => handleStatusChange(st)}
              >
                {st}
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Faculty Guides</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {project.facultyAssignments.length === 0 ? (
              <p className="text-slate-500">No faculty guides assigned yet.</p>
            ) : (
              project.facultyAssignments.map((fa) => (
                <div key={fa.faculty.id}>
                  <strong>{fa.faculty.user.name}</strong> ({fa.faculty.employeeId})
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Student Team</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {project.studentAssignments.length === 0 ? (
              <p className="text-slate-500">No students assigned yet.</p>
            ) : (
              project.studentAssignments.map((sa) => (
                <div key={sa.student.id}>
                  <strong>{sa.student.user.name}</strong> (
                  {sa.student.registrationNumber})
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {project.repositories.map(({ repository }) => (
        <Card key={repository.id} className="bg-white">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{repository.fullName}</CardTitle>
              <a
                href={repository.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                GitHub <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <h4 className="font-semibold text-slate-800 flex items-center gap-1.5 mb-2">
                <Milestone className="h-3.5 w-3.5 text-purple-600" />
                GitHub Milestones ({repository.milestones.length})
              </h4>
              {repository.milestones.length === 0 ? (
                <p className="text-slate-500">No milestones synced.</p>
              ) : (
                <div className="space-y-1">
                  {repository.milestones.map((m) => (
                    <div key={m.id} className="flex justify-between">
                      <span>
                        #{m.number} {m.title}
                      </span>
                      <span className="text-slate-500">
                        {m.closedIssues} closed / {m.openIssues} open
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-slate-800 flex items-center gap-1.5 mb-2">
                <CircleDot className="h-3.5 w-3.5 text-emerald-600" />
                GitHub Issues ({repository.issues.length})
              </h4>
              {repository.issues.length === 0 ? (
                <p className="text-slate-500">No issues synced.</p>
              ) : (
                <div className="space-y-1">
                  {repository.issues.slice(0, 8).map((iss) => (
                    <div key={iss.id} className="flex justify-between gap-2">
                      <a
                        href={iss.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-700 hover:underline truncate"
                      >
                        #{iss.issueNumber} {iss.title}
                      </a>
                      <Badge variant={iss.state === "open" ? "green" : "secondary"}>
                        {iss.state}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-slate-800 flex items-center gap-1.5 mb-2">
                <GitPullRequest className="h-3.5 w-3.5 text-blue-600" />
                Pull Requests &amp; Reviews ({repository.pullRequests.length})
              </h4>
              {repository.pullRequests.length === 0 ? (
                <p className="text-slate-500">No pull requests synced.</p>
              ) : (
                <div className="space-y-1">
                  {repository.pullRequests.slice(0, 8).map((pr) => (
                    <div key={pr.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        #{pr.prNumber} {pr.title} ({pr.reviews.length} review(s))
                      </span>
                      <Badge variant="purple">{pr.state}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
