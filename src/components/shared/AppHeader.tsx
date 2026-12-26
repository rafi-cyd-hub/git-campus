"use client";

import Image from "next/image";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Role } from "@prisma/client";
import { UserProfileMenu } from "./UserProfileMenu";
import { Button } from "@/components/ui/button";
import { getDashboardPathForRole } from "@/lib/rbac";

interface AppHeaderProps {
  user: {
    name: string;
    email: string;
    role: Role;
  };
  onMenuToggle?: () => void;
}

export function AppHeader({ user, onMenuToggle }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2 text-white sm:px-6 shadow-sm">
      <div className="flex items-center gap-3 shrink-0">
        {onMenuToggle && (
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden text-white hover:bg-slate-800 hover:text-white"
            onClick={onMenuToggle}
            aria-label="Toggle navigation"
          >
            <Menu className="h-5 w-5" />
          </Button>
        )}
        <Link
          href={getDashboardPathForRole(user.role)}
          className="flex items-center gap-2.5 group"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 shadow-xs">
            <Image
              src="/images/rgmcet-logo.jpg"
              alt="RGMCET Official Logo"
              width={40}
              height={40}
              className="h-9 w-9 object-contain"
              priority
            />
          </div>
          <span className="hidden sm:inline-block rounded bg-blue-600/25 border border-blue-400/40 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-blue-200">
            CAMPUSGIT
          </span>
        </Link>
      </div>

      <div className="flex-1 text-center min-w-0 px-2">
        <h1 className="truncate text-xs sm:text-sm md:text-base font-bold tracking-wide uppercase text-white">
          RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING &amp; TECHNOLOGY
        </h1>
        <p className="text-[10px] sm:text-xs font-semibold tracking-widest uppercase text-slate-300">
          (AUTONOMOUS)
        </p>
      </div>

      <div className="shrink-0">
        <UserProfileMenu user={user} />
      </div>
    </header>
  );
}
