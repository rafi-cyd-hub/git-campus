# GitHub App & OAuth Setup Guide

1. Go to **GitHub Developer Settings → GitHub Apps → New GitHub App**.
2. Set **GitHub App name** (e.g., `RGMCET-CAMPUSGIT`) and **Homepage URL** (`APP_URL`).
3. Set **Callback URL** to:
   ```
   <APP_URL>/api/github/callback
   ```
4. Enable **Expire user authorization tokens** (recommended).
5. Set **Webhook URL** to:
   ```
   <APP_URL>/api/webhooks/github
   ```
   and generate a strong **Webhook secret** (`GITHUB_WEBHOOK_SECRET`).
6. Subscribe to repository permissions (minimum required):
   - **Contents**: Read-only (for manifest & file extension tech-stack detection)
   - **Metadata**: Read-only
   - **Pull requests**: Read-only
7. Subscribe to webhook events:
   - `Push`
   - `Pull request`
   - `Repository`
8. Generate a **Private key** (`.pem`) and **Client secret**, and set in `.env`:
   - `GITHUB_APP_ID`
   - `GITHUB_CLIENT_ID`
   - `GITHUB_CLIENT_SECRET`
   - `GITHUB_PRIVATE_KEY`
   - `GITHUB_WEBHOOK_SECRET`
