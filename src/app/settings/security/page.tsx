"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const schema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

interface LoginRecord {
  id: string;
  result: string;
  ipAddress: string | null;
  createdAt: string;
}

export default function SecuritySettingsPage() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<LoginRecord[]>([]);
  const [successCount, setSuccessCount] = useState(0);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<{ currentPassword: string; newPassword: string }>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    fetch("/api/auth/login-history")
      .then((r) => r.json())
      .then((json) => {
        if (json.success) {
          setHistory(json.data.history || []);
          setSuccessCount(json.data.successfulLoginCount || 0);
        }
      })
      .catch(() => {});
  }, []);

  async function onSubmit(values: {
    currentPassword: string;
    newPassword: string;
  }) {
    setMessage(null);
    setError(null);
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error || "Password change failed");
      return;
    }
    setMessage("Password updated and all other sessions revoked.");
    reset();
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Security & CAMPUSGIT Login History
        </h1>
        <p className="text-sm text-slate-500">
          Manage your password and review your CAMPUSGIT application sign-ins
        </p>
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-blue-600" />
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md">
            {message && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                {message}
              </div>
            )}
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="currentPassword">Current Password</Label>
              <Input
                id="currentPassword"
                type="password"
                {...register("currentPassword")}
              />
              {errors.currentPassword && (
                <p className="text-xs text-red-600">
                  {errors.currentPassword.message}
                </p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                {...register("newPassword")}
              />
              {errors.newPassword && (
                <p className="text-xs text-red-600">
                  {errors.newPassword.message}
                </p>
              )}
            </div>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              CAMPUSGIT Login History
            </span>
            <Badge variant="green">{successCount} successful logins</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {history.length === 0 ? (
            <p className="text-slate-500">No login history recorded.</p>
          ) : (
            history.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between border-b border-slate-100 pb-2"
              >
                <div className="flex items-center gap-2">
                  <Badge variant={h.result === "SUCCESS" ? "green" : "destructive"}>
                    {h.result}
                  </Badge>
                  <span className="text-slate-500">
                    IP: {h.ipAddress || "Unknown"}
                  </span>
                </div>
                <span className="text-slate-500">
                  {new Date(h.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
