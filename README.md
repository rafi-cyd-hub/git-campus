# CAMPUSGIT — RGMCET GitHub Management Platform

Centralized college-level GitHub management platform for **Rajeev Gandhi Memorial College of Engineering and Technology (RGMCET)**.

## Roles
1. **Super Admin** — Full platform, department, user, GitHub config, and system health administration.
2. **Principal** — College-wide read-only overview and Department → HOD → Faculty → Student drill-down.
3. **HOD** — Department-scoped management, faculty-student mapping, and department reports.
4. **Faculty** — Mentoring dashboard scoped strictly to assigned students.
5. **Student** — Individual GitHub OAuth connection, repository tracking, contribution calendar, technology tags, and CAMPUSGIT login history.

## Quick Start (Local)
1. Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `AUTH_SECRET`, and `TOKEN_ENCRYPTION_KEY`.
2. Start PostgreSQL (or run `docker compose up -d postgres`).
3. Run database migrations:
   ```bash
   npx prisma migrate deploy
   ```
4. Start the Next.js server:
   ```bash
   npm run dev
   ```
5. Visit `http://localhost:3000/setup` to create the initial Super Admin account, or set `SEED_ADMIN_USERNAME` and `SEED_ADMIN_PASSWORD` in `.env` and run:
   ```bash
   npm run db:seed
   ```
6. Run the background job worker (in a separate terminal):
   ```bash
   npx tsx src/jobs/run-worker.ts
   ```

## Scripts
- `npm run dev` — Start development server
- `npm run build` — Build production bundle
- `npm run test` — Run Vitest unit, component, and security tests
- `npm run test:e2e` — Run Playwright E2E tests
- `npm run worker` — Run pg-boss background worker
- `npm run db:seed` — Seed local development/demo accounts (non-production only)
