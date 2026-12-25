"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, KeyRound, User as UserIcon } from "lucide-react";
import { Role } from "@prisma/client";
import { ROLE_LABELS } from "@/lib/rbac";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface UserProfileMenuProps {
  user: {
    name: string;
    email: string;
    role: Role;
  };
}

export function UserProfileMenu({ user }: UserProfileMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left hover:bg-slate-50 transition-colors"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-xs font-semibold">
          {user.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="hidden sm:block text-left">
          <div className="text-xs font-semibold text-slate-900 leading-tight">
            {user.name}
          </div>
          <div className="text-[11px] text-slate-500 leading-tight">
            {ROLE_LABELS[user.role]}
          </div>
        </div>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-40">
          <div className="border-b border-slate-100 pb-2.5 mb-2.5">
            <div className="flex items-center gap-2">
              <UserIcon className="h-4 w-4 text-slate-400" />
              <span className="text-sm font-semibold text-slate-900 truncate">
                {user.name}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">{user.email}</p>
            <Badge className="mt-2">{ROLE_LABELS[user.role]}</Badge>
          </div>
          <div className="flex flex-col gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="justify-start"
              onClick={() => {
                setOpen(false);
                router.push("/settings/security");
              }}
            >
              <KeyRound className="h-4 w-4" />
              Change Password & Security
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="justify-start text-red-600 hover:bg-red-50 hover:text-red-700"
              disabled={loggingOut}
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
              {loggingOut ? "Signing out..." : "Sign Out"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
