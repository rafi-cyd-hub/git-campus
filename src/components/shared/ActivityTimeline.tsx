import { GitCommitHorizontal, GitPullRequest, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface TimelineItem {
  id: string;
  type: "commit" | "pr";
  title: string;
  repoName: string;
  timestamp: string | Date;
  url: string;
  meta?: string;
}

export function ActivityTimeline({ items }: { items: TimelineItem[] }) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-slate-500 py-4 text-center">
        No recorded commits or pull requests yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700">
              {item.type === "commit" ? (
                <GitCommitHorizontal className="h-4 w-4 text-blue-600" />
              ) : (
                <GitPullRequest className="h-4 w-4 text-purple-600" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">
                {item.title}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{item.repoName}</span>
                {item.meta && <Badge variant="secondary">{item.meta}</Badge>}
                <span>{new Date(item.timestamp).toLocaleString()}</span>
              </div>
            </div>
          </div>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
          >
            GitHub <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      ))}
    </div>
  );
}
