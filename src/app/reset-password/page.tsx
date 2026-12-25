"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CollegeBranding } from "@/components/shared/CollegeBranding";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const schema = z.object({
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
});

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ newPassword: string }>({ resolver: zodResolver(schema) });

  async function onSubmit(values: { newPassword: string }) {
    setError(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword: values.newPassword }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Reset failed");
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-4 text-sm text-slate-600">
        <p>Your password has been reset successfully.</p>
        <Button asChild className="w-full">
          <Link href="/login">Sign In with New Password</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {!token && (
        <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-800">
          Missing reset token. Please use the link from your reset email.
        </div>
      )}
      <div className="space-y-1">
        <Label htmlFor="newPassword">New Password</Label>
        <Input
          id="newPassword"
          type="password"
          {...register("newPassword")}
        />
        {errors.newPassword && (
          <p className="text-xs text-red-600">{errors.newPassword.message}</p>
        )}
      </div>
      <Button
        type="submit"
        className="w-full"
        disabled={isSubmitting || !token}
      >
        {isSubmitting ? "Resetting..." : "Reset Password"}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <CollegeBranding />
        <Card className="bg-white shadow-md">
          <CardContent className="p-6 space-y-4">
            <h1 className="text-lg font-bold text-slate-900">Reset Password</h1>
            <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
              <ResetPasswordForm />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
