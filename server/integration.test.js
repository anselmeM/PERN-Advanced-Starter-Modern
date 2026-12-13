/*
    Database-backed integration tests. These run against a real
    PostgreSQL database named by TEST_DATABASE_URL, for example:

        Postgres:  postgres://postgres@localhost:5432/pern_starter_test
        npm test:  npm run test:db

    The database name must contain "test"; otherwise every test is
    skipped, so a stray TEST_DATABASE_URL can never wipe a dev database.
    The test database is created if missing and test rows (emails
    @example.invalid) are deleted before and after the run.
*/
const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const http = require("node:http");
const crypto = require("node:crypto");

const TEST_URL = process.env.TEST_DATABASE_URL || "";
let testDbName = "";
try {
  testDbName = decodeURIComponent(new URL(TEST_URL).pathname.slice(1));
} catch {
  testDbName = "";
}
const skipReason = !TEST_URL
  ? "TEST_DATABASE_URL is not set"
  : !/test/.test(testDbName)
    ? "TEST_DATABASE_URL database name must contain 'test'"
    : false;

let app;
let db;
let createOpaqueToken;
let hashToken;
let server;
let baseUrl;

if (!skipReason) {
  process.env.NODE_ENV = "test";
  process.env.AUTH_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.DATABASE_URL = TEST_URL;
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_PRICE_ID;
  delete process.env.STRIPE_WEBHOOK_SECRET;
  delete process.env.MAIL_HOST;
  app = require("./app");
  db = require("./db");
  ({ createOpaqueToken, hashToken } = require("./services/tokens"));
}

const EMAIL_A = "itest-a@example.invalid";
const EMAIL_B = "itest-b@example.invalid";
// Generated per run so no password-like literal lives in the repo.
const PASSWORD_A = crypto.randomBytes(12).toString("base64url");
const PASSWORD_B = crypto.randomBytes(12).toString("base64url");
const NEW_PASSWORD_A = crypto.randomBytes(12).toString("base64url");

async function cleanupTestRows() {
  await db.none(
    `DELETE FROM products WHERE user_id IN
       (SELECT id FROM users WHERE email LIKE $1)`,
    ["itest-%@example.invalid"]
  );
  await db.none("DELETE FROM users WHERE email LIKE $1", [
    "itest-%@example.invalid"
  ]);
}

before(async () => {
  if (skipReason) return;

  // Create the test database if it does not exist yet.
  const pgp = require("pg-promise")();
  const adminUrl = new URL(TEST_URL);
  adminUrl.pathname = "/postgres";
  const admin = pgp(adminUrl.toString());
  try {
    await admin.none(`CREATE DATABASE "${testDbName.replaceAll('"', "")}"`);
  } catch (error) {
    if (error.code !== "42P04") throw error; // duplicate_database is fine
  } finally {
    await admin.$pool.end();
  }

  await db.tx("test-setup", async (transaction) => {
    await transaction.users.create();
    await transaction.products.create();
    await transaction.subscriptions.create();
  });
  await cleanupTestRows();

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (skipReason) return;
  await cleanupTestRows();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await db.$pool.end();
});

async function req(method, path, { body, cookie } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  const setCookie = response.headers.get("set-cookie") || "";
  const tokenMatch = setCookie.match(/token=([^;]*)/);
  return {
    status: response.status,
    json,
    cookie: tokenMatch && tokenMatch[1] ? `token=${tokenMatch[1]}` : null
  };
}

const skip = skipReason ? { skip: skipReason } : {};

let userA;
let cookieA;
let cookieB;
let productId;

test("register creates a free subscription and a verifiable account", skip, async () => {
  const registered = await req("POST", "/api/auth/register", {
    body: { name: "Test A", email: EMAIL_A, password: PASSWORD_A }
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.json.user.email, EMAIL_A);
  assert.equal(registered.json.user.emailVerifiedAt, null);
  assert.equal(registered.json.subscription.plan, "free");
  assert.ok(registered.cookie, "register sets the session cookie");
  userA = registered.json.user;
  cookieA = registered.cookie;

  const duplicate = await req("POST", "/api/auth/register", {
    body: { name: "Test A", email: EMAIL_A, password: PASSWORD_A }
  });
  assert.equal(duplicate.status, 409);

  // Seed a verification token directly; the raw token travels by email
  // in real flows, and the endpoint only ever sees its hash check.
  const rawToken = createOpaqueToken();
  await db.users.setVerifyToken(
    userA.id,
    hashToken(rawToken),
    new Date(Date.now() + 60 * 60 * 1000)
  );
  const verified = await req("POST", "/api/auth/verify-email", {
    body: { token: rawToken }
  });
  assert.equal(verified.status, 200);
  assert.ok(verified.json.user.emailVerifiedAt);

  const me = await req("GET", "/api/auth/me", { cookie: cookieA });
  assert.equal(me.status, 200);
  assert.ok(me.json.user.emailVerifiedAt);
});

test("products are private to their owner unless admin", skip, async () => {
  const created = await req("POST", "/api/products", {
    cookie: cookieA,
    body: { userId: userA.id, name: "Alpha" }
  });
  assert.equal(created.status, 201);
  productId = created.json.id;

  const registeredB = await req("POST", "/api/auth/register", {
    body: { name: "Test B", email: EMAIL_B, password: PASSWORD_B }
  });
  assert.equal(registeredB.status, 201);
  cookieB = registeredB.cookie;

  const listB = await req("GET", "/api/products", { cookie: cookieB });
  assert.equal(listB.status, 200);
  assert.equal(
    listB.json.filter((product) => product.name === "Alpha").length,
    0
  );

  const readB = await req("GET", `/api/products/${userA.id}/Alpha`, {
    cookie: cookieB
  });
  assert.equal(readB.status, 403);

  const createForA = await req("POST", "/api/products", {
    cookie: cookieB,
    body: { userId: userA.id, name: "Beta" }
  });
  assert.equal(createForA.status, 403);

  const deleteB = await req("DELETE", `/api/products/${productId}`, {
    cookie: cookieB
  });
  assert.equal(deleteB.status, 403);

  // Promote B to admin in SQL (the documented promotion path), then
  // B can list every product but A still only sees their own.
  await db.none("UPDATE users SET role = 'admin' WHERE email = $1", [EMAIL_B]);
  const listAdmin = await req("GET", "/api/products", { cookie: cookieB });
  assert.equal(
    listAdmin.json.filter((product) => product.name === "Alpha").length,
    1
  );
  const deleted = await req("DELETE", `/api/products/${productId}`, {
    cookie: cookieA
  });
  assert.equal(deleted.status, 200);
});

test("password reset revokes sessions issued before the change", skip, async () => {
  const login = await req("POST", "/api/auth/login", {
    body: { email: EMAIL_A, password: PASSWORD_A }
  });
  assert.equal(login.status, 200);
  const oldCookie = login.cookie;

  // Let the millisecond timestamps differ, then reset the password
  // through the real endpoint with a DB-seeded reset token.
  await new Promise((resolve) => setTimeout(resolve, 10));
  const rawToken = createOpaqueToken();
  await db.users.setResetToken(
    userA.id,
    hashToken(rawToken),
    new Date(Date.now() + 60 * 60 * 1000)
  );
  const reset = await req("POST", "/api/auth/reset-password", {
    body: { token: rawToken, password: NEW_PASSWORD_A }
  });
  assert.equal(reset.status, 200);

  const revoked = await req("GET", "/api/auth/me", { cookie: oldCookie });
  assert.equal(revoked.status, 401);

  const oldPassword = await req("POST", "/api/auth/login", {
    body: { email: EMAIL_A, password: PASSWORD_A }
  });
  assert.equal(oldPassword.status, 401);

  const newLogin = await req("POST", "/api/auth/login", {
    body: { email: EMAIL_A, password: NEW_PASSWORD_A }
  });
  assert.equal(newLogin.status, 200);
  const me = await req("GET", "/api/auth/me", { cookie: newLogin.cookie });
  assert.equal(me.status, 200);
});

test("billing stays honestly unconfigured without Stripe keys", skip, async () => {
  // cookieA was revoked by the password reset in the previous test.
  const subscription = await req("GET", "/api/billing/subscription", {
    cookie: cookieA
  });
  const login = await req("POST", "/api/auth/login", {
    body: { email: EMAIL_A, password: NEW_PASSWORD_A }
  });
  assert.equal(login.status, 200);
  const fresh = await req("GET", "/api/billing/subscription", {
    cookie: login.cookie
  });
  assert.equal(fresh.status, 200);
  assert.equal(fresh.json.subscription.plan, "free");
  assert.equal(subscription.status, 401);

  const checkout = await req("POST", "/api/billing/checkout", {
    cookie: login.cookie,
    body: {}
  });
  assert.equal(checkout.status, 501);

  const webhook = await req("POST", "/api/billing/webhook", {
    body: { type: "ping" }
  });
  assert.equal(webhook.status, 501);
});
