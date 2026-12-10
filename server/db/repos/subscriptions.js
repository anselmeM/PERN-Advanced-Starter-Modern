const sql = require('../sql').subscriptions;

const FREE_SUBSCRIPTION = {
  userId: null,
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  plan: 'free',
  status: 'free',
  currentPeriodEnd: null
};

function toSubscription(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
    plan: row.plan,
    status: row.status,
    currentPeriodEnd: row.current_period_end,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

class SubscriptionsRepository {
  constructor(db, pgp) {
    this.db = db;
    this.pgp = pgp;
  }

  create() {
    return this.db.none(sql.create);
  }

  // Creates the free row every registered user starts with.
  createFree(userId) {
    return this.upsert({
      userId,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      plan: 'free',
      status: 'free',
      currentPeriodEnd: null
    });
  }

  async upsert(values) {
    const row = await this.db.one(sql.upsert, {
      userId: +values.userId,
      stripeCustomerId: values.stripeCustomerId || null,
      stripeSubscriptionId: values.stripeSubscriptionId || null,
      plan: values.plan || 'free',
      status: values.status || 'free',
      currentPeriodEnd: values.currentPeriodEnd || null
    });
    return toSubscription(row);
  }

  async findByUserId(userId) {
    const row = await this.db.oneOrNone(
      'SELECT * FROM subscriptions WHERE user_id = $1',
      +userId
    );
    return toSubscription(row);
  }

  async findByStripeSubscriptionId(stripeSubscriptionId) {
    const row = await this.db.oneOrNone(
      'SELECT * FROM subscriptions WHERE stripe_subscription_id = $1',
      stripeSubscriptionId
    );
    return toSubscription(row);
  }
}

module.exports = SubscriptionsRepository;
module.exports.FREE_SUBSCRIPTION = FREE_SUBSCRIPTION;
module.exports.toSubscription = toSubscription;
