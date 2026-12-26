"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  FolderGit2,
  GitCommitHorizontal,
  KanbanSquare,
  LayoutDashboard,
  ShieldCheck,
  Users,
  FileSpreadsheet,
  UserCheck,
  KeyRound,
  X,
} from "lucide-react";
import { Role } from "@prisma/client";
import { cn } from "@/lib/utils";
import { CollegeBranding } from "./CollegeBranding";

export interface NavItem {
  label: string;
  href: string;
  icon:
    | "dashboard"
    | "departments"
    | "users"
    | "assignments"
    | "projects"
    | "organization"
    | "repositories"
    | "activity"
    | "reports"
    | "health"
    | "security";
}

function renderIcon(icon: NavItem["icon"]) {
  const cls = "h-4 w-4 shrink-0";
  switch (icon) {
    case "dashboard":
      return <LayoutDashboard className={cls} />;
    case "departments":
      return <Building2 className={cls} />;
    case "users":
      return <Users className={cls} />;
    case "assignments":
      return <UserCheck className={cls} />;
    case "projects":
      return <KanbanSquare className={cls} />;
    case "organization":
      return <GitCommitHorizontal className={cls} />;
    case "repositories":
      return <FolderGit2 className={cls} />;
    case "activity":
      return <GitCommitHorizontal className={cls} />;
    case "reports":
      return <FileSpreadsheet className={cls} />;
    case "health":
      return <ShieldCheck className={cls} />;
    case "security":
      return <KeyRound className={cls} />;
  }
}

export function getNavItemsForRole(role: Role): NavItem[] {
  switch (role) {
    case Role.SUPER_ADMIN:
      return [
        { label: "Admin Overview", href: "/dashboard/super-admin", icon: "dashboard" },
        { label: "Departments", href: "/dashboard/super-admin?tab=departments", icon: "departments" },
        { label: "User Accounts", href: "/dashboard/super-admin?tab=users", icon: "users" },
        { label: "Mappings", href: "/dashboard/super-admin?tab=assignments", icon: "assignments" },
        { label: "GitHub Org & Teams", href: "/organization", icon: "organization" },
        { label: "Projects", href: "/projects", icon: "projects" },
        { label: "Repositories", href: "/repositories", icon: "repositories" },
        { label: "Reports & Exports", href: "/reports", icon: "reports" },
        { label: "System Health & Logs", href: "/dashboard/super-admin?tab=health", icon: "health" },
        { label: "Security", href: "/settings/security", icon: "security" },
      ];
    case Role.PRINCIPAL:
      return [
        { label: "Dean / Director Overview", href: "/dashboard/principal", icon: "dashboard" },
        { label: "GitHub Org & Teams", href: "/organization", icon: "organization" },
        { label: "Projects", href: "/projects", icon: "projects" },
        { label: "Repositories", href: "/repositories", icon: "repositories" },
        { label: "Reports & Exports", href: "/reports", icon: "reports" },
        { label: "Security", href: "/settings/security", icon: "security" },
      ];
    case Role.HOD:
      return [
        { label: "Department Overview", href: "/dashboard/hod", icon: "dashboard" },
        { label: "Faculty & Students", href: "/dashboard/hod?tab=people", icon: "users" },
        { label: "Faculty Mapping", href: "/dashboard/hod?tab=mapping", icon: "assignments" },
        { label: "GitHub Org & Teams", href: "/organization", icon: "organization" },
        { label: "Projects", href: "/projects", icon: "projects" },
        { label: "Repositories", href: "/repositories", icon: "repositories" },
        { label: "Reports & Exports", href: "/reports", icon: "reports" },
        { label: "Security", href: "/settings/security", icon: "security" },
      ];
    case Role.FACULTY:
      return [
        { label: "Assigned Students", href: "/dashboard/faculty", icon: "dashboard" },
        { label: "Projects", href: "/projects", icon: "projects" },
        { label: "Repositories", href: "/repositories", icon: "repositories" },
        { label: "Reports & Exports", href: "/reports", icon: "reports" },
        { label: "Security", href: "/settings/security", icon: "security" },
      ];
    case Role.STUDENT:
      return [
        { label: "My Dashboard", href: "/dashboard/student", icon: "dashboard" },
        { label: "My Projects", href: "/projects", icon: "projects" },
        { label: "My Repositories", href: "/repositories", icon: "repositories" },
        { label: "My Reports", href: "/reports", icon: "reports" },
        { label: "Security & Logins", href: "/settings/security", icon: "security" },
      ];
  }
}

interface AppSidebarProps {
  role: Role;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function AppSidebar({
  role,
  mobileOpen = false,
  onCloseMobile,
}: AppSidebarProps) {
  const pathname = usePathname();
  const items = getNavItemsForRole(role);

  const navContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-slate-50/70">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-white lg:hidden">
        <CollegeBranding compact href={items[0]?.href ?? "/"} />
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
        {items.map((item) => {
          const baseHref = item.href.split("?")[0];
          const active = pathname === baseHref && !item.href.includes("?");
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-blue-50 text-blue-700 border border-blue-200/80"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              {renderIcon(item.icon)}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-200 p-4 text-[11px] text-slate-500 bg-white">
        <div className="font-semibold text-slate-700">CAMPUSGIT Platform</div>
        <div>RGMCET Nandyal (Estd. 1995)</div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
          />
          <div className="relative w-64 max-w-full bg-white">{navContent}</div>
        </div>
      )}
    </>
  );
}
