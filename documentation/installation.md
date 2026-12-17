# Installation

## 1. Install Node.js

Install Node.js 20 LTS and confirm the tools:

```text
node --version
npm --version
```

## 2. Install and configure local PostgreSQL

Install PostgreSQL 16 or later and create a local database and restricted application
role. Authentication is local and does not require Supabase. The backup process also
requires the PostgreSQL `pg_dump` utility.

## 3. Configure local secrets

Copy `.env.example` to `.env`. Set the PostgreSQL connection values and generate independent
random secrets for `AUTH_PASSWORD_PEPPER`, `AUTH_TOTP_ENCRYPTION_KEY`,
`AUTH_JWT_SECRET`, and `BACKUP_ENCRYPTION_KEY`. The three encryption/signing keys
must each be base64-encoded random 32-byte values; the password pepper must contain
at least 32 random bytes. Keep `.env` private and server-side.

For example, PowerShell can generate key material without printing existing
credentials:

```powershell
node -e "const c=require('node:crypto'); for (const n of ['AUTH_PASSWORD_PEPPER','AUTH_TOTP_ENCRYPTION_KEY','AUTH_JWT_SECRET','BACKUP_ENCRYPTION_KEY']) console.log(n+'='+c.randomBytes(32).toString('base64'))"
```

Paste each generated value into the corresponding `.env` entry. Do not reuse keys.
Changing the password pepper without a migration/reset plan will prevent existing
password hashes from verifying.

## 4. Set up PostgreSQL

In an interactive terminal, open a PostgreSQL administrator session:

```text
psql -U postgres -d postgres
```

Create the application role and database. `\password` prompts without echoing the
password; use the same value for `LOCAL_PG_PASSWORD` in your private `.env` file.

```text
CREATE ROLE secure_app WITH LOGIN;
\password secure_app
CREATE DATABASE secure_management_offline OWNER secure_app;
\q
```

From the project root, initialize the local schema:

```text
psql -h 127.0.0.1 -U secure_app -d secure_management_offline -f database/postgres_offline_schema.sql
```

The schema creates local authentication, MFA, RBAC, operational, backup, and
synchronization tables and seeds the application roles. In pgAdmin, create the role
and database first, then execute the schema file in that database's Query Tool.

## 5. Optional Supabase synchronization

Create a Supabase project only if cloud synchronization is wanted. Configure
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server, then execute in the
Supabase SQL Editor:

1. `database/schema.sql`
2. `database/functions.sql`
3. `database/policies.sql`
4. `database/seed.sql`
5. `database/migrations/supabase_offline_sync.sql`

Only supported operational records are synchronized. Local passwords, role
assignments, sessions, activation codes, MFA secrets, and authentication records
are excluded.

## 6. Install dependencies

```text
npm install --workspaces
```

## 7. Create the first Administrator

Run this command from the project root in an interactive terminal. The password
prompt is not echoed:

```text
npm run bootstrap:admin --workspace server
```

Bootstrap is allowed only while the local authentication database is empty. The
Administrator chooses a password of at least 12 characters and must enroll TOTP
using an authenticator app at first sign-in.

## 8. Run locally

Terminal 1:

```text
npm run dev
```

Terminal 2:

```text
npm run dev:client
```

Open the frontend at `http://localhost:5173`. The API listens on port 5000 by default.
If you change either origin during local development, update `CLIENT_ORIGIN` and
`VITE_API_BASE_URL` consistently. Production always uses the same-domain `/api` route.
The API and PostgreSQL must remain running for login.

## 9. Backups

Set `BACKUP_ENCRYPTION_KEY` and `PG_DUMP_PATH`. Enable local backups in the
`backup_settings` table to schedule encrypted backups; Administrators can trigger a
manual backup from the dashboard. Files use AES-256-GCM and are stored under
`BACKUP_DIRECTORY`. Store the backup key separately from both the backup files and
the database; without it, encrypted backups cannot be recovered.
