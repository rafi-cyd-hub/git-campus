# CAMPUSGIT Architecture

CAMPUSGIT uses a **modular monolithic architecture** built on Next.js App Router, TypeScript, Prisma ORM, PostgreSQL, and `pg-boss`.

## Layers

1. **Presentation Layer (`src/app/**`, `src/components/**`)**
   - Server Components enforce initial session & role redirects.
   - Client Components use reusable UI primitives (`src/components/ui/*`) and domain components (`src/components/shared/*`) with React Hook Form + Zod validation.
2. **API Layer (`src/app/api/**`)**
   - Thin Next.js Route Handlers that parse/validate inputs with Zod, enforce authentication and RBAC, and delegate to the Service Layer.
3. **Service Layer (`src/services/**`)**
   - Encapsulates all business logic, transactions, department/ownership scope enforcement, and audit logging:
     - `auth.service.ts`
     - `department.service.ts`
     - `user.service.ts`
     - `assignment.service.ts`
     - `github.service.ts`
     - `repository.service.ts`
     - `dashboard.service.ts`
     - `report.service.ts`
4. **Database Layer (`prisma/schema.prisma`, `src/lib/prisma.ts`)**
   - Normalized PostgreSQL schema with foreign keys, unique constraints, indexes, and transactional updates.
5. **Background Job Layer (`src/jobs/queue.ts`, `src/jobs/worker.ts`)**
   - `pg-boss` backed by PostgreSQL for asynchronous GitHub repository syncing, commit/PR ingestion, deterministic technology-stack scanning, webhook processing, and 6-hour recovery syncs.
6. **GitHub Integration Layer (`src/services/github.service.ts`, `src/lib/tech-detector.ts`)**
   - Octokit REST client, OAuth user authorization with HMAC state verification, AES-256-GCM encrypted token storage, HMAC-SHA256 webhook verification, and rule-based technology detection.
