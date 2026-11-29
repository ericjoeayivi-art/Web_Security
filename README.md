# Secure Management System

A database-driven React and Express information management system built around CIA Triad, RBAC, audit accountability, secure backups, and disaster recovery principles.

## Primitives

- React/Vite frontend in `client/`
- Express REST backend in `server/`
- Supabase PostgreSQL and Supabase Auth
- PostgreSQL schema and RLS policies in `database/`
- Security and operational documentation in `documentation/`

## Prerequisites

- Node.js 20 or later
- A Supabase project
- PostgreSQL access through Supabase SQL Editor or Supabase CLI

## Initial setup

1. Copy `.env.example` to `.env` and fill in real server-side values.
2. Run `database/schema.sql`, `database/functions.sql`, `database/policies.sql`, and `database/seed.sql` in the Supabase SQL Editor.
3. Run `npm install --workspaces`.
4. Start the API with `npm run dev`.
5. Start the frontend with `npm run dev:client`.

No credentials or password values should be committed to Git.
