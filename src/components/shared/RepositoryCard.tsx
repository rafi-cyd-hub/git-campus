import Link from "next/link";
import {
  ExternalLink,
  GitFork,
  GitPullRequest,
  GitCommitHorizontal,
  Lock,
  Globe,
  Star,
} from "lucide-react";
import { TechCategory } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TechnologyTag } from "./TechnologyTag";

export interface RepositoryCardData {
  id: string;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  language: string | null;
  isPrivate: boolean;
  starsCount: number;
  forksCount: number;
  pushedAt: string | Date | null;
  lastCommitMessage?: string | null;
  lastCommitAt?: string | Date | null;
  technologies?: Array<{
    evidenceSource: string;
    technologyTag: {
      id: string;
      name: string;
      category: TechCategory;
    };
  }>;
  _count?: {
    commits: number;
    pullRequests: number;
  };
}

export function RepositoryCard({ repo }: { repo: RepositoryCardData }) {
  const updatedStr = repo.pushedAt
    ? new Date(repo.pushedAt).toLocaleDateString()
    : "Unknown";

  return (
    <Card className="bg-slate-50/70 hover:bg-white transition-colors flex flex-col justify-between">
      <CardContent className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/repositories/${repo.id}`}
              className="text-sm font-semibold text-blue-700 hover:underline truncate block"
            >
              {repo.name}
            </Link>
            <p className="text-xs text-slate-500 truncate">{repo.fullName}</p>
          </div>
          <Badge variant={repo.isPrivate ? "orange" : "green"} className="shrink-0">
            {repo.isPrivate ? (
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3" /> Private
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Globe className="h-3 w-3" /> Public
              </span>
            )}
          </Badge>
        </div>

        <p className="text-xs text-slate-600 line-clamp-2 min-h-[2rem]">
          {repo.description || "No repository description provided."}
        </p>

        {repo.lastCommitMessage && (
          <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600 truncate">
            <span className="font-medium text-slate-700">Latest commit: </span>
            {repo.lastCommitMessage}
          </div>
        )}

        {repo.technologies && repo.technologies.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {repo.technologies.slice(0, 6).map((t) => (
              <TechnologyTag
                key={t.technologyTag.id}
                name={t.technologyTag.name}
                category={t.technologyTag.category}
                evidenceSource={t.evidenceSource}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            {repo.language && (
              <span className="font-medium text-slate-700">{repo.language}</span>
            )}
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5" /> {repo.starsCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <GitFork className="h-3.5 w-3.5" /> {repo.forksCount}
            </span>
            {repo._count && (
              <>
                <span className="inline-flex items-center gap-1">
                  <GitCommitHorizontal className="h-3.5 w-3.5" />{" "}
                  {repo._count.commits}
                </span>
                <span className="inline-flex items-center gap-1">
                  <GitPullRequest className="h-3.5 w-3.5" />{" "}
                  {repo._count.pullRequests}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px]">Updated {updatedStr}</span>
            <a
              href={repo.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
            >
              View Repository <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
