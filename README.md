# Secure Management System

A database-driven React and Express information management system built around CIA Triad, RBAC, audit accountability, secure backups, and disaster recovery principles.

## Primitives

- React/Vite frontend in `client/`
- Express REST backend in `server/`
- Supabase Authentication with mandatory TOTP or Gmail email OTP MFA
- Supabase PostgreSQL operational storage and RBAC
- Supabase-managed backups and optional Google Drive copies
- PostgreSQL schema and RLS policies in `database/`
- Security and operational documentation in `documentation/`

## Prerequisites

- Node.js 20 or later
- A Supabase project

## Initial setup

Follow [the installation guide](documentation/installation.md) to configure Supabase,
apply the database migrations, and create the first Administrator.

## Supabase setup

Supabase is the primary database and authentication provider.

1. Create a Supabase project.
2. Configure email/password authentication and custom SMTP if email MFA is required.
3. Execute `database/schema.sql`, `database/functions.sql`, `database/policies.sql`, and
   `database/seed.sql` in the Supabase SQL Editor.
4. Execute the Supabase migration files in `database/migrations/`.
5. Configure the root `.env` using public and server-only Supabase values.
6. Run `npm install --workspaces`, then start the API and frontend.

For exact setup, MFA, role, backup, and deployment details, see the documentation folder.

## Vercel deployment

The root `vercel.json` deploys the Vite client and Express API as Vercel Services on
one domain. Configure these project environment variables in Vercel before the first
production deployment:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (public client key)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only secret)
- Optional `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` values override the
  corresponding `SUPABASE_*` values for the client build
- `CLIENT_ORIGIN` only when using a custom domain; Vercel deployment domains are
  allowed automatically

In production, the client always uses the same-domain `/api` route, even if
`VITE_API_BASE_URL` is set for local development. The frontend service rewrites
client-side routes to `index.html`, so direct visits and page refreshes continue to
work. Apply the Supabase schema and migrations before enabling production traffic.
