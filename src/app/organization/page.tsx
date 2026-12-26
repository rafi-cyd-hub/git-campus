"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, RefreshCw, ShieldCheck, Users, Plus } from "lucide-react";
import { Role } from "@prisma/client";
import { StatCard } from "@/components/shared/StatCard";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface OrgData {
  githubAppConfigured: boolean;
  organizations: Array<{
    id: string;
    login: string;
    name: string | null;
    htmlUrl: string | null;
    publicReposCount: number;
    privateReposCount: number;
    membersCount: number;
    lastSyncAt: string | null;
    lastSyncError: string | null;
    hasOrgToken: boolean;
    members: Array<{
      id: string;
      githubUsername: string;
      role: string;
      isVerified: boolean;
      user?: { name: string; email: string; role: Role } | null;
    }>;
    teams: Array<{
      id: string;
      name: string;
      slug: string;
      department?: { code: string; name: string } | null;
      _count: { members: number };
    }>;
  }>;
}

export default function OrganizationPage() {
  const [data, setData] = useState<OrgData | null>(null);
  const [departments, setDepartments] = useState<
    Array<{ id: string; code: string; name: string }>
  >([]);
  const [meRole, setMeRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [orgLogin, setOrgLogin] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgToken, setOrgToken] = useState("");

  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [teamOrgId, setTeamOrgId] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamDeptId, setTeamDeptId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [orgRes, deptRes, meRes] = await Promise.all([
        fetch("/api/organization"),
        fetch("/api/departments?pageSize=100"),
        fetch("/api/auth/me"),
      ]);
      const [orgJson, deptJson, meJson] = await Promise.all([
        orgRes.json(),
        deptRes.json(),
        meRes.json(),
      ]);
      if (!orgJson.success) {
        setError(orgJson.error || "Unable to load organization details");
        return;
      }
      setData(orgJson.data);
      if (deptJson.success) setDepartments(deptJson.data.items || []);
      if (meJson.success) setMeRole(meJson.data.user?.role ?? null);
    } catch {
      setError("Network error loading organization");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveOrg(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/organization", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        login: orgLogin,
        name: orgName || undefined,
        orgToken: orgToken || undefined,
      }),
    });
    const json = await res.json();
    if (!json.success) {
      setMessage(json.error || "Failed to save organization");
      return;
    }
    setOrgModalOpen(false);
    setOrgLogin("");
    setOrgName("");
    setOrgToken("");
    setMessage("GitHub Organization saved.");
    loadData();
  }

  async function handleSyncOrg(organizationId: string) {
    setMessage(null);
    const res = await fetch("/api/organization/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId }),
    });
    const json = await res.json();
    if (!json.success) {
      setMessage(json.error || "Organization sync failed");
      return;
    }
    setMessage("Organization members and teams synced from GitHub.");
    loadData();
  }

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/organization/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: teamOrgId,
        departmentId: teamDeptId || null,
        name: teamName,
      }),
    });
    const json = await res.json();
    if (!json.success) {
      setMessage(json.error || "Failed to create team");
      return;
    }
    setTeamModalOpen(false);
    setTeamName("");
    setMessage("Department GitHub team created.");
    loadData();
  }

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !data) return <ErrorState message={error || "Unavailable"} onRetry={loadData} />;

  const isAdmin = meRole === Role.SUPER_ADMIN;
  const canCreateTeam = meRole === Role.SUPER_ADMIN || meRole === Role.HOD;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            RGMCET GitHub Organization &amp; Teams
          </h1>
          <p className="text-sm text-slate-500">
            Institutional GitHub organization membership, department teams, and
            integration health
          </p>
        </div>
        <div className="flex gap-2">
          <Badge variant={data.githubAppConfigured ? "green" : "orange"}>
            <ShieldCheck className="h-3.5 w-3.5 mr-1" />
            {data.githubAppConfigured
              ? "GitHub App Configured"
              : "GitHub App Env Pending"}
          </Badge>
          {isAdmin && (
            <Button size="sm" onClick={() => setOrgModalOpen(true)}>
              <Plus className="h-4 w-4" /> Configure Organization
            </Button>
          )}
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
          {message}
        </div>
      )}

      {data.organizations.length === 0 ? (
        <EmptyState
          title="No GitHub Organization Connected"
          description="The Institutional Administrator can register the official RGMCET GitHub Organization to synchronize members and department teams."
        />
      ) : (
        data.organizations.map((org) => (
          <div key={org.id} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Organization"
                value={org.login}
                subtitle={org.name || "Official RGMCET Org"}
                icon={Building2}
                accent="blue"
              />
              <StatCard
                title="Organization Members"
                value={org.membersCount}
                icon={Users}
                accent="purple"
              />
              <StatCard
                title="Org Public Repos"
                value={org.publicReposCount}
                icon={ShieldCheck}
                accent="green"
              />
              <StatCard
                title="Org Private Repos"
                value={org.privateReposCount}
                icon={ShieldCheck}
                accent="orange"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSyncOrg(org.id)}
                >
                  <RefreshCw className="h-4 w-4" /> Sync Organization from GitHub
                </Button>
              )}
              {canCreateTeam && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setTeamOrgId(org.id);
                    setTeamModalOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Create Department Team
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="bg-white">
                <CardHeader>
                  <CardTitle>Department Teams ({org.teams.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {org.teams.length === 0 ? (
                    <p className="text-slate-500">No teams configured yet.</p>
                  ) : (
                    org.teams.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between border-b border-slate-100 pb-2"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            {t.name}
                          </span>{" "}
                          <span className="font-mono text-slate-400">
                            (@{t.slug})
                          </span>
                        </div>
                        <Badge variant="purple">
                          {t.department?.code || "Institutional"}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="bg-white">
                <CardHeader>
                  <CardTitle>Organization Members ({org.members.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs max-h-72 overflow-y-auto">
                  {org.members.length === 0 ? (
                    <p className="text-slate-500">
                      No members synced yet. Click Sync Organization to fetch
                      authorized members.
                    </p>
                  ) : (
                    org.members.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between border-b border-slate-100 pb-2"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            @{m.githubUsername}
                          </span>
                          {m.user && (
                            <span className="text-slate-500">
                              {" "}
                              — {m.user.name} ({m.user.role})
                            </span>
                          )}
                        </div>
                        <Badge variant={m.isVerified ? "green" : "secondary"}>
                          {m.isVerified ? "Verified RGMCET" : m.role}
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        ))
      )}

      <Dialog open={orgModalOpen} onOpenChange={setOrgModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Configure RGMCET GitHub Organization</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveOrg} className="space-y-3">
            <div className="space-y-1">
              <Label>GitHub Organization Login</Label>
              <Input
                required
                placeholder="rgmcet-nandyal"
                value={orgLogin}
                onChange={(e) => setOrgLogin(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Display Name</Label>
              <Input
                placeholder="RGMCET Official GitHub"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Organization Token (encrypted with AES-256-GCM)</Label>
              <Input
                type="password"
                placeholder="Optional PAT / installation token for org sync"
                value={orgToken}
                onChange={(e) => setOrgToken(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOrgModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Organization</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={teamModalOpen} onOpenChange={setTeamModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Department GitHub Team</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTeam} className="space-y-3">
            <div className="space-y-1">
              <Label>Team Name</Label>
              <Input
                required
                placeholder="CSE-2026-Batch"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Department</Label>
              <select
                value={teamDeptId}
                onChange={(e) => setTeamDeptId(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">Institutional / General</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTeamModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Create Team</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
