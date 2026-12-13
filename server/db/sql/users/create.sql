/*
    Creates table Users, including the SaaS auth columns.

    Fresh installs get every column from CREATE TABLE. Existing
    installs get the new columns from the idempotent ALTER TABLE
    statements below, so `npm run db:setup` is safe to re-run.
    Legacy demo users keep NULL email/password and cannot log in.
*/

CREATE TABLE IF NOT EXISTS ${schema~}.users
(
    id serial PRIMARY KEY,
    name text NOT NULL,
    message text NULL,
    tacos boolean NULL DEFAULT false,
    email text NULL,
    password_hash text NULL,
    role text NOT NULL DEFAULT 'user',
    email_verified_at timestamptz NULL,
    verify_token_hash text NULL,
    verify_token_expires_at timestamptz NULL,
    reset_token_hash text NULL,
    reset_token_expires_at timestamptz NULL,
    password_changed_at timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS verify_token_hash text;
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS verify_token_expires_at timestamptz;
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS reset_token_hash text;
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS reset_token_expires_at timestamptz;
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE ${schema~}.users ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique_idx
    ON ${schema~}.users(email) WHERE email IS NOT NULL;
