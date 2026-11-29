# Installation

## 1. Install Node.js

Install Node.js 20 LTS and confirm the tools:

```text
node --version
npm --version
```

## 2. Create Supabase project

Create an authentication-enabled Supabase project. Obtain:

- Project URL
- Public anon key
- Server-only service-role key
- PostgreSQL connection URL only for trusted server jobs

Never place the service-role key or database password in `VITE_*` variables or React source code.

## 3. Database setup

Open the Supabase SQL Editor and execute, in order:

1. `database/schema.sql`
2. `database/functions.sql`
3. `database/policies.sql`
4. `database/seed.sql`

## 4. Install dependencies

```text
npm install --workspaces
```

## 5. Configure environment

Copy `.env.example` to `.env`. Replace placeholders using generated secrets. Never commit `.env`.

## 6. Run locally

Terminal 1:

```text
npm run dev
```

Terminal 2:

```text
npm run dev:client
```
