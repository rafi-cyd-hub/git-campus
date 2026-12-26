"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  FolderGit2,
  GitBranch,
  Plus,
  ServerCrash,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AcademicYear, AccountStatus, Role } from "@prisma/client";
import { ColumnDef } from "@tanstack/react-table";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable } from "@/components/shared/DataTable";
import { SearchBar } from "@/components/shared/SearchBar";
import { FilterPanel } from "@/components/shared/FilterPanel";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { Pagination } from "@/components/shared/Pagination";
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

interface DepartmentItem {
  id: string;
  name: string;
  code: string;
  status: AccountStatus;
  hod?: { id: string; name: string; email: string } | null;
  _count: { faculty: number; students: number };
}

interface UserItem {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  department?: { id: string; name: string; code: string } | null;
}

interface SystemHealth {
  databaseConnected: boolean;
  githubConfigured: boolean;
  emailConfigured: boolean;
  failedSyncJobs: Array<{
    id: string;
    jobType: string;
    targetId: string;
    lastError: string | null;
    updatedAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    createdAt: string;
    actor?: { name: string; email: string; role: Role } | null;
  }>;
}

export function SuperAdminDashboardClient() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<
    "overview" | "departments" | "users" | "assignments" | "health"
  >("overview");
  const [assignments, setAssignments] = useState<
    Array<{
      id: string;
      assignedAt: string;
      faculty: {
        employeeId: string;
        user: { name: string };
        department: { code: string };
      };
      student: {
        registrationNumber: string;
        user: { name: string };
      };
    }>
  >([]);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (
      t === "departments" ||
      t === "users" ||
      t === "assignments" ||
      t === "health"
    ) {
      setActiveTab(t);
    } else if (!t) {
      setActiveTab("overview");
    }
  }, [searchParams]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [githubConfigured, setGithubConfigured] = useState(false);

  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [health, setHealth] = useState<SystemHealth | null>(null);

  // Dialogs
  const [deptDialogOpen, setDeptDialogOpen] = useState(false);
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: Role.STUDENT as Role,
    departmentId: "",
    employeeId: "",
    designation: "Assistant Professor",
    maxCapacity: 20,
    githubUsername: "",
    registrationNumber: "",
    academicYear: AcademicYear.FIRST_YEAR as AcademicYear,
    batch: "",
    section: "",
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [bootstrapDialogOpen, setBootstrapDialogOpen] = useState(false);
  const [bootstrapPassword, setBootstrapPassword] = useState("");
  const [bootstrapSubmitting, setBootstrapSubmitting] = useState(false);
  const [bootstrapResult, setBootstrapResult] = useState<Array<{
    role: Role;
    name: string;
    email: string;
    departmentCode?: string;
    employeeId?: string;
    status: string;
  }> | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    type: "user-status" | "dept-status";
    id: string;
    nextStatus: AccountStatus;
    label: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, deptRes, userRes, healthRes, assignRes] = await Promise.all([
        fetch("/api/dashboard"),
        fetch("/api/departments?pageSize=100"),
        fetch(
          `/api/users?page=${userPage}&pageSize=15&search=${encodeURIComponent(userSearch)}&role=${encodeURIComponent(userRoleFilter)}`
        ),
        fetch("/api/admin/system-health"),
        fetch("/api/assignments?pageSize=50"),
      ]);

      const [dashJson, deptJson, userJson, healthJson, assignJson] = await Promise.all([
        dashRes.json(),
        deptRes.json(),
        userRes.json(),
        healthRes.json(),
        assignRes.json(),
      ]);

      if (dashJson.success) {
        setStats(dashJson.data.stats);
        setGithubConfigured(Boolean(dashJson.data.githubConfigured));
      }
      if (deptJson.success) setDepartments(deptJson.data.items);
      if (userJson.success) {
        setUsers(userJson.data.items);
        setUserTotalPages(userJson.data.totalPages || 1);
      }
      if (healthJson.success) setHealth(healthJson.data);
      if (assignJson.success) setAssignments(assignJson.data.items || []);
    } catch {
      setError("Failed to load Super Admin dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [userPage, userSearch, userRoleFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateDepartment(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    const res = await fetch("/api/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: deptName, code: deptCode }),
    });
    const json = await res.json();
    if (!json.success) {
      setActionError(json.error || "Failed to create department");
      return;
    }
    setDeptName("");
    setDeptCode("");
    setDeptDialogOpen(false);
    loadData();
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newUser,
        departmentId: newUser.departmentId || null,
      }),
    });
    const json = await res.json();
    if (!json.success) {
      setActionError(json.error || "Failed to create account");
      return;
    }
    setUserDialogOpen(false);
    setNewUser({
      ...newUser,
      name: "",
      email: "",
      password: "",
      employeeId: "",
      registrationNumber: "",
    });
    loadData();
  }

  async function handleConfirmStatusChange() {
    if (!confirmTarget) return;
    if (confirmTarget.type === "user-status") {
      await fetch(`/api/users/${confirmTarget.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: confirmTarget.nextStatus }),
      });
    } else {
      await fetch(`/api/departments/${confirmTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: confirmTarget.nextStatus }),
      });
    }
    setConfirmTarget(null);
    loadData();
  }

  const userColumns: ColumnDef<UserItem>[] = [
    { accessorKey: "name", header: "Name" },
    { accessorKey: "email", header: "Email" },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => <Badge variant="purple">{row.original.role}</Badge>,
    },
    {
      id: "department",
      header: "Department",
      cell: ({ row }) => row.original.department?.code || "College-wide",
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge
          variant={row.original.status === "ACTIVE" ? "green" : "secondary"}
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const nextStatus =
          row.original.status === "ACTIVE"
            ? AccountStatus.INACTIVE
            : AccountStatus.ACTIVE;
        return (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setConfirmTarget({
                type: "user-status",
                id: row.original.id,
                nextStatus,
                label: `${nextStatus === "ACTIVE" ? "Activate" : "Deactivate"} ${row.original.name}`,
              })
            }
          >
            {row.original.status === "ACTIVE" ? "Deactivate" : "Activate"}
          </Button>
        );
      },
    },
  ];

  const deptColumns: ColumnDef<DepartmentItem>[] = [
    { accessorKey: "code", header: "Code" },
    { accessorKey: "name", header: "Department Name" },
    {
      id: "hod",
      header: "HOD",
      cell: ({ row }) => row.original.hod?.name || "Unassigned",
    },
    {
      id: "counts",
      header: "Faculty / Students",
      cell: ({ row }) =>
        `${row.original._count.faculty} Faculty · ${row.original._count.students} Students`,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge
          variant={row.original.status === "ACTIVE" ? "green" : "secondary"}
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const nextStatus =
          row.original.status === "ACTIVE"
            ? AccountStatus.INACTIVE
            : AccountStatus.ACTIVE;
        return (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setConfirmTarget({
                type: "dept-status",
                id: row.original.id,
                nextStatus,
                label: `${nextStatus === "ACTIVE" ? "Activate" : "Deactivate"} ${row.original.code}`,
              })
            }
          >
            {row.original.status === "ACTIVE" ? "Deactivate" : "Activate"}
          </Button>
        );
      },
    },
  ];

  if (loading && users.length === 0) return <LoadingSkeleton rows={6} />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Super Admin Control Center
          </h1>
          <p className="text-sm text-slate-500">
            Platform administration for RGMCET CAMPUSGIT
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setActionError(null);
              setBootstrapResult(null);
              setBootstrapDialogOpen(true);
            }}
          >
            <Users className="h-4 w-4" /> Provision Principal, HODs &amp; 5 Faculty
          </Button>
          <Button variant="outline" onClick={() => setDeptDialogOpen(true)}>
            <Plus className="h-4 w-4" /> Add Department
          </Button>
          <Button onClick={() => setUserDialogOpen(true)}>
            <Plus className="h-4 w-4" /> Create Account
          </Button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ["overview", "Overview"],
            ["departments", "Departments"],
            ["users", "User Accounts"],
            ["assignments", "Faculty–Student Mappings"],
            ["health", "System Health & Audit"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={activeTab === key ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard
              title="Departments"
              value={stats.totalDepartments ?? 0}
              subtitle={`${stats.activeDepartments ?? 0} active`}
              icon={Building2}
              accent="blue"
            />
            <StatCard
              title="Institutional Accounts"
              value={stats.totalUsers ?? 0}
              subtitle={`${stats.totalFaculty ?? 0} Faculty · ${stats.totalStudents ?? 0} Students`}
              icon={Users}
              accent="purple"
            />
            <StatCard
              title="GitHub Adoption & Org"
              value={stats.connectedGitHub ?? 0}
              subtitle={`${stats.orgMembersCount ?? 0} Org members`}
              icon={GitBranch}
              accent="cyan"
            />
            <StatCard
              title="Repositories (30d Active)"
              value={`${stats.totalRepositories ?? 0} (${stats.activeRepositories ?? 0})`}
              subtitle={`${stats.publicRepositories ?? 0} public · ${stats.privateRepositories ?? 0} private`}
              icon={FolderGit2}
              accent="green"
            />
            <StatCard
              title="Institutional Projects"
              value={stats.totalProjects ?? 0}
              subtitle={`${stats.activeProjects ?? 0} active projects`}
              icon={ShieldCheck}
              accent="purple"
            />
            <StatCard
              title="Failed Sync Jobs"
              value={stats.failedJobs ?? 0}
              subtitle={
                githubConfigured
                  ? "GitHub App configured"
                  : "GitHub App env pending"
              }
              icon={ServerCrash}
              accent="orange"
            />
          </div>
        </div>
      )}

      {activeTab === "departments" && (
        <DataTable
          columns={deptColumns}
          data={departments}
          emptyMessage="No departments created yet. Click 'Add Department' to begin."
        />
      )}

      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchBar
              value={userSearch}
              onChange={(v) => {
                setUserSearch(v);
                setUserPage(1);
              }}
              placeholder="Search name, email, ID..."
            />
            <FilterPanel
              filters={[
                {
                  key: "role",
                  label: "All Roles",
                  value: userRoleFilter,
                  onChange: (v) => {
                    setUserRoleFilter(v);
                    setUserPage(1);
                  },
                  options: [
                    { label: "Principal", value: Role.PRINCIPAL },
                    { label: "HOD", value: Role.HOD },
                    { label: "Faculty", value: Role.FACULTY },
                    { label: "Student", value: Role.STUDENT },
                  ],
                },
              ]}
            />
          </div>
          <DataTable columns={userColumns} data={users} />
          <Pagination
            page={userPage}
            totalPages={userTotalPages}
            onPageChange={setUserPage}
          />
        </div>
      )}

      {activeTab === "assignments" && (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Active Faculty–Student Mappings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {assignments.length === 0 ? (
              <p className="text-slate-500">
                No active faculty–student mappings yet. HODs or Super Admin can
                assign students once Faculty and Student accounts are created.
              </p>
            ) : (
              assignments.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-2 gap-2"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {a.faculty.user.name}
                    </span>{" "}
                    ({a.faculty.employeeId} · {a.faculty.department.code}) →{" "}
                    <span className="font-semibold text-blue-700">
                      {a.student.user.name}
                    </span>{" "}
                    ({a.student.registrationNumber})
                  </div>
                  <span className="text-slate-400">
                    Assigned {new Date(a.assignedAt).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "health" && health && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Infrastructure & Integration Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span>PostgreSQL Database</span>
                <Badge variant={health.databaseConnected ? "green" : "destructive"}>
                  {health.databaseConnected ? "Connected" : "Disconnected"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>GitHub App Credentials</span>
                <Badge variant={health.githubConfigured ? "green" : "orange"}>
                  {health.githubConfigured ? "Configured" : "Not Configured"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>SMTP Email Server</span>
                <Badge variant={health.emailConfigured ? "green" : "orange"}>
                  {health.emailConfigured ? "Configured" : "Placeholder"}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-blue-600" />
                Recent Audit Logs
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {health.auditLogs.length === 0 ? (
                <p className="text-slate-500">No audit events recorded yet.</p>
              ) : (
                health.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between border-b border-slate-100 pb-2"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">
                        {log.action}
                      </span>{" "}
                      <span className="text-slate-500">({log.entityType})</span>
                    </div>
                    <span className="text-slate-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Department Dialog */}
      <Dialog open={deptDialogOpen} onOpenChange={setDeptDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create RGMCET Department</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateDepartment} className="space-y-4">
            {actionError && (
              <p className="text-xs text-red-600">{actionError}</p>
            )}
            <div className="space-y-1">
              <Label>Department Name</Label>
              <Input
                required
                placeholder="Computer Science and Engineering"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Department Code</Label>
              <Input
                required
                placeholder="CSE"
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeptDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Create Department</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create User Dialog */}
      <Dialog open={userDialogOpen} onOpenChange={setUserDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create User Account</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-3">
            {actionError && (
              <p className="text-xs text-red-600">{actionError}</p>
            )}
            <div className="space-y-1">
              <Label>Role</Label>
              <select
                value={newUser.role}
                onChange={(e) =>
                  setNewUser({ ...newUser, role: e.target.value as Role })
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value={Role.PRINCIPAL}>Dean / Director (Principal)</option>
                <option value={Role.HOD}>HOD</option>
                <option value={Role.FACULTY}>Faculty</option>
                <option value={Role.STUDENT}>Student</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Full Name</Label>
              <Input
                required
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Username / College Email</Label>
              <Input
                required
                type="text"
                placeholder="name@rgmcet.edu.in or username"
                value={newUser.email}
                onChange={(e) =>
                  setNewUser({ ...newUser, email: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Initial Password</Label>
              <Input
                required
                type="password"
                minLength={6}
                value={newUser.password}
                onChange={(e) =>
                  setNewUser({ ...newUser, password: e.target.value })
                }
              />
            </div>
            {newUser.role !== Role.PRINCIPAL && (
              <div className="space-y-1">
                <Label>Department</Label>
                <select
                  required
                  value={newUser.departmentId}
                  onChange={(e) =>
                    setNewUser({ ...newUser, departmentId: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">Select department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {newUser.role === Role.FACULTY && (
              <>
                <div className="space-y-1">
                  <Label>Employee ID</Label>
                  <Input
                    required
                    value={newUser.employeeId}
                    onChange={(e) =>
                      setNewUser({ ...newUser, employeeId: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Designation</Label>
                  <Input
                    required
                    value={newUser.designation}
                    onChange={(e) =>
                      setNewUser({ ...newUser, designation: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>GitHub Username (optional)</Label>
                  <Input
                    placeholder="faculty-github-handle"
                    value={newUser.githubUsername}
                    onChange={(e) =>
                      setNewUser({ ...newUser, githubUsername: e.target.value })
                    }
                  />
                </div>
              </>
            )}
            {newUser.role === Role.STUDENT && (
              <>
                <div className="space-y-1">
                  <Label>Registration Number</Label>
                  <Input
                    required
                    value={newUser.registrationNumber}
                    onChange={(e) =>
                      setNewUser({
                        ...newUser,
                        registrationNumber: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Academic Year</Label>
                  <select
                    value={newUser.academicYear}
                    onChange={(e) =>
                      setNewUser({
                        ...newUser,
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
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Batch (optional)</Label>
                    <Input
                      placeholder="2023-2027"
                      value={newUser.batch}
                      onChange={(e) =>
                        setNewUser({ ...newUser, batch: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Section (optional)</Label>
                    <Input
                      placeholder="A"
                      value={newUser.section}
                      onChange={(e) =>
                        setNewUser({ ...newUser, section: e.target.value })
                      }
                    />
                  </div>
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setUserDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Create Account</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Provision RGMCET College Structure Dialog */}
      <Dialog open={bootstrapDialogOpen} onOpenChange={setBootstrapDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Provision RGMCET Departments, Principal, HODs &amp; 5 Demo Faculty
            </DialogTitle>
          </DialogHeader>
          {bootstrapResult ? (
            <div className="space-y-4">
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                Provisioning completed across 6 RGMCET departments (CSE, ECE,
                EEE, MECH, CIVIL, AIDS).
              </p>
              <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                {bootstrapResult.map((acc) => (
                  <div
                    key={acc.email}
                    className="flex items-center justify-between px-3 py-2 gap-2"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {acc.email}
                      </span>{" "}
                      <span className="text-slate-500">({acc.name})</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="purple">{acc.role}</Badge>
                      <Badge
                        variant={
                          acc.status === "created" ? "green" : "secondary"
                        }
                      >
                        {acc.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <Button onClick={() => setBootstrapDialogOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setActionError(null);
                setBootstrapSubmitting(true);
                try {
                  const res = await fetch("/api/admin/bootstrap-college", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      defaultPassword: bootstrapPassword,
                    }),
                  });
                  const json = await res.json();
                  if (!json.success) {
                    setActionError(json.error || "Provisioning failed");
                    return;
                  }
                  setBootstrapResult(json.data.accounts);
                  setBootstrapPassword("");
                  loadData();
                } finally {
                  setBootstrapSubmitting(false);
                }
              }}
              className="space-y-4"
            >
              <p className="text-xs text-slate-600">
                This will create (or skip if already existing): 6 RGMCET
                departments (CSE, ECE, EEE, MECH, CIVIL, AIDS), 1 Principal
                (`principal@rgmcet.edu.in`), 6 department HODs
                (`hod.&lt;dept&gt;@rgmcet.edu.in`), and 5 demo Faculty accounts
                (`faculty1.cse@rgmcet.edu.in` through `faculty5.aids@rgmcet.edu.in`).
              </p>
              {actionError && (
                <p className="text-xs text-red-600">{actionError}</p>
              )}
              <div className="space-y-1">
                <Label>Initial Password for Provisioned Accounts (min 8 chars)</Label>
                <Input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Enter initial password"
                  value={bootstrapPassword}
                  onChange={(e) => setBootstrapPassword(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setBootstrapDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={bootstrapSubmitting}>
                  {bootstrapSubmitting ? "Provisioning..." : "Provision Accounts"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(o) => !o && setConfirmTarget(null)}
        title="Confirm Account Action"
        description={
          confirmTarget
            ? `Are you sure you want to ${confirmTarget.label}?`
            : ""
        }
        destructive={confirmTarget?.nextStatus !== AccountStatus.ACTIVE}
        onConfirm={handleConfirmStatusChange}
      />
    </div>
  );
}
