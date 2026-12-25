# CAMPUSGIT Database Design

CAMPUSGIT uses PostgreSQL with Prisma ORM (`prisma/schema.prisma`). Initial SQL migration is located at `prisma/migrations/0001_init/migration.sql`.

## Entity-Relationship Diagram

```mermaid
erDiagram
    Department ||--o{ User : "contains"
    Department ||--o| User : "hod"
    Department ||--o{ FacultyProfile : "has"
    Department ||--o{ StudentProfile : "has"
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
    Repository ||--o{ RepositoryScan : "scans"
    Repository ||--o{ RepositoryTechnology : "detectedTech"
    TechnologyTag ||--o{ RepositoryTechnology : "taggedIn"
    RepositoryScan ||--o{ RepositoryTechnology : "produced"
```
