# CAMPUSGIT Database Design

CAMPUSGIT uses PostgreSQL with Prisma ORM (`prisma/schema.prisma`).
Migrations:
- `prisma/migrations/0001_init/migration.sql` (initial 19 normalized models)
- `prisma/migrations/0002_institutional_enhancements/migration.sql` (additive idempotent migration for GitHub Organization, Teams, Collaborators, Branches, PR Reviews, Issues, Milestones, Projects, and student batch/section fields)

## Entity-Relationship Diagram

```mermaid
erDiagram
    Department ||--o{ User : "contains"
    Department ||--o| User : "hod"
    Department ||--o{ FacultyProfile : "has"
    Department ||--o{ StudentProfile : "has"
    Department ||--o{ Project : "owns"
    Department ||--o{ GitHubTeam : "linkedTeam"
    GitHubOrganization ||--o{ GitHubOrgMember : "members"
    GitHubOrganization ||--o{ GitHubTeam : "teams"
    GitHubOrganization ||--o{ Repository : "repos"
    Project ||--o{ ProjectFaculty : "guides"
    Project ||--o{ ProjectStudent : "team"
    Project ||--o{ ProjectRepository : "linkedRepos"
    User ||--o| FacultyProfile : "facultyProfile"
    User ||--o| StudentProfile : "studentProfile"
    User ||--o{ Session : "sessions"
    User ||--o{ AppLoginHistory : "loginHistory"
    User ||--o{ AuditLog : "auditLogs"
    FacultyProfile ||--o{ FacultyStudentAssignment : "mentors"
    StudentProfile ||--o{ FacultyStudentAssignment : "assignedTo"
    StudentProfile ||--o{ AcademicHistory : "promotions"
    StudentProfile ||--o| GitHubAccount : "connects"
    GitHubAccount ||--o{ Repository : "owns"
    GitHubAccount ||--o{ GitHubActivity : "dailyActivity"
    Repository ||--o{ Commit : "commits"
    Repository ||--o{ PullRequest : "pullRequests"
    PullRequest ||--o{ PullRequestReview : "reviews"
    Repository ||--o{ GitHubIssue : "issues"
    Repository ||--o{ GitHubMilestone : "milestones"
    Repository ||--o{ Branch : "branches"
    Repository ||--o{ RepositoryCollaborator : "collaborators"
    Repository ||--o{ RepositoryScan : "scans"
    Repository ||--o{ RepositoryTechnology : "detectedTech"
    TechnologyTag ||--o{ RepositoryTechnology : "taggedIn"
    RepositoryScan ||--o{ RepositoryTechnology : "produced"
```
