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
- `POST /api/auth/login` — Authenticate with email/password, create DB session cookie, record `AppLoginHistory`
- `POST /api/auth/logout` — Revoke DB session and clear cookie
- `POST /api/auth/forgot-password` — Request password reset email
- `POST /api/auth/reset-password` — Reset password using single-use token
- `POST /api/auth/change-password` — Change password and rotate sessions
- `GET /api/auth/me` — Current authenticated user
- `GET /api/auth/login-history` — CAMPUSGIT login history (scoped)

### Departments & Users
- `GET /api/departments`, `POST /api/departments`
- `GET /api/departments/[id]`, `PATCH /api/departments/[id]`
- `GET /api/users`, `POST /api/users`
- `POST /api/users/bulk-import`
- `PATCH /api/users/[id]/status`
- `GET /api/faculty`, `GET /api/students`, `POST /api/students/promote`

### Faculty–Student Mapping
- `GET /api/assignments`, `POST /api/assignments`
- `DELETE /api/assignments/[id]`

### GitHub, Repositories, Activity & Tech Stack
- `GET|POST /api/github/connect` — Generate OAuth URL with HMAC state
- `GET /api/github/callback` — Validate state, exchange code, encrypt tokens, queue sync
- `POST /api/github/disconnect` — Clear encrypted tokens and mark disconnected
- `POST /api/github/sync` — Queue background sync job
- `GET /api/repositories`, `GET /api/repositories/[id]`
- `GET /api/commits`, `GET /api/pull-requests`, `GET /api/activities`
- `GET /api/technologies`, `GET|POST /api/repository-scans`

### Reports, Webhooks & Admin
- `GET /api/reports?type=...&format=json|xlsx|csv`
- `POST /api/webhooks/github` — Verify `X-Hub-Signature-256`, deduplicate `X-GitHub-Delivery`, queue `pg-boss` job
- `GET|POST /api/admin/system-health` — Super Admin only
- `GET /api/dashboard` — Role-specific dashboard data
