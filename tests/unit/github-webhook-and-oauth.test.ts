import crypto from "crypto";
import { describe, expect, it, beforeEach } from "vitest";
import {
  buildGitHubOAuthUrl,
  verifyGitHubOAuthState,
  verifyGitHubWebhookSignature,
} from "@/services/github.service";
import { checkRateLimit, resetRateLimitBuckets } from "@/lib/rate-limit";

describe("GitHub OAuth State, Webhook Signature, and Rate Limiter", () => {
  beforeEach(() => {
    process.env.GITHUB_APP_ID = "123";
    process.env.GITHUB_CLIENT_ID = "Iv1.test";
    process.env.GITHUB_CLIENT_SECRET = "secret";
    process.env.GITHUB_PRIVATE_KEY = "key";
    process.env.GITHUB_WEBHOOK_SECRET = "webhook-test-secret";
    resetRateLimitBuckets();
  });

  it("builds and verifies OAuth state bound to student userId", () => {
    const { url, state } = buildGitHubOAuthUrl("student-user-1");
    expect(url).toContain("https://github.com/login/oauth/authorize");
    expect(verifyGitHubOAuthState(state, "student-user-1")).toBe(true);
    expect(verifyGitHubOAuthState(state, "other-student")).toBe(false);
    expect(verifyGitHubOAuthState("tampered.state.sig", "student-user-1")).toBe(false);
  });

  it("verifies HMAC-SHA256 webhook signatures", () => {
    const body = JSON.stringify({ action: "push" });
    const sig =
      "sha256=" +
      crypto
        .createHmac("sha256", "webhook-test-secret")
        .update(body, "utf8")
        .digest("hex");

    expect(verifyGitHubWebhookSignature(body, sig)).toBe(true);
    expect(verifyGitHubWebhookSignature(body, "sha256=invalid")).toBe(false);
    expect(verifyGitHubWebhookSignature(body, null)).toBe(false);
  });

  it("enforces rate limits after max requests", () => {
    expect(checkRateLimit("test:ip", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("test:ip", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("test:ip", 2, 60_000).allowed).toBe(false);
  });
});
