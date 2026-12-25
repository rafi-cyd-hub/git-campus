# CAMPUSGIT Production Deployment Guide

## Prerequisites
- Docker & Docker Compose (or Node.js 22+ and PostgreSQL 16+)
- Configured `.env` file based on `.env.example`

## Deployment with Docker Compose
1. Copy `.env.example` to `.env` and populate all production secrets (`AUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, `DATABASE_URL`, GitHub App credentials, SMTP settings).
2. Build and start PostgreSQL and the web app:
   ```bash
   docker compose up -d --build
   ```
3. Run database migrations:
   ```bash
   docker compose exec app npx prisma migrate deploy
   ```
4. Run the background job worker (in a separate container or process):
   ```bash
   docker compose exec -d app npm run worker
   ```
5. Visit `<APP_URL>/setup` to create the initial Super Admin account.

## Database Backups
Schedule daily `pg_dump` backups of the PostgreSQL `campusgit` database:
```bash
pg_dump -U campusgit -d campusgit -F c -f campusgit_$(date +%F).dump
```
