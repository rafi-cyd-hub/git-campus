import { Octokit } from "octokit";
import { OrgMemberRole, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import { ApiError } from "@/lib/api-response";
import { decryptToken, encryptToken } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { isGitHubConfigured } from "@/lib/env";

export async function getOrganizationOverview(actor: SessionUser) {
  if (
    actor.role !== Role.SUPER_ADMIN &&
    actor.role !== Role.PRINCIPAL &&
    actor.role !== Role.HOD
  ) {
    throw new ApiError(403, "Insufficient permissions to view organization overview");
  }

  const organizations = await prisma.gitHubOrganization.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      members: {
        orderBy: { githubUsername: "asc" },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      },
      teams: {
        orderBy: { name: "asc" },
        include: {
          department: { select: { id: true, name: true, code: true } },
          _count: { select: { members: true } },
        },
      },
      _count: { select: { repositories: true, members: true, teams: true } },
    },
  });

  // Never expose encryptedOrgToken to the client
  const sanitized = organizations.map(({ encryptedOrgToken, ...org }) => ({
    ...org,
    hasOrgToken: Boolean(encryptedOrgToken),
  }));

  return {
    githubAppConfigured: isGitHubConfigured(),
    organizations: sanitized,
  };
}

export async function upsertOrganization(
  actor: SessionUser,
  input: {
    login: string;
    name?: string;
    installationId?: string;
    orgToken?: string;
  }
) {
  if (actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(
      403,
      "Only Institutional Administrator can configure the RGMCET GitHub Organization"
    );
  }

  const login = input.login.trim();
  const encryptedOrgToken = input.orgToken?.trim()
    ? encryptToken(input.orgToken.trim())
    : undefined;

  const org = await prisma.gitHubOrganization.upsert({
    where: { login },
    create: {
      login,
      name: input.name?.trim() || login,
      htmlUrl: `https://github.com/${login}`,
      installationId: input.installationId?.trim() || null,
      encryptedOrgToken: encryptedOrgToken ?? null,
    },
    update: {
      ...(input.name ? { name: input.name.trim() } : {}),
      ...(input.installationId !== undefined
        ? { installationId: input.installationId.trim() || null }
        : {}),
      ...(encryptedOrgToken ? { encryptedOrgToken } : {}),
    },
    select: {
      id: true,
      login: true,
      name: true,
      htmlUrl: true,
      installationId: true,
      publicReposCount: true,
      privateReposCount: true,
      membersCount: true,
      lastSyncAt: true,
    },
  });

  await recordAuditLog({
    actorId: actor.id,
    action: "GITHUB_ORG_CONFIGURED",
    entityType: "GitHubOrganization",
    entityId: org.id,
    metadata: { login: org.login },
  });

  return org;
}

export async function syncOrganizationFromGitHub(
  actor: SessionUser,
  organizationId: string
) {
  if (actor.role !== Role.SUPER_ADMIN) {
    throw new ApiError(
      403,
      "Only Institutional Administrator can sync GitHub organization data"
    );
  }

  const org = await prisma.gitHubOrganization.findUnique({
    where: { id: organizationId },
  });
  if (!org) {
    throw new ApiError(404, "GitHub organization not found");
  }
  if (!org.encryptedOrgToken) {
    throw new ApiError(
      400,
      "Organization access token is not configured for this GitHub organization."
    );
  }

  const token = decryptToken(org.encryptedOrgToken);
  const octokit = new Octokit({ auth: token });

  try {
    const { data: ghOrg } = await octokit.rest.orgs.get({ org: org.login });

    const { data: members } = await octokit.rest.orgs.listMembers({
      org: org.login,
      per_page: 100,
    });

    for (const m of members) {
      const matchedAccount = await prisma.gitHubAccount.findFirst({
        where: { githubUsername: m.login },
        include: { student: { select: { userId: true } } },
      });

      await prisma.gitHubOrgMember.upsert({
        where: {
          organizationId_githubUsername: {
            organizationId: org.id,
            githubUsername: m.login,
          },
        },
        create: {
          organizationId: org.id,
          githubUserId: String(m.id),
          githubUsername: m.login,
          avatarUrl: m.avatar_url,
          profileUrl: m.html_url,
          role: OrgMemberRole.MEMBER,
          isVerified: Boolean(matchedAccount),
          userId: matchedAccount?.student.userId ?? null,
        },
        update: {
          githubUserId: String(m.id),
          avatarUrl: m.avatar_url,
          profileUrl: m.html_url,
          isVerified: Boolean(matchedAccount),
          userId: matchedAccount?.student.userId ?? null,
          syncedAt: new Date(),
        },
      });
    }

    try {
      const { data: teams } = await octokit.rest.teams.list({
        org: org.login,
        per_page: 100,
      });
      for (const t of teams) {
        await prisma.gitHubTeam.upsert({
          where: {
            organizationId_slug: { organizationId: org.id, slug: t.slug },
          },
          create: {
            organizationId: org.id,
            githubTeamId: String(t.id),
            name: t.name,
            slug: t.slug,
            description: t.description,
            privacy: t.privacy ?? "closed",
          },
          update: {
            githubTeamId: String(t.id),
            name: t.name,
            description: t.description,
          },
        });
      }
    } catch {
      // Teams API requires read:org scope
    }

    const updated = await prisma.gitHubOrganization.update({
      where: { id: org.id },
      data: {
        name: ghOrg.name || org.login,
        htmlUrl: ghOrg.html_url,
        publicReposCount: ghOrg.public_repos ?? 0,
        privateReposCount: ghOrg.total_private_repos ?? 0,
        membersCount: members.length,
        lastSyncAt: new Date(),
        lastSyncError: null,
      },
      select: {
        id: true,
        login: true,
        name: true,
        publicReposCount: true,
        privateReposCount: true,
        membersCount: true,
        lastSyncAt: true,
      },
    });

    await recordAuditLog({
      actorId: actor.id,
      action: "GITHUB_ORG_SYNCED",
      entityType: "GitHubOrganization",
      entityId: org.id,
      metadata: { membersCount: members.length },
    });

    return updated;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to sync GitHub organization";
    await prisma.gitHubOrganization.update({
      where: { id: org.id },
      data: { lastSyncError: message },
    });
    throw new ApiError(502, message);
  }
}

export async function createDepartmentGitHubTeam(
  actor: SessionUser,
  input: {
    organizationId: string;
    departmentId?: string | null;
    name: string;
    description?: string;
  }
) {
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.HOD) {
    throw new ApiError(403, "Insufficient permissions to create GitHub teams");
  }
  if (
    actor.role === Role.HOD &&
    input.departmentId &&
    input.departmentId !== actor.departmentId
  ) {
    throw new ApiError(403, "HOD can only create teams for their department");
  }

  const org = await prisma.gitHubOrganization.findUnique({
    where: { id: input.organizationId },
  });
  if (!org) {
    throw new ApiError(404, "GitHub organization not found");
  }

  const slug = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  let githubTeamId: string | null = null;
  if (org.encryptedOrgToken) {
    try {
      const token = decryptToken(org.encryptedOrgToken);
      const octokit = new Octokit({ auth: token });
      const { data: created } = await octokit.rest.teams.create({
        org: org.login,
        name: input.name.trim(),
        description: input.description?.trim(),
        privacy: "closed",
      });
      githubTeamId = String(created.id);
    } catch {
      // Fallback to local institutional team record if org token lacks admin:org
    }
  }

  const team = await prisma.gitHubTeam.upsert({
    where: { organizationId_slug: { organizationId: org.id, slug } },
    create: {
      organizationId: org.id,
      departmentId: input.departmentId ?? null,
      githubTeamId,
      name: input.name.trim(),
      slug,
      description: input.description?.trim() || null,
    },
    update: {
      name: input.name.trim(),
      departmentId: input.departmentId ?? null,
      description: input.description?.trim() || null,
      ...(githubTeamId ? { githubTeamId } : {}),
    },
  });

  if (input.departmentId) {
    await prisma.department.update({
      where: { id: input.departmentId },
      data: { githubTeamSlug: slug },
    });
  }

  await recordAuditLog({
    actorId: actor.id,
    action: "GITHUB_TEAM_CREATED",
    entityType: "GitHubTeam",
    entityId: team.id,
    metadata: { name: team.name, slug: team.slug },
  });

  return team;
}

export async function getSecurityOverview(actor: SessionUser) {
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.PRINCIPAL) {
    throw new ApiError(403, "Insufficient permissions for security overview");
  }

  const [
    activeUsers,
    inactiveUsers,
    orgMembers,
    revokedAccounts,
    recentLogins,
    permissionLogs,
    securityAlertsAgg,
  ] = await Promise.all([
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { status: { not: "ACTIVE" } } }),
    prisma.gitHubOrgMember.count(),
    prisma.gitHubAccount.findMany({
      where: { status: { in: ["REVOKED", "DISCONNECTED", "EXPIRED"] } },
      select: {
        id: true,
        githubUsername: true,
        status: true,
        updatedAt: true,
        student: {
          select: {
            registrationNumber: true,
            user: { select: { name: true, email: true } },
          },
        },
      },
      take: 20,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.appLoginHistory.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { user: { select: { name: true, role: true } } },
    }),
    prisma.auditLog.findMany({
      where: {
        action: {
          in: [
            "USER_STATUS_UPDATED",
            "FACULTY_STUDENT_MAPPED",
            "FACULTY_STUDENT_UNMAPPED",
            "GITHUB_CONNECTED",
            "GITHUB_DISCONNECTED",
            "GITHUB_ORG_CONFIGURED",
            "REPOSITORY_ARCHIVED",
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { actor: { select: { name: true, email: true, role: true } } },
    }),
    prisma.repository.aggregate({
      _sum: { securityAlertsCount: true },
    }),
  ]);

  return {
    activeUsers,
    inactiveUsers,
    orgMembers,
    securityAlertsCount: securityAlertsAgg._sum.securityAlertsCount ?? 0,
    githubAppConfigured: isGitHubConfigured(),
    revokedAccounts,
    recentLogins,
    permissionLogs,
  };
}
