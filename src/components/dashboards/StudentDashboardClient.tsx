"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FolderGit2,
  GitCommitHorizontal,
  GitPullRequest,
  KanbanSquare,
  Link2,
  RefreshCw,
  Unlink,
} from "lucide-react";
import { ProjectStatus } from "@prisma/client";
import { StatCard } from "@/components/shared/StatCard";
import { RepositoryCard, RepositoryCardData } from "@/components/shared/RepositoryCard";
import {
  CalendarDayData,
  ContributionCalendar,
} from "@/components/shared/ContributionCalendar";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StudentDashboardData {
  profile: {
    id: string;
    registrationNumber: string;
    academicYear: string;
    batch: string | null;
    section: string | null;
    user: { id: string; name: string; email: string; lastLoginAt: string | null };
    department: { name: string; code: string };
    projectAssignments: Array<{
      project: {
        id: string;
        code: string;
        title: string;
        status: ProjectStatus;
      };
    }>;
    assignments: Array<{
      faculty: { user: { name: string; email: string } };
    }>;
    githubAccount: {
      id: string;
      githubUsername: string;
      status: string;
      lastSyncAt: string | null;
      lastSyncError: string | null;
      repositories: RepositoryCardData[];
    } | null;
  };
  githubConfigured: boolean;
  stats: {
    totalRepos: number;
    totalCommits: number;
    totalPRs: number;
    totalIssues: number;
    assignedProjects: number;
    githubConnected: boolean;
  };
}

export function StudentDashboardClient() {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [calendar, setCalendar] = useState<{
    connected: boolean;
    status: string;
    lastSyncAt: string | null;
    lastSyncError: string | null;
    historyCoverageStart: string | null;
    summary?: { weeklyTotal: number; monthlyTotal: number };
    days: CalendarDayData[];
  } | null>(null);
  const [loginHistory, setLoginHistory] = useState<{
    successfulLoginCount: number;
    lastSuccessfulLoginAt: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, actRes, loginRes] = await Promise.all([
        fetch("/api/dashboard"),
        fetch("/api/activities"),
        fetch("/api/auth/login-history"),
      ]);
      const [dashJson, actJson, loginJson] = await Promise.all([
        dashRes.json(),
        actRes.json(),
        loginRes.json(),
      ]);
      if (!dashJson.success) {
        setError(dashJson.error || "Failed to load student dashboard");
        return;
      }
      setData(dashJson.data);
      if (actJson.success) setCalendar(actJson.data);
      if (loginJson.success) setLoginHistory(loginJson.data);
    } catch {
      setError("Network error loading student dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleConnectGitHub() {
    setActionMessage(null);
    const res = await fetch("/api/github/connect", { method: "POST" });
    const json = await res.json();
    if (!json.success) {
      setActionMessage(json.error || "GitHub App is not configured.");
      return;
    }
    window.location.href = json.data.url;
  }

  async function handleSyncNow() {
    setActionMessage(null);
    const res = await fetch("/api/github/sync", { method: "POST" });
    const json = await res.json();
    if (!json.success) {
      setActionMessage(json.error || "Sync failed");
      return;
    }
    setActionMessage("GitHub synchronization job queued.");
  }

  async function handleDisconnect() {
    await fetch("/api/github/disconnect", { method: "POST" });
    setDisconnectOpen(false);
    loadData();
  }

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !data) return <ErrorState message={error || "Unavailable"} onRetry={loadData} />;

  const gh = data.profile.githubAccount;
  const mentor = data.profile.assignments[0]?.faculty.user;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome, {data.profile.user.name}
          </h1>
          <p className="text-sm text-slate-500">
            {data.profile.registrationNumber} · {data.profile.department.code} ·{" "}
            {data.profile.academicYear.replace("_", " ")}
            {data.profile.section ? ` · Sec ${data.profile.section}` : ""}
            {data.profile.batch ? ` · Batch ${data.profile.batch}` : ""}
            {mentor ? ` · Mentor: ${mentor.name}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.stats.githubConnected ? (
            <>
              <Badge variant="green">@{gh?.githubUsername}</Badge>
              <Button variant="outline" size="sm" onClick={handleSyncNow}>
                <RefreshCw className="h-4 w-4" /> Sync GitHub
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-red-600"
                onClick={() => setDisconnectOpen(true)}
              >
                <Unlink className="h-4 w-4" /> Disconnect
              </Button>
            </>
          ) : (
            <Button onClick={handleConnectGitHub}>
              <Link2 className="h-4 w-4" /> Connect GitHub Account
            </Button>
          )}
        </div>
      </div>

      {actionMessage && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
          {actionMessage}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Authorized Repositories"
          value={data.stats.totalRepos}
          icon={FolderGit2}
          accent="blue"
        />
        <StatCard
          title="Assigned Projects"
          value={data.stats.assignedProjects}
          icon={KanbanSquare}
          accent="purple"
        />
        <StatCard
          title="Recorded Commits"
          value={data.stats.totalCommits}
          icon={GitCommitHorizontal}
          accent="green"
        />
        <StatCard
          title="PRs & Issues"
          value={data.stats.totalPRs}
          subtitle={`${data.stats.totalIssues} GitHub issues`}
          icon={GitPullRequest}
          accent="orange"
        />
        <StatCard
          title="CAMPUSGIT App Logins"
          value={loginHistory?.successfulLoginCount ?? 0}
          subtitle={
            loginHistory?.lastSuccessfulLoginAt
              ? `Last: ${new Date(loginHistory.lastSuccessfulLoginAt).toLocaleDateString()}`
              : "App logins only"
          }
          icon={Link2}
          accent="cyan"
        />
      </div>

      {calendar && <ContributionCalendar {...calendar} />}

      {data.profile.projectAssignments.length > 0 && (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Assigned Academic Projects</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {data.profile.projectAssignments.map(({ project }) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:bg-slate-50"
              >
                <div>
                  <span className="font-semibold text-blue-700">
                    {project.title}
                  </span>
                  <div className="font-mono text-slate-400">{project.code}</div>
                </div>
                <Badge variant="purple">{project.status}</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          My Authorized Repositories
        </h2>
        {(gh?.repositories.length ?? 0) === 0 ? (
          <EmptyState
            title="No Repositories Synced"
            description="Connect your GitHub account to synchronize your authorized repositories and technology tags."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {gh!.repositories.map((repo) => (
              <RepositoryCard key={repo.id} repo={repo} />
            ))}
          </div>
        )}
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>CAMPUSGIT Login Activity Notice</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-slate-600">
          CAMPUSGIT application login counts track your sign-ins to this RGMCET
          platform and are separate from your GitHub contribution calendar.
        </CardContent>
      </Card>

      <ConfirmDialog
        open={disconnectOpen}
        onOpenChange={setDisconnectOpen}
        title="Disconnect GitHub Account"
        description="Disconnecting revokes stored GitHub tokens from CAMPUSGIT. Existing synced metadata will remain unless removed by an administrator."
        confirmLabel="Disconnect GitHub"
        destructive
        onConfirm={handleDisconnect}
      />
    </div>
  );
}
