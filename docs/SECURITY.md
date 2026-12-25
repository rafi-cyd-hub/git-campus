# CAMPUSGIT Security Architecture

- **Password Hashing**: Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`) via `argon2`.
- **Sessions**: Opaque 256-bit tokens stored in PostgreSQL `Session` table (`httpOnly`, `sameSite=lax`, `secure` in production). Revoked immediately on logout, account deactivation, password reset, and password change.
- **Role-Based Access Control**: Strictly 5 roles (`SUPER_ADMIN`, `PRINCIPAL`, `HOD`, `FACULTY`, `STUDENT`). Users cannot self-escalate roles. Every API validates auth, role permission, department scope, and resource ownership.
- **GitHub Token Encryption**: OAuth access and refresh tokens are encrypted at rest using AES-256-GCM (`TOKEN_ENCRYPTION_KEY`) and never sent to the browser.
- **OAuth State Protection**: HMAC-SHA256 signed state parameter bound to the student's user ID and validated with constant-time comparison plus `httpOnly` cookie verification.
- **Webhook Verification**: `X-Hub-Signature-256` verified with HMAC-SHA256 + `crypto.timingSafeEqual` and deduplicated via `X-GitHub-Delivery`.
- **Rate Limiting**: Applied to `/api/auth/login` and `/api/auth/forgot-password`.
- **Audit Logging**: All sensitive mutations (account creation, status changes, department updates, faculty-student mappings, GitHub connect/disconnect, password changes) are logged to `AuditLog`.
