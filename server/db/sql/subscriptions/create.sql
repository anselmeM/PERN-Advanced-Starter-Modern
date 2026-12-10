/*
    Creates table Subscriptions: one billing row per user (single-tenant MVP).
    Rows are created free at registration and upgraded by Stripe webhooks.
*/

CREATE TABLE IF NOT EXISTS ${schema~}.subscriptions
(
    id serial PRIMARY KEY,
    user_id int NOT NULL REFERENCES ${schema~}.users(id) ON DELETE CASCADE,
    stripe_customer_id text NULL,
    stripe_subscription_id text NULL,
    plan text NOT NULL DEFAULT 'free',
    status text NOT NULL DEFAULT 'free',
    current_period_end timestamptz NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT subscriptions_user_unique UNIQUE (user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_stripe_sub_idx
    ON ${schema~}.subscriptions(stripe_subscription_id)
    WHERE stripe_subscription_id IS NOT NULL;
