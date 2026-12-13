const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { after, before, test } = require("node:test");
const http = require("node:http");

process.env.NODE_ENV = "test";
process.env.AUTH_SECRET = "test-auth-secret";
delete process.env.STRIPE_WEBHOOK_SECRET;
delete process.env.STRIPE_SECRET_KEY;
delete process.env.STRIPE_PRICE_ID;

const app = require("./app");
const { hashPassword, verifyPassword } = require("./services/passwords");
const { signAuthToken, verifyAuthToken } = require("./services/tokens");
const billing = require("./routes/billing");
const { isSessionRevoked } = require("./middleware/auth");

let server;
let baseUrl;

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

function postJson(path, body, headers = {}) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body)
  });
}

// --- Unit: password hashing (Node scrypt, no new dependency) ---

test("passwords hash and verify, and reject wrong or malformed values", async () => {
  const stored = await hashPassword("correct horse battery staple");
  assert.notEqual(stored, "correct horse battery staple");
  assert.equal(await verifyPassword("correct horse battery staple", stored), true);
  assert.equal(await verifyPassword("wrong password", stored), false);
  assert.equal(await verifyPassword("anything", "not-a-hash"), false);
  assert.equal(await verifyPassword("anything", null), false);
});

// --- Unit: signed auth tokens ---

test("auth tokens verify, and tampered or expired tokens do not", () => {
  const token = signAuthToken({ id: 7, email: "a@b.com", role: "user" });
  assert.equal(verifyAuthToken(token).sub, 7);
  assert.equal(typeof verifyAuthToken(token).iatMs, "number");

  const [header, , signature] = token.split(".");
  const forgedPayload = Buffer.from(
    JSON.stringify({ sub: 7, role: "admin", iat: 1, exp: 9999999999 })
  ).toString("base64url");
  assert.equal(verifyAuthToken(`${header}.${forgedPayload}.${signature}`), null);
  assert.equal(verifyAuthToken(`${token}x`), null);
  assert.equal(verifyAuthToken("garbage"), null);

  const expired = signAuthToken({ id: 7 }, { ttlSeconds: -10 });
  assert.equal(verifyAuthToken(expired), null);
});

test("sessions issued before a password change are revoked", () => {
  const changedAt = new Date("2026-01-01T00:00:00.500Z");
  const row = { password_changed_at: changedAt };
  assert.equal(isSessionRevoked({ iatMs: changedAt.getTime() - 1 }, row), true);
  assert.equal(isSessionRevoked({ iatMs: changedAt.getTime() + 1 }, row), false);
  // Legacy tokens without iatMs fall back to iat in seconds.
  assert.equal(isSessionRevoked({ iat: 1767225599 }, row), true);
  assert.equal(isSessionRevoked({ iatMs: 1 }, { password_changed_at: null }), false);
  assert.equal(isSessionRevoked({ iatMs: 1 }, null), false);
});

// --- Unit: Stripe webhook signatures ---

test("webhook signatures verify only with the right secret and body", () => {
  const secret = "whsec_test_secret";
  const body = JSON.stringify({ type: "ping" });
  const timestamp = "1700000000";
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  const header = `t=${timestamp},v1=${signature}`;

  assert.equal(billing.verifyWebhookSignature(body, header, secret), true);
  assert.equal(billing.verifyWebhookSignature(`${body} `, header, secret), false);
  assert.equal(billing.verifyWebhookSignature(body, header, "other-secret"), false);
  assert.equal(billing.verifyWebhookSignature(body, null, secret), false);
});

// --- HTTP: register validation runs before any database query ---

test("register rejects blank name, bad email and short password", async () => {
  let response = await postJson("/api/auth/register", {
    name: " ", email: "a@b.com", password: "password123"
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "name must be between 1 and 120 characters"
  });

  response = await postJson("/api/auth/register", {
    name: "Ada", email: "not-an-email", password: "password123"
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "email must be a valid email address"
  });

  response = await postJson("/api/auth/register", {
    name: "Ada", email: "a@b.com", password: "short"
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "password must be between 8 and 128 characters"
  });
});

test("login and forgot-password validate input before the database", async () => {
  let response = await postJson("/api/auth/login", {
    email: "not-an-email", password: "x"
  });
  assert.equal(response.status, 400);

  response = await postJson("/api/auth/login", { email: "a@b.com" });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "password is required" });

  response = await postJson("/api/auth/forgot-password", { email: "nope" });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "email must be a valid email address"
  });
});

test("verify-email and reset-password reject missing tokens", async () => {
  let response = await postJson("/api/auth/verify-email", { token: "" });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "token is required" });

  response = await postJson("/api/auth/reset-password", {
    token: "", password: "password123"
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "token is required" });
});

// --- HTTP: protected routes reject anonymous and tampered sessions ---

test("me, users, products and billing require authentication", async () => {
  for (const path of ["/api/auth/me", "/api/users", "/api/products", "/api/billing/subscription"]) {
    const response = await fetch(`${baseUrl}${path}`);
    assert.equal(response.status, 401, path);
  }

  const checkout = await postJson("/api/billing/checkout", {});
  assert.equal(checkout.status, 401);
});

test("tampered and expired cookies are rejected before the database", async () => {
  let response = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { cookie: "token=aaa.bbb.ccc" }
  });
  assert.equal(response.status, 401);

  const expired = signAuthToken({ id: 7 }, { ttlSeconds: -10 });
  response = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { cookie: `token=${expired}` }
  });
  assert.equal(response.status, 401);
});

test("logout clears the auth cookie", async () => {
  const response = await postJson("/api/auth/logout", {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });

  const setCookie = response.headers.get("set-cookie") || "";
  assert.match(setCookie, /^token=;/);
  assert.match(setCookie, /Expires=Thu, 01 Jan 1970/);
});

// --- HTTP: billing webhook hook behaves honestly without configuration ---

test("webhook returns 501 until STRIPE_WEBHOOK_SECRET is set", async () => {
  const response = await fetch(`${baseUrl}/api/billing/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "ping" })
  });
  assert.equal(response.status, 501);
});

test("webhook rejects a bad signature when a secret is configured", async () => {
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
  try {
    const response = await fetch(`${baseUrl}/api/billing/webhook`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "stripe-signature": "t=1700000000,v1=deadbeef"
      },
      body: JSON.stringify({ type: "ping" })
    });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Invalid webhook signature" });
  } finally {
    delete process.env.STRIPE_WEBHOOK_SECRET;
  }
});
