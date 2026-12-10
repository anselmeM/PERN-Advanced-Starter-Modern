/*
    Inserts or updates a user's subscription (one row per user).
*/

INSERT INTO ${schema~}.subscriptions(
    user_id, stripe_customer_id, stripe_subscription_id, plan, status, current_period_end
)
VALUES(${userId}, ${stripeCustomerId}, ${stripeSubscriptionId}, ${plan}, ${status}, ${currentPeriodEnd})
ON CONFLICT (user_id) DO UPDATE SET
    stripe_customer_id = COALESCE(EXCLUDED.stripe_customer_id, ${schema~}.subscriptions.stripe_customer_id),
    stripe_subscription_id = COALESCE(EXCLUDED.stripe_subscription_id, ${schema~}.subscriptions.stripe_subscription_id),
    plan = EXCLUDED.plan,
    status = EXCLUDED.status,
    current_period_end = EXCLUDED.current_period_end,
    updated_at = now()
RETURNING *
