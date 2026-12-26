"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Eye,
  EyeOff,
  GitBranch,
  Lock,
  Mail,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(3, "Please enter your college email or username"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [dbWarning, setDbWarning] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    fetch("/api/auth/setup")
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res.data?.initialized === false) {
          setNeedsSetup(true);
        } else if (!res?.success && res?.error) {
          setDbWarning(res.error);
        }
      })
      .catch(() => {});
  }, []);

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setServerError(json.error || "Invalid credentials");
        return;
      }
      router.push(json.data.redirectTo || "/");
      router.refresh();
    } catch {
      setServerError("Network error while signing in. Please try again.");
    }
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Top Institutional Header matching RGMCET Portal Banner */}
      <header className="w-full border-b border-slate-800 bg-slate-900 px-4 py-2.5 text-white sm:px-8 shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 shadow-xs">
            <Image
              src="/images/rgmcet-logo.jpg"
              alt="RGMCET Official Logo"
              width={44}
              height={44}
              className="h-10 w-10 object-contain"
              priority
            />
          </div>
          <div className="flex-1 text-center min-w-0">
            <h1 className="truncate text-xs sm:text-base md:text-lg font-bold tracking-wide uppercase text-white">
              RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING &amp; TECHNOLOGY
            </h1>
            <p className="text-[11px] sm:text-xs font-semibold tracking-widest uppercase text-slate-300">
              (AUTONOMOUS)
            </p>
          </div>
          <div className="hidden sm:flex shrink-0 items-center">
            <span className="rounded-md bg-blue-600/25 border border-blue-400/40 px-2.5 py-1 text-xs font-semibold tracking-wide text-blue-200">
              CAMPUSGIT
            </span>
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          {/* Welcome & Branding Section */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-6"
          >
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xs flex items-center justify-center">
                <Image
                  src="/images/rgmcet-logo.jpg"
                  alt="RGMCET Emblem"
                  width={56}
                  height={56}
                  className="h-14 w-14 object-contain"
                  priority
                />
              </div>
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                  <GitBranch className="h-3.5 w-3.5" />
                  CAMPUSGIT
                </div>
                <p className="mt-1.5 text-base sm:text-lg font-bold uppercase tracking-wide text-slate-900 leading-snug">
                  RAJEEV GANDHI MEMORIAL COLLEGE OF ENGINEERING &amp; TECHNOLOGY
                </p>
                <p className="text-xs font-semibold tracking-wider text-slate-600">
                  (AUTONOMOUS) · Nandyal · Estd. 1995
                </p>
              </div>
            </div>

          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Centralized Academic GitHub Management Platform
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Track department-wide software engineering activity, verified
              student repositories, commits, pull requests, contribution
              calendars, and deterministic technology stacks across all RGMCET
              departments.
            </p>
          </div>

          {/* Clean Student & Developer Illustration */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <svg
              viewBox="0 0 400 180"
              className="w-full h-40"
              role="img"
              aria-label="RGMCET Student Software Engineering Illustration"
            >
              <rect x="20" y="20" width="220" height="130" rx="12" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
              <circle cx="40" cy="38" r="4" fill="#ef4444" />
              <circle cx="54" cy="38" r="4" fill="#f59e0b" />
              <circle cx="68" cy="38" r="4" fill="#10b981" />
              <rect x="38" y="58" width="110" height="10" rx="4" fill="#dbeafe" />
              <rect x="38" y="76" width="160" height="8" rx="4" fill="#e2e8f0" />
              <rect x="38" y="92" width="135" height="8" rx="4" fill="#e2e8f0" />
              <rect x="38" y="112" width="54" height="18" rx="9" fill="#f3e8ff" />
              <rect x="98" y="112" width="64" height="18" rx="9" fill="#dcfce7" />
              <rect x="168" y="112" width="52" height="18" rx="9" fill="#cffafe" />

              {/* Contribution squares */}
              <rect x="260" y="30" width="120" height="110" rx="12" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
              <rect x="276" y="48" width="14" height="14" rx="3" fill="#e2e8f0" />
              <rect x="296" y="48" width="14" height="14" rx="3" fill="#86efac" />
              <rect x="316" y="48" width="14" height="14" rx="3" fill="#22c55e" />
              <rect x="336" y="48" width="14" height="14" rx="3" fill="#15803d" />
              <rect x="276" y="68" width="14" height="14" rx="3" fill="#86efac" />
              <rect x="296" y="68" width="14" height="14" rx="3" fill="#22c55e" />
              <rect x="316" y="68" width="14" height="14" rx="3" fill="#e2e8f0" />
              <rect x="336" y="68" width="14" height="14" rx="3" fill="#22c55e" />
              <rect x="276" y="88" width="14" height="14" rx="3" fill="#15803d" />
              <rect x="296" y="88" width="14" height="14" rx="3" fill="#86efac" />
              <rect x="316" y="88" width="14" height="14" rx="3" fill="#22c55e" />
              <rect x="336" y="88" width="14" height="14" rx="3" fill="#86efac" />
              <text x="276" y="124" fontSize="10" fill="#64748b" fontFamily="sans-serif">
                Verified Activity
              </text>
            </svg>
          </div>
        </motion.div>

        {/* Login Card */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
        >
          <Card className="bg-white shadow-md border-slate-200">
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Sign in to CAMPUSGIT
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Use your RGMCET institutional credentials
                </p>
              </div>

              {dbWarning && (
                <div
                  role="alert"
                  className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-800"
                >
                  {dbWarning}
                </div>
              )}

              {needsSetup && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800 flex items-center justify-between gap-2">
                  <span>Initial Super Admin account has not been created yet.</span>
                  <Link
                    href="/setup"
                    className="font-semibold underline shrink-0"
                  >
                    Run Setup
                  </Link>
                </div>
              )}

              {serverError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Username / College Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="email"
                      type="text"
                      autoComplete="username"
                      placeholder="username or name@rgmcet.edu.in"
                      className="pl-9"
                      {...register("email")}
                    />
                  </div>
                  {errors.email && (
                    <p className="text-xs text-red-600">{errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <Link
                      href="/forgot-password"
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      className="pl-9 pr-10"
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs text-red-600">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="w-full h-10"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign In"
                  )}
                </Button>
              </form>

              <div className="flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  Protected by Argon2id hashing, database-backed sessions, and
                  role-based access control.
                </span>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        </div>
      </div>
    </div>
  );
}
