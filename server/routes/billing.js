const crypto = require("node:crypto");
const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");
const { getAppUrl } = require("../services/mailer");

const router = express.Router();

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function billingConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);
}

function notConfigured() {
  return httpError(
    501,
    "Billing is not configured. Set STRIPE_SECRET_KEY and STRIPE_PRICE_ID (see README)."
  );
}

function asyncRoute(handler) {
  return async (req, res, next) => {
    try {
      const result = await handler(req, res);
      if (result !== undefined && !res.headersSent) res.json(result);
    } catch (error) {
      next(error);
    }
  };
}

// GET /api/billing/subscription — the signed-in user's own plan.
router.get("/subscription", requireAuth, asyncRoute(async (req) => {
  const subscription = await db.subscriptions.findByUserId(req.user.id);
  return {
    subscription: subscription || {
      userId: req.user.id,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      plan: "free",
      status: "free",
      currentPeriodEnd: null
    }
  };
}));

// POST /api/billing/checkout — creates a Stripe Checkout Session over the
// Stripe REST API (no SDK dependency in the starter).
router.post("/checkout", requireAuth, asyncRoute(async (req) => {
  if (!billingConfigured()) throw notConfigured();

  const appUrl = getAppUrl();
  const form = new URLSearchParams();
  form.set("mode", "subscription");
  form.set("line_items[0][price]", process.env.STRIPE_PRICE_ID);
  form.set("line_items[0][quantity]", "1");
  form.set("success_url", `${appUrl}/dashboard?billing=success`);
  form.set("cancel_url", `${appUrl}/dashboard?billing=cancelled`);
  form.set("client_reference_id", String(req.user.id));
  form.set("metadata[userId]", String(req.user.id));

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: form
  });
  const session = await response.json();
  if (!response.ok) {
    throw httpError(502, session.error?.message || "Stripe checkout failed");
  }
  return { url: session.url };
}));

/*
    Stripe webhook signature check: v1 = HMAC_SHA256(secret, "t.rawBody").
    Exported for tests. The raw-body handler below is mounted in app.js
    BEFORE the JSON parser, which is required for verification.
*/
function verifyWebhookSignature(rawBody, signatureHeader, secret) {
  if (!signatureHeader || !secret) return false;
  const pairs = signatureHeader.split(",").map((part) => part.split("="));
  const timestamp = pairs.find(([key]) => key === "t")?.[1];
  const signature = pairs.find(([key]) => key === "v1")?.[1];
  if (!timestamp || !signature) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  return actualBuffer.length === expectedBuffer.length
    && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

function epochToDate(seconds) {
  return seconds ? new Date(seconds * 1000) : null;
}

async function handleWebhookEvent(event) {
  const object = event.data?.object || {};

  if (event.type === "checkout.session.completed") {
    const userId = object.client_reference_id || object.metadata?.userId;
    if (!userId) return;
    await db.subscriptions.upsert({
      userId,
      stripeCustomerId: object.customer || null,
      stripeSubscriptionId: object.subscription || null,
      plan: "pro",
      status: "active",
      currentPeriodEnd: null
    });
    return;
  }

  if (event.type === "customer.subscription.created"
    || event.type === "customer.subscription.updated"
    || event.type === "customer.subscription.deleted") {
    const existing = object.id
      ? await db.subscriptions.findByStripeSubscriptionId(object.id)
      : null;
    const userId = existing?.userId || object.metadata?.userId;
    if (!userId) return;
    const cancelled = event.type === "customer.subscription.deleted"
      || object.status === "canceled";
    await db.subscriptions.upsert({
      userId,
      stripeCustomerId: object.customer || existing?.stripeCustomerId || null,
      stripeSubscriptionId: object.id || null,
      plan: cancelled ? "free" : "pro",
      status: cancelled ? "canceled" : (object.status || "active"),
      currentPeriodEnd: epochToDate(object.current_period_end)
    });
  }
}

// Raw-body handler (see app.js for mount order).
async function webhookHandler(req, res) {
  try {
    const secret = process.env.STRIPE_WEBHOOK_SECRET || "";
    if (!secret) {
      return res.status(501).json({
        error: "Webhooks are not configured. Set STRIPE_WEBHOOK_SECRET (see README)."
      });
    }
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
    if (!verifyWebhookSignature(rawBody, req.headers["stripe-signature"], secret)) {
      return res.status(400).json({ error: "Invalid webhook signature" });
    }
    const event = JSON.parse(rawBody);
    await handleWebhookEvent(event);
    return res.json({ received: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Webhook handling failed" });
  }
}

module.exports = router;
module.exports.webhookHandler = webhookHandler;
module.exports.verifyWebhookSignature = verifyWebhookSignature;
module.exports.billingConfigured = billingConfigured;
