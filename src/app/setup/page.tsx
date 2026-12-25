"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck } from "lucide-react";
import { CollegeBranding } from "@/components/shared/CollegeBranding";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const setupSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().trim().min(3, "Username or email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type SetupValues = z.infer<typeof setupSchema>;

export default function SetupPage() {
  const router = useRouter();
  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetupValues>({ resolver: zodResolver(setupSchema) });

  useEffect(() => {
    fetch("/api/auth/setup")
      .then((r) => r.json())
      .then((res) => setInitialized(Boolean(res?.data?.initialized)))
      .catch(() => setInitialized(false));
  }, []);

  async function onSubmit(values: SetupValues) {
    setError(null);
    const res = await fetch("/api/auth/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Failed to initialize Super Admin");
      return;
    }
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <CollegeBranding />
        <Card className="bg-white shadow-md">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-blue-700">
              <ShieldCheck className="h-5 w-5" />
              <h1 className="text-lg font-bold text-slate-900">
                Initial Super Admin Setup
              </h1>
            </div>

            {initialized === true ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600">
                  CAMPUSGIT has already been initialized with a Super Admin
                  account.
                </p>
                <Button asChild className="w-full">
                  <Link href="/login">Go to Login</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                    {error}
                  </div>
                )}
                <div className="space-y-1">
                  <Label htmlFor="name">Administrator Full Name</Label>
                  <Input id="name" {...register("name")} placeholder="Dr. / Admin Name" />
                  {errors.name && (
                    <p className="text-xs text-red-600">{errors.name.message}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="email">Official Username or Email</Label>
                  <Input
                    id="email"
                    type="text"
                    {...register("email")}
                    placeholder="admin@rgmcet.edu.in"
                  />
                  {errors.email && (
                    <p className="text-xs text-red-600">{errors.email.message}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="password">Strong Password (min 8 chars)</Label>
                  <Input
                    id="password"
                    type="password"
                    {...register("password")}
                  />
                  {errors.password && (
                    <p className="text-xs text-red-600">
                      {errors.password.message}
                    </p>
                  )}
                </div>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? "Creating..." : "Create Super Admin"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
