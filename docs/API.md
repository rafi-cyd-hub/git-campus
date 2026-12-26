# CAMPUSGIT API Reference

All protected endpoints return JSON `{ success: boolean, data?: T, error?: string }` and validate:
1. Database-backed session authentication
2. Role permission (`src/lib/rbac.ts`)
3. Department scope
4. Resource ownership

## Endpoints

### Auth & Security
- `GET /api/auth/setup` — Check whether initial Super Admin exists
- `POST /api/auth/setup` — Create initial Super Admin (only when 0 Super Admins exist)
- `POST /api/auth/login` — Authenticate with username or email + password, create DB session cookie, record `AppLoginHistory`
- `POST /api/auth/logout` — Revoke DB session and clear cookie
- `POST /api/auth/forgot-password` — Request password reset email
- `POST /api/auth/reset-password` — Reset password using single-use token
- `POST /api/auth/change-password` — Change password and rotate sessions
- `GET /api/auth/me` — Current authenticated user
- `GET /api/auth/login-history` — CAMPUSGIT login history (scoped)

### Departments, Users & Provisioning
- `GET /api/departments`, `POST /api/departments`
- `GET /api/departments/[id]`, `PATCH /api/departments/[id]`
- `GET /api/users`, `POST /api/users`
- `POST /api/users/bulk-import`
- `PATCH /api/users/[id]/status`
- `GET /api/faculty`, `GET /api/students`, `POST /api/students/promote`
- `PATCH /api/profile/github` — Link faculty GitHub username
- `POST /api/admin/bootstrap-college` — Super Admin batch provisioning for 6 RGMCET departments, Principal, HODs, and 5 Faculty

### Faculty–Student Mapping
- `GET /api/assignments`, `POST /api/assignments`
- `DELETE /api/assignments/[id]`

### GitHub Organization, Teams & Security
- `GET /api/organization`, `POST /api/organization` — View or configure RGMCET GitHub organization
- `POST /api/organization/sync` — Sync organization members, teams, and repo counts from GitHub
- `POST /api/organization/teams` — Create department GitHub team
- `GET /api/admin/security` — Institutional security overview, revoked accounts, and permission change audit logs

### Projects & Repositories
- `GET /api/projects`, `POST /api/projects`
- `GET /api/projects/[id]`, `PATCH /api/projects/[id]` — Project details & lifecycle updates (`PROPOSED` → `APPROVED` → `ACTIVE` → `COMPLETED` → `ARCHIVED`)
- `GET /api/repositories`, `GET /api/repositories/[id]`
- `PATCH /api/repositories/[id]/archive` — Archive or unarchive repository

### GitHub OAuth, Activity & Tech Stack
- `GET|POST /api/github/connect` — Generate OAuth URL with HMAC state
- `GET /api/github/callback` — Validate state, exchange code, encrypt tokens, queue sync
- `POST /api/github/disconnect` — Clear encrypted tokens and mark disconnected
- `POST /api/github/sync` — Queue background sync job
- `GET /api/commits`, `GET /api/pull-requests`, `GET /api/activities`
- `GET /api/technologies`, `GET|POST /api/repository-scans`

### Reports, Webhooks & Admin
- `GET /api/reports?type=...&format=json|xlsx|pdf|csv` (supports `departmentId`, `academicYear`, `facultyId`, `studentId`, `repositoryId`, `projectId`, `from`, `to` filters)
- `POST /api/webhooks/github` — Verify `X-Hub-Signature-256`, deduplicate `X-GitHub-Delivery`, queue `pg-boss` job (`push`, `pull_request`, `pull_request_review`, `issues`, `membership`, `repository`, `release`, `workflow_run`)
- `GET|POST /api/admin/system-health` — Super Admin only
- `GET /api/dashboard` — Role-specific dashboard data
