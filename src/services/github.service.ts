import crypto from "crypto";
import { Octokit } from "octokit";
import {
  GitHubConnectionStatus,
  PullRequestState,
  Role,
  ScanStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptToken, encryptToken, generateSecureToken } from "@/lib/crypto";
import { getEnv, isGitHubConfigured } from "@/lib/env";
import { ApiError } from "@/lib/api-response";
import { recordAuditLog } from "@/lib/audit";
import { SessionUser } from "@/lib/auth";
import { detectTechnologiesFromFiles } from "@/lib/tech-detector";

const MANIFEST_FILES = [
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "Pipfile",
  "pom.xml",
  "build.gradle",
  "go.mod",
  "Cargo.toml",
  "composer.json",
  "pubspec.yaml",
  "Dockerfile",
];

export function buildGitHubOAuthUrl(studentUserId: string): {
  url: string;
  state: string;
} {
  if (!isGitHubConfigured()) {
    throw new ApiError(
      503,
      "GitHub App integration is not configured. Contact Super Admin."
    );
  }
  const env = getEnv();
  const nonce = generateSecureToken(24);
  const payload = `${studentUserId}.${nonce}`;
  const sig = crypto
    .createHmac("sha256", env.AUTH_SECRET)
    .update(payload)
    .digest("base64url");
  const state = `${payload}.${sig}`;

  const redirectUri = `${env.APP_URL.replace(/\/$/, "")}/api/github/callback`;
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID!,
    redirect_uri: redirectUri,
    state,
    scope: "read:user repo",
  });

  return {
    url: `https://github.com/login/oauth/authorize?${params.toString()}`,
    state,
  };
}

export function verifyGitHubOAuthState(
  state: string,
  expectedUserId: string
): boolean {
  const parts = state.split(".");
  if (parts.length !== 3) return false;
  const [userId, nonce, sig] = parts;
  if (userId !== expectedUserId || !nonce || !sig) return false;

  const env = getEnv();
  const expectedSig = crypto
    .createHmac("sha256", env.AUTH_SECRET)
    .update(`${userId}.${nonce}`)
    .digest("base64url");

  const bufA = Buffer.from(sig, "utf8");
  const bufB = Buffer.from(expectedSig, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function handleGitHubOAuthCallback(params: {
  studentUserId: string;
  code: string;
}) {
  if (!isGitHubConfigured()) {
    throw new ApiError(503, "GitHub App integration is not configured.");
  }
  const env = getEnv();

  const student = await prisma.studentProfile.findUnique({
    where: { userId: params.studentUserId },
  });
  if (!student) {
    throw new ApiError(404, "Student profile not found");
  }

  const tokenResponse = await fetch(
    "https://github.com/login/oauth/access_token",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code: params.code,
      }),
    }
  );

  const tokenJson = (await tokenResponse.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenResponse.ok || !tokenJson.access_token) {
    throw new ApiError(
      400,
      tokenJson.error_description || "Failed to authorize GitHub account"
    );
  }

  const octokit = new Octokit({ auth: tokenJson.access_token });
  const { data: ghUser } = await octokit.rest.users.getAuthenticated();

  const encryptedAccessToken = encryptToken(tokenJson.access_token);
  const encryptedRefreshToken = tokenJson.refresh_token
    ? encryptToken(tokenJson.refresh_token)
    : null;
  const tokenExpiresAt = tokenJson.expires_in
    ? new Date(Date.now() + tokenJson.expires_in * 1000)
    : null;

  const account = await prisma.gitHubAccount.upsert({
    where: { studentId: student.id },
    create: {
      studentId: student.id,
      githubUserId: String(ghUser.id),
      githubUsername: ghUser.login,
      avatarUrl: ghUser.avatar_url,
      profileUrl: ghUser.html_url,
      encryptedAccessToken,
      encryptedRefreshToken,
      tokenExpiresAt,
      scopes: tokenJson.scope ?? "read:user",
      status: GitHubConnectionStatus.CONNECTED,
    },
    update: {
      githubUserId: String(ghUser.id),
      githubUsername: ghUser.login,
      avatarUrl: ghUser.avatar_url,
      profileUrl: ghUser.html_url,
      encryptedAccessToken,
      encryptedRefreshToken,
      tokenExpiresAt,
      scopes: tokenJson.scope ?? "read:user",
      status: GitHubConnectionStatus.CONNECTED,
      lastSyncError: null,
    },
  });

  await recordAuditLog({
    actorId: params.studentUserId,
    action: "GITHUB_CONNECTED",
    entityType: "GitHubAccount",
    entityId: account.id,
    metadata: { githubUsername: ghUser.login },
  });

  return account;
}

export async function disconnectGitHubAccount(actor: SessionUser) {
  if (actor.role !== Role.STUDENT) {
    throw new ApiError(403, "Only students can disconnect their GitHub account");
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: actor.id },
    include: { githubAccount: true },
  });

  if (!student?.githubAccount) {
    throw new ApiError(404, "No connected GitHub account found");
  }

  const updated = await prisma.gitHubAccount.update({
    where: { id: student.githubAccount.id },
    data: {
      status: GitHubConnectionStatus.DISCONNECTED,
      encryptedAccessToken: null,
      encryptedRefreshToken: null,
      tokenExpiresAt: null,
    },
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "GITHUB_DISCONNECTED",
    entityType: "GitHubAccount",
    entityId: updated.id,
  });

  return updated;
}

export async function syncGitHubAccount(githubAccountId: string) {
  const account = await prisma.gitHubAccount.findUnique({
    where: { id: githubAccountId },
  });

  if (!account || !account.encryptedAccessToken) {
    throw new ApiError(400, "GitHub account is not connected");
  }

  let token: string;
  try {
    token = decryptToken(account.encryptedAccessToken);
  } catch {
    await prisma.gitHubAccount.update({
      where: { id: account.id },
      data: {
        status: GitHubConnectionStatus.EXPIRED,
        lastSyncError: "Stored token could not be decrypted",
      },
    });
    throw new ApiError(401, "GitHub token is invalid or expired");
  }

  const octokit = new Octokit({ auth: token });

  try {
    const { data: repos } = await octokit.rest.repos.listForAuthenticatedUser({
      per_page: 50,
      sort: "updated",
      affiliation: "owner,collaborator",
    });

    for (const repo of repos) {
      const savedRepo = await prisma.repository.upsert({
        where: {
          githubAccountId_githubRepoId: {
            githubAccountId: account.id,
            githubRepoId: String(repo.id),
          },
        },
        create: {
          githubAccountId: account.id,
          githubRepoId: String(repo.id),
          name: repo.name,
          fullName: repo.full_name,
          description: repo.description,
          htmlUrl: repo.html_url,
          language: repo.language,
          isPrivate: repo.private,
          starsCount: repo.stargazers_count ?? 0,
          forksCount: repo.forks_count ?? 0,
          defaultBranch: repo.default_branch ?? "main",
          pushedAt: repo.pushed_at ? new Date(repo.pushed_at) : null,
          lastSyncAt: new Date(),
        },
        update: {
          name: repo.name,
          fullName: repo.full_name,
          description: repo.description,
          htmlUrl: repo.html_url,
          language: repo.language,
          isPrivate: repo.private,
          starsCount: repo.stargazers_count ?? 0,
          forksCount: repo.forks_count ?? 0,
          defaultBranch: repo.default_branch ?? "main",
          pushedAt: repo.pushed_at ? new Date(repo.pushed_at) : null,
          lastSyncAt: new Date(),
        },
      });

      const owner = repo.owner?.login ?? account.githubUsername;
      await syncRepositoryActivity(octokit, account.id, savedRepo.id, owner, repo.name);
      await runRepositoryTechScan(octokit, savedRepo.id, owner, repo.name, "SYNC");
    }

    await prisma.gitHubAccount.update({
      where: { id: account.id },
      data: {
        status: GitHubConnectionStatus.CONNECTED,
        lastSyncAt: new Date(),
        lastSyncError: null,
        historyCoverageStart:
          account.historyCoverageStart ??
          new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
      },
    });

    return { syncedRepos: repos.length };
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    const message =
      err instanceof Error ? err.message : "GitHub synchronization failed";

    if (status === 401) {
      await prisma.gitHubAccount.update({
        where: { id: account.id },
        data: {
          status: GitHubConnectionStatus.REVOKED,
          lastSyncError: "GitHub authorization was revoked or expired",
        },
      });
    } else if (status === 403 || status === 429) {
      await prisma.gitHubAccount.update({
        where: { id: account.id },
        data: {
          lastSyncError: "GitHub API rate limit reached; retry scheduled",
        },
      });
    } else {
      await prisma.gitHubAccount.update({
        where: { id: account.id },
        data: { lastSyncError: message },
      });
    }
    throw err;
  }
}

async function syncRepositoryActivity(
  octokit: Octokit,
  githubAccountId: string,
  repositoryId: string,
  owner: string,
  repoName: string
) {
  const dailyMap = new Map<string, { commits: number; prs: number }>();

  try {
    const { data: commits } = await octokit.rest.repos.listCommits({
      owner,
      repo: repoName,
      per_page: 30,
    });

    for (const c of commits) {
      const committedAt = new Date(
        c.commit.author?.date ?? c.commit.committer?.date ?? Date.now()
      );
      await prisma.commit.upsert({
        where: { repositoryId_sha: { repositoryId, sha: c.sha } },
        create: {
          repositoryId,
          sha: c.sha,
          message: c.commit.message.slice(0, 500),
          authorName: c.commit.author?.name ?? "Unknown",
          authorEmail: c.commit.author?.email ?? null,
          committedAt,
          htmlUrl: c.html_url,
        },
        update: {},
      });

      const dayKey = committedAt.toISOString().slice(0, 10);
      const curr = dailyMap.get(dayKey) ?? { commits: 0, prs: 0 };
      curr.commits += 1;
      dailyMap.set(dayKey, curr);
    }

    if (commits[0]) {
      await prisma.repository.update({
        where: { id: repositoryId },
        data: {
          lastCommitSha: commits[0].sha,
          lastCommitMessage: commits[0].commit.message.slice(0, 250),
          lastCommitAt: new Date(
            commits[0].commit.author?.date ?? Date.now()
          ),
        },
      });
    }
  } catch {
    // Empty repository or inaccessible commit history
  }

  try {
    const { data: prs } = await octokit.rest.pulls.list({
      owner,
      repo: repoName,
      state: "all",
      per_page: 30,
    });

    for (const pr of prs) {
      const state = pr.merged_at
        ? PullRequestState.MERGED
        : pr.state === "open"
          ? PullRequestState.OPEN
          : PullRequestState.CLOSED;

      await prisma.pullRequest.upsert({
        where: {
          repositoryId_prNumber: { repositoryId, prNumber: pr.number },
        },
        create: {
          repositoryId,
          githubPrId: String(pr.id),
          prNumber: pr.number,
          title: pr.title,
          state,
          htmlUrl: pr.html_url,
          createdAt: new Date(pr.created_at),
          updatedAt: new Date(pr.updated_at),
          mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
          closedAt: pr.closed_at ? new Date(pr.closed_at) : null,
        },
        update: {
          title: pr.title,
          state,
          updatedAt: new Date(pr.updated_at),
          mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
          closedAt: pr.closed_at ? new Date(pr.closed_at) : null,
        },
      });

      const dayKey = new Date(pr.created_at).toISOString().slice(0, 10);
      const curr = dailyMap.get(dayKey) ?? { commits: 0, prs: 0 };
      curr.prs += 1;
      dailyMap.set(dayKey, curr);
    }
  } catch {
    // Ignore PR fetch error on empty repos
  }

  for (const [dayKey, counts] of dailyMap.entries()) {
    const activityDate = new Date(`${dayKey}T00:00:00.000Z`);
    await prisma.gitHubActivity.upsert({
      where: {
        githubAccountId_repositoryId_activityDate: {
          githubAccountId,
          repositoryId,
          activityDate,
        },
      },
      create: {
        githubAccountId,
        repositoryId,
        activityDate,
        commitCount: counts.commits,
        prCount: counts.prs,
      },
      update: {
        commitCount: counts.commits,
        prCount: counts.prs,
      },
    });
  }
}

export async function runRepositoryTechScan(
  octokit: Octokit,
  repositoryId: string,
  owner: string,
  repoName: string,
  trigger: string
) {
  const scan = await prisma.repositoryScan.create({
    data: {
      repositoryId,
      status: ScanStatus.RUNNING,
      trigger,
      startedAt: new Date(),
    },
  });

  try {
    const files: Array<{ path: string; content?: string }> = [];

    const { data: treeData } = await octokit.rest.git.getTree({
      owner,
      repo: repoName,
      tree_sha: "HEAD",
      recursive: "true",
    });

    for (const item of treeData.tree ?? []) {
      if (item.type === "blob" && item.path) {
        files.push({ path: item.path });
      }
    }

    for (const manifest of MANIFEST_FILES) {
      try {
        const { data: contentData } = await octokit.rest.repos.getContent({
          owner,
          repo: repoName,
          path: manifest,
        });
        if (!Array.isArray(contentData) && "content" in contentData && contentData.content) {
          files.push({
            path: manifest,
            content: Buffer.from(contentData.content, "base64").toString("utf8"),
          });
        }
      } catch {
        // Manifest not present
      }
    }

    const detected = detectTechnologiesFromFiles(files);

    await prisma.repositoryTechnology.updateMany({
      where: { repositoryId, isActive: true },
      data: { isActive: false },
    });

    for (const tech of detected) {
      const tag = await prisma.technologyTag.upsert({
        where: { slug: tech.slug },
        create: {
          name: tech.name,
          slug: tech.slug,
          category: tech.category,
        },
        update: { name: tech.name, category: tech.category },
      });

      await prisma.repositoryTechnology.create({
        data: {
          repositoryId,
          technologyTagId: tag.id,
          scanId: scan.id,
          evidenceSource: tech.evidenceSource,
          isActive: true,
        },
      });
    }

    await prisma.repositoryScan.update({
      where: { id: scan.id },
      data: {
        status: ScanStatus.COMPLETED,
        detectedCount: detected.length,
        completedAt: new Date(),
      },
    });

    return scan;
  } catch (err) {
    await prisma.repositoryScan.update({
      where: { id: scan.id },
      data: {
        status: ScanStatus.FAILED,
        errorMessage: err instanceof Error ? err.message : "Scan failed",
        completedAt: new Date(),
      },
    });
    return scan;
  }
}

export function verifyGitHubWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;
  if (!signatureHeader.startsWith("sha256=")) return false;

  const expected = `sha256=${crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex")}`;

  const bufA = Buffer.from(signatureHeader, "utf8");
  const bufB = Buffer.from(expected, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
