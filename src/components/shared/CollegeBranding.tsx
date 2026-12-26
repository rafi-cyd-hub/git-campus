import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface CollegeBrandingProps {
  compact?: boolean;
  href?: string;
  className?: string;
}

export function CollegeBranding({
  compact = false,
  href = "/",
  className,
}: CollegeBrandingProps) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-3 group", className)}
    >
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs flex items-center justify-center">
        <Image
          src="/images/rgmcet-logo.jpg"
          alt="RGMCET Official Logo"
          width={36}
          height={36}
          className="h-9 w-9 object-contain"
        />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold tracking-tight text-slate-900 group-hover:text-blue-600 transition-colors">
            CAMPUSGIT
          </span>
          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-200">
            AUTONOMOUS
          </span>
        </div>
        {!compact && (
          <p className="truncate text-[11px] font-semibold uppercase text-slate-600">
            RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING &amp; TECHNOLOGY
          </p>
        )}
      </div>
    </Link>
  );
}
