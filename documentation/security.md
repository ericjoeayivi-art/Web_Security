# Security Architecture

## Server boundary

The service-role key, backup encryption key, Google credentials, and database password remain on the server or secret manager.

## Authentication

Supabase Auth is the source of password storage and identity sessions. The Express API validates Supabase access tokens using the Supabase JWKS endpoint.

## Authorisation

Permissions are stored in PostgreSQL and enforced through the `has_permission` function. Administrative operations must use both API middleware and database RLS.

## Audit protection

Audit inserts require a trusted server identity. Ordinary users should receive no INSERT, UPDATE, or DELETE privileges for audit tables.

## Data protection

Supabase provides encryption in transit and at rest. Backup exports must also use application-level encryption before local or Google Drive storage.

## Request protection

Use Helmet, restricted CORS, bounded JSON bodies, rate limiting, server validation, parameterised database operations, and redacted application logs.
