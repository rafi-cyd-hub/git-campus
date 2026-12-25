"use client";

import { useCallback, useEffect, useState } from "react";
import { RepositoryCard, RepositoryCardData } from "@/components/shared/RepositoryCard";
import { SearchBar } from "@/components/shared/SearchBar";
import { FilterPanel } from "@/components/shared/FilterPanel";
import { Pagination } from "@/components/shared/Pagination";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";

export default function RepositoriesPage() {
  const [items, setItems] = useState<RepositoryCardData[]>([]);
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("");
  const [visibility, setVisibility] = useState("");
  const [sortBy, setSortBy] = useState("updated");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRepos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "12",
        sortBy,
      });
      if (search) qs.set("search", search);
      if (language) qs.set("language", language);
      if (visibility) qs.set("visibility", visibility);

      const res = await fetch(`/api/repositories?${qs.toString()}`);
      const json = await res.json();
      if (!json.success) {
        setError(json.error || "Failed to load repositories");
        return;
      }
      setItems(json.data.items);
      setTotalPages(json.data.totalPages || 1);
    } catch {
      setError("Network error loading repositories");
    } finally {
      setLoading(false);
    }
  }, [page, search, language, visibility, sortBy]);

  useEffect(() => {
    loadRepos();
  }, [loadRepos]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Repositories</h1>
        <p className="text-sm text-slate-500">
          Authorized GitHub repositories within your role scope
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchBar
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search repository name..."
        />
        <FilterPanel
          filters={[
            {
              key: "language",
              label: "All Languages",
              value: language,
              onChange: (v) => {
                setLanguage(v);
                setPage(1);
              },
              options: [
                { label: "TypeScript", value: "TypeScript" },
                { label: "JavaScript", value: "JavaScript" },
                { label: "Python", value: "Python" },
                { label: "Java", value: "Java" },
                { label: "Go", value: "Go" },
              ],
            },
            {
              key: "visibility",
              label: "All Visibility",
              value: visibility,
              onChange: (v) => {
                setVisibility(v);
                setPage(1);
              },
              options: [
                { label: "Public", value: "public" },
                { label: "Private", value: "private" },
              ],
            },
            {
              key: "sortBy",
              label: "Sort: Recently Updated",
              value: sortBy,
              onChange: setSortBy,
              options: [
                { label: "Most Stars", value: "stars" },
                { label: "Name (A-Z)", value: "name" },
              ],
            },
          ]}
        />
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadRepos} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No Repositories Found"
          description="No repositories match your current filters or scope."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((repo) => (
              <RepositoryCard key={repo.id} repo={repo} />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
