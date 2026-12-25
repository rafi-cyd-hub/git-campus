"use client";

import { Menu } from "lucide-react";
import { Role } from "@prisma/client";
import { CollegeBranding } from "./CollegeBranding";
import { UserProfileMenu } from "./UserProfileMenu";
import { Button } from "@/components/ui/button";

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
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 sm:px-6 backdrop-blur-xs">
      <div className="flex items-center gap-3">
        {onMenuToggle && (
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={onMenuToggle}
            aria-label="Toggle navigation"
          >
            <Menu className="h-5 w-5" />
          </Button>
        )}
        <div className="lg:hidden">
          <CollegeBranding compact />
        </div>
        <div className="hidden lg:block">
          <p className="text-xs font-medium text-slate-500">
            Rajeev Gandhi Memorial College of Engineering and Technology (RGMCET)
          </p>
        </div>
      </div>

      <UserProfileMenu user={user} />
    </header>
  );
}
