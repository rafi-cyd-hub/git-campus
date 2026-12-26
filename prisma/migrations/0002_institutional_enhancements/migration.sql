-- CreateEnum (safe idempotent)
DO $$ BEGIN
    CREATE TYPE "ProjectStatus" AS ENUM ('PROPOSED', 'APPROVED', 'ACTIVE', 'COMPLETED', 'ARCHIVED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "OrgMemberRole" AS ENUM ('OWNER', 'MEMBER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AlterTable Department
ALTER TABLE "Department" ADD COLUMN IF NOT EXISTS "githubTeamSlug" TEXT;

-- AlterTable FacultyProfile
ALTER TABLE "FacultyProfile" ADD COLUMN IF NOT EXISTS "githubUsername" TEXT;
ALTER TABLE "FacultyProfile" ADD COLUMN IF NOT EXISTS "githubProfileUrl" TEXT;

-- AlterTable StudentProfile
ALTER TABLE "StudentProfile" ADD COLUMN IF NOT EXISTS "batch" TEXT;
ALTER TABLE "StudentProfile" ADD COLUMN IF NOT EXISTS "section" TEXT;
CREATE INDEX IF NOT EXISTS "StudentProfile_batch_section_idx" ON "StudentProfile"("batch", "section");

-- AlterTable PullRequest
ALTER TABLE "PullRequest" ADD COLUMN IF NOT EXISTS "authorUsername" TEXT;

-- AlterTable GitHubActivity
ALTER TABLE "GitHubActivity" ADD COLUMN IF NOT EXISTS "issueCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "GitHubActivity" ADD COLUMN IF NOT EXISTS "reviewCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable GitHubOrganization
CREATE TABLE IF NOT EXISTS "GitHubOrganization" (
    "id" TEXT NOT NULL,
    "login" TEXT NOT NULL,
    "name" TEXT,
    "htmlUrl" TEXT,
    "installationId" TEXT,
    "encryptedOrgToken" TEXT,
    "publicReposCount" INTEGER NOT NULL DEFAULT 0,
    "privateReposCount" INTEGER NOT NULL DEFAULT 0,
    "membersCount" INTEGER NOT NULL DEFAULT 0,
    "lastSyncAt" TIMESTAMP(3),
    "lastSyncError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GitHubOrganization_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubOrganization_login_key" ON "GitHubOrganization"("login");

-- CreateTable GitHubOrgMember
CREATE TABLE IF NOT EXISTS "GitHubOrgMember" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "githubUserId" TEXT,
    "githubUsername" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "profileUrl" TEXT,
    "role" "OrgMemberRole" NOT NULL DEFAULT 'MEMBER',
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubOrgMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubOrgMember_organizationId_githubUsername_key" ON "GitHubOrgMember"("organizationId", "githubUsername");
CREATE INDEX IF NOT EXISTS "GitHubOrgMember_userId_idx" ON "GitHubOrgMember"("userId");

-- CreateTable GitHubTeam
CREATE TABLE IF NOT EXISTS "GitHubTeam" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "departmentId" TEXT,
    "githubTeamId" TEXT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "privacy" TEXT NOT NULL DEFAULT 'closed',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GitHubTeam_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubTeam_organizationId_slug_key" ON "GitHubTeam"("organizationId", "slug");
CREATE INDEX IF NOT EXISTS "GitHubTeam_departmentId_idx" ON "GitHubTeam"("departmentId");

-- CreateTable GitHubTeamMember
CREATE TABLE IF NOT EXISTS "GitHubTeamMember" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "githubUsername" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'member',
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GitHubTeamMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubTeamMember_teamId_githubUsername_key" ON "GitHubTeamMember"("teamId", "githubUsername");

-- AlterTable Repository
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "organizationId" TEXT;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "departmentId" TEXT;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "isArchived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "sizeKb" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "openIssuesCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "branchesCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "releasesCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "hasReadme" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "languagesJson" JSONB;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "lastWorkflowStatus" TEXT;
ALTER TABLE "Repository" ADD COLUMN IF NOT EXISTS "securityAlertsCount" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS "Repository_isArchived_idx" ON "Repository"("isArchived");
CREATE INDEX IF NOT EXISTS "Repository_departmentId_idx" ON "Repository"("departmentId");
CREATE INDEX IF NOT EXISTS "Repository_organizationId_idx" ON "Repository"("organizationId");

-- CreateTable RepositoryCollaborator
CREATE TABLE IF NOT EXISTS "RepositoryCollaborator" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "githubUsername" TEXT NOT NULL,
    "permission" TEXT NOT NULL DEFAULT 'pull',
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RepositoryCollaborator_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "RepositoryCollaborator_repositoryId_githubUsername_key" ON "RepositoryCollaborator"("repositoryId", "githubUsername");

-- CreateTable Branch
CREATE TABLE IF NOT EXISTS "Branch" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isProtected" BOOLEAN NOT NULL DEFAULT false,
    "lastCommitSha" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Branch_repositoryId_name_key" ON "Branch"("repositoryId", "name");

-- CreateTable PullRequestReview
CREATE TABLE IF NOT EXISTS "PullRequestReview" (
    "id" TEXT NOT NULL,
    "pullRequestId" TEXT NOT NULL,
    "githubReviewId" TEXT NOT NULL,
    "reviewerUsername" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "body" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PullRequestReview_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PullRequestReview_pullRequestId_githubReviewId_key" ON "PullRequestReview"("pullRequestId", "githubReviewId");
CREATE INDEX IF NOT EXISTS "PullRequestReview_reviewerUsername_idx" ON "PullRequestReview"("reviewerUsername");

-- CreateTable GitHubMilestone
CREATE TABLE IF NOT EXISTS "GitHubMilestone" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "githubMilestoneId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "state" TEXT NOT NULL DEFAULT 'open',
    "openIssues" INTEGER NOT NULL DEFAULT 0,
    "closedIssues" INTEGER NOT NULL DEFAULT 0,
    "dueOn" TIMESTAMP(3),
    "htmlUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GitHubMilestone_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubMilestone_repositoryId_number_key" ON "GitHubMilestone"("repositoryId", "number");

-- CreateTable GitHubIssue
CREATE TABLE IF NOT EXISTS "GitHubIssue" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "milestoneId" TEXT,
    "githubIssueId" TEXT NOT NULL,
    "issueNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'open',
    "authorUsername" TEXT,
    "assigneesJson" JSONB,
    "labelsJson" JSONB,
    "htmlUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "GitHubIssue_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubIssue_repositoryId_issueNumber_key" ON "GitHubIssue"("repositoryId", "issueNumber");
CREATE INDEX IF NOT EXISTS "GitHubIssue_state_idx" ON "GitHubIssue"("state");
CREATE INDEX IF NOT EXISTS "GitHubIssue_createdAt_idx" ON "GitHubIssue"("createdAt");

-- CreateTable Project
CREATE TABLE IF NOT EXISTS "Project" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "status" "ProjectStatus" NOT NULL DEFAULT 'PROPOSED',
    "departmentId" TEXT NOT NULL,
    "academicYear" "AcademicYear",
    "batch" TEXT,
    "section" TEXT,
    "readmeSummary" TEXT,
    "techStackSummary" TEXT,
    "startDate" TIMESTAMP(3),
    "completedDate" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Project_code_key" ON "Project"("code");
CREATE INDEX IF NOT EXISTS "Project_departmentId_status_idx" ON "Project"("departmentId", "status");
CREATE INDEX IF NOT EXISTS "Project_academicYear_idx" ON "Project"("academicYear");

-- CreateTable ProjectFaculty
CREATE TABLE IF NOT EXISTS "ProjectFaculty" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "facultyId" TEXT NOT NULL,
    "isLead" BOOLEAN NOT NULL DEFAULT true,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectFaculty_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProjectFaculty_projectId_facultyId_key" ON "ProjectFaculty"("projectId", "facultyId");
CREATE INDEX IF NOT EXISTS "ProjectFaculty_facultyId_idx" ON "ProjectFaculty"("facultyId");

-- CreateTable ProjectStudent
CREATE TABLE IF NOT EXISTS "ProjectStudent" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "roleLabel" TEXT,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectStudent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProjectStudent_projectId_studentId_key" ON "ProjectStudent"("projectId", "studentId");
CREATE INDEX IF NOT EXISTS "ProjectStudent_studentId_idx" ON "ProjectStudent"("studentId");

-- CreateTable ProjectRepository
CREATE TABLE IF NOT EXISTS "ProjectRepository" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectRepository_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProjectRepository_projectId_repositoryId_key" ON "ProjectRepository"("projectId", "repositoryId");
CREATE INDEX IF NOT EXISTS "ProjectRepository_repositoryId_idx" ON "ProjectRepository"("repositoryId");

-- Foreign Keys (idempotent guards)
DO $$ BEGIN
    ALTER TABLE "GitHubOrgMember" ADD CONSTRAINT "GitHubOrgMember_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "GitHubOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubOrgMember" ADD CONSTRAINT "GitHubOrgMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubTeam" ADD CONSTRAINT "GitHubTeam_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "GitHubOrganization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubTeam" ADD CONSTRAINT "GitHubTeam_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubTeamMember" ADD CONSTRAINT "GitHubTeamMember_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "GitHubTeam"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "Repository" ADD CONSTRAINT "Repository_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "GitHubOrganization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "Repository" ADD CONSTRAINT "Repository_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "RepositoryCollaborator" ADD CONSTRAINT "RepositoryCollaborator_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "Branch" ADD CONSTRAINT "Branch_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "PullRequestReview" ADD CONSTRAINT "PullRequestReview_pullRequestId_fkey" FOREIGN KEY ("pullRequestId") REFERENCES "PullRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubMilestone" ADD CONSTRAINT "GitHubMilestone_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubIssue" ADD CONSTRAINT "GitHubIssue_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "GitHubIssue" ADD CONSTRAINT "GitHubIssue_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "GitHubMilestone"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "Project" ADD CONSTRAINT "Project_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "Project" ADD CONSTRAINT "Project_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "ProjectFaculty" ADD CONSTRAINT "ProjectFaculty_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "ProjectFaculty" ADD CONSTRAINT "ProjectFaculty_facultyId_fkey" FOREIGN KEY ("facultyId") REFERENCES "FacultyProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "ProjectStudent" ADD CONSTRAINT "ProjectStudent_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "ProjectStudent" ADD CONSTRAINT "ProjectStudent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "ProjectRepository" ADD CONSTRAINT "ProjectRepository_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "ProjectRepository" ADD CONSTRAINT "ProjectRepository_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
