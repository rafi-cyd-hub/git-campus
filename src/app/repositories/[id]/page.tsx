"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  CircleDot,
  ExternalLink,
  GitBranch,
  Milestone,
  RefreshCw,
  Users,
} from "lucide-react";
import { TechCategory } from "@prisma/client";
import { TechnologyTag } from "@/components/shared/TechnologyTag";
import { ActivityTimeline, TimelineItem } from "@/components/shared/ActivityTimeline";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface RepoDetail {
  id: string;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  language: string | null;
  isPrivate: boolean;
  isArchived: boolean;
  hasReadme: boolean;
  branchesCount: number;
  releasesCount: number;
  lastWorkflowStatus: string | null;
  starsCount: number;
  forksCount: number;
  technologies: Array<{
    id: string;
    evidenceSource: string;
    technologyTag: { id: string; name: string; category: TechCategory };
  }>;
  scans: Array<{
    id: string;
    status: string;
    trigger: string;
    detectedCount: number;
    createdAt: string;
  }>;
  commits: Array<{
    id: string;
    sha: string;
    message: string;
    authorName: string;
    committedAt: string;
    htmlUrl: string;
  }>;
  pullRequests: Array<{
    id: string;
    prNumber: number;
    title: string;
    state: string;
    createdAt: string;
    htmlUrl: string;
    reviews?: Array<{ id: string; reviewerUsername: string; state: string }>;
  }>;
  issues?: Array<{
    id: string;
    issueNumber: number;
    title: string;
    state: string;
    htmlUrl: string;
    milestone?: { title: string; number: number } | null;
  }>;
  milestones?: Array<{
    id: string;
    number: number;
    title: string;
    state: string;
    openIssues: number;
    closedIssues: number;
  }>;
  branches?: Array<{ id: string; name: string; isProtected: boolean }>;
  collaborators?: Array<{ id: string; githubUsername: string; permission: string }>;
  projectLinks?: Array<{
    project: { id: string; code: string; title: string; status: string };
  }>;
}

export default function RepositoryDetailPage() {
  const params = useParams<{ id: string }>();
  const [repo, setRepo] = useState<RepoDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scanMsg, setScanMsg] = useState<string | null>(null);

  const loadRepo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/repositories/${params.id}`);
      const json = await res.json();
      if (!json.success) {
        setError(json.error || "Failed to load repository details");
        return;
      }
      setRepo(json.data);
    } catch {
      setError("Network error loading repository");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    loadRepo();
  }, [loadRepo]);

  async function handleRescan() {
    setScanMsg(null);
    const res = await fetch("/api/repository-scans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repositoryId: params.id }),
    });
    const json = await res.json();
    if (json.success) {
      setScanMsg("Technology-stack rescan queued.");
    }
  }

  async function handleToggleArchive() {
    if (!repo) return;
    const res = await fetch(`/api/repositories/${repo.id}/archive`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: !repo.isArchived }),
    });
    const json = await res.json();
    if (json.success) {
      loadRepo();
    } else {
      setScanMsg(json.error || "Unable to update archive status");
    }
  }

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !repo) return <ErrorState message={error || "Not found"} onRetry={loadRepo} />;

  const timeline: TimelineItem[] = [
    ...repo.commits.map((c) => ({
      id: `c-${c.id}`,
      type: "commit" as const,
      title: c.message,
      repoName: `${c.sha.slice(0, 7)} by ${c.authorName}`,
      timestamp: c.committedAt,
      url: c.htmlUrl,
    })),
    ...repo.pullRequests.map((p) => ({
      id: `p-${p.id}`,
      type: "pr" as const,
      title: `#${p.prNumber} ${p.title}`,
      repoName: repo.name,
      timestamp: p.createdAt,
      url: p.htmlUrl,
      meta: `${p.state}${p.reviews?.length ? ` · ${p.reviews.length} review(s)` : ""}`,
    })),
  ].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/repositories"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Repositories
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{repo.fullName}</h1>
            {repo.isArchived && <Badge variant="orange">Archived</Badge>}
            {repo.hasReadme && <Badge variant="green">README Present</Badge>}
            {repo.lastWorkflowStatus && (
              <Badge variant="cyan">CI: {repo.lastWorkflowStatus}</Badge>
            )}
          </div>
          <p className="text-sm text-slate-600">
            {repo.description || "No description provided."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRescan}>
            <RefreshCw className="h-4 w-4" /> Rescan Tech Stack
          </Button>
          <Button variant="outline" size="sm" onClick={handleToggleArchive}>
            <Archive className="h-4 w-4" />{" "}
            {repo.isArchived ? "Unarchive" : "Archive"}
          </Button>
          <Button size="sm" asChild>
            <a href={repo.htmlUrl} target="_blank" rel="noopener noreferrer">
              View on GitHub <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </div>

      {scanMsg && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
          {scanMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <GitBranch className="h-4 w-4 text-blue-600" />
              Branches ({repo.branches?.length ?? repo.branchesCount})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5 text-xs">
            {(repo.branches?.length ?? 0) === 0 ? (
              <p className="text-slate-500">No branch metadata synced yet.</p>
            ) : (
              repo.branches!.map((b) => (
                <Badge key={b.id} variant={b.isProtected ? "green" : "secondary"}>
                  {b.name}
                  {b.isProtected ? " (protected)" : ""}
                </Badge>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-purple-600" />
              Collaborators ({repo.collaborators?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5 text-xs">
            {(repo.collaborators?.length ?? 0) === 0 ? (
              <p className="text-slate-500">No collaborators synced yet.</p>
            ) : (
              repo.collaborators!.map((c) => (
                <Badge key={c.id} variant="purple">
                  @{c.githubUsername} ({c.permission})
                </Badge>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Detected Technologies &amp; Dependency Evidence</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {repo.technologies.length === 0 ? (
            <p className="text-xs text-slate-500">
              No technology evidence detected yet. Trigger a rescan after sync.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {repo.technologies.map((t) => (
                <TechnologyTag
                  key={t.id}
                  name={t.technologyTag.name}
                  category={t.technologyTag.category}
                  evidenceSource={t.evidenceSource}
                />
              ))}
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            Note: Tags represent deterministic dependency/file evidence detected
            in the repository and do not claim active runtime usage.
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <CircleDot className="h-4 w-4 text-emerald-600" />
              GitHub Issues ({repo.issues?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(repo.issues?.length ?? 0) === 0 ? (
              <p className="text-slate-500">No issues synced.</p>
            ) : (
              repo.issues!.slice(0, 12).map((iss) => (
                <div
                  key={iss.id}
                  className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5"
                >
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
              ))
            )}
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Milestone className="h-4 w-4 text-orange-600" />
              GitHub Milestones ({repo.milestones?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(repo.milestones?.length ?? 0) === 0 ? (
              <p className="text-slate-500">No milestones synced.</p>
            ) : (
              repo.milestones!.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between border-b border-slate-100 pb-1.5"
                >
                  <span className="font-medium text-slate-800">
                    #{m.number} {m.title}
                  </span>
                  <span className="text-slate-500">
                    {m.closedIssues} closed / {m.openIssues} open
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Commits &amp; Pull Requests</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityTimeline items={timeline} />
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Scan History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {repo.scans.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between border-b border-slate-100 pb-2"
            >
              <span>
                Trigger: <strong>{s.trigger}</strong> · {s.detectedCount} tags
              </span>
              <div className="flex items-center gap-2">
                <Badge variant={s.status === "COMPLETED" ? "green" : "secondary"}>
                  {s.status}
                </Badge>
                <span className="text-slate-400">
                  {new Date(s.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
