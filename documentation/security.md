# Security Architecture

## Server boundary

The service-role key, backup encryption key, Google credentials, and database password remain on the server or secret manager.

## Authentication and authorization

Local PostgreSQL is the authentication authority. Passwords are preprocessed with a
server-only HMAC pepper and stored as Argon2id hashes with a unique random salt.
The application requires a 12-character minimum password, rate-limits sign-in,
and applies temporary account lockout after repeated password failures.

TOTP is mandatory. TOTP secrets are encrypted at rest with AES-256-GCM and are
never sent to Supabase. Access and activation challenges are short-lived signed
tokens; refresh tokens are random, stored only as hashes, and rotated. Sessions
are revocable in PostgreSQL. Browser sessions use HttpOnly cookies, CSRF-token checks,
trusted-origin validation, and restricted credentialed CORS.

Role permissions are checked against PostgreSQL on every protected API request:

| Role | Access |
| --- | --- |
| Inputer | Create, read, and update permitted records |
| Manager | Read and provision Inputer accounts |
| Admin | Read, deactivate, and reissue activation for Inputer accounts; read audit events |
| Administrator | Full application administration, including assigning elevated roles |

Deactivation is reversible through a new activation flow. It revokes sessions and
clears the user's TOTP secret. Administrators cannot deactivate or reset the last
active Administrator account.

## Authorisation

Local role permissions are stored in PostgreSQL and checked by the API on every protected request. Supabase RLS policies separately protect records in the optional cloud database.

## Audit protection

Audit inserts require a trusted server identity. Ordinary users should receive no INSERT, UPDATE, or DELETE privileges for audit tables.

## Data protection and synchronization

Authentication identities, password hashes, role assignments, sessions, activation
codes, and MFA secrets remain local and are excluded from synchronization. Supported
operational records are queued in PostgreSQL for optional Supabase synchronization; the
cloud copy wins a conflict. Use TLS for remote database/cloud connections and restrict
the Supabase service-role key to the server.

PostgreSQL dumps are encrypted with AES-256-GCM before being written to disk. The backup
encryption key must be stored separately from both the database and backup directory.
Protect the backup directory with operating-system access controls and regularly test
restoration using a secured copy of the key.

## Request protection

Use Helmet, restricted CORS, bounded JSON bodies, rate limiting, server validation,
parameterised database operations, and redacted application logs. Do not expose
server-only secrets in frontend environment variables or commit `.env`.
