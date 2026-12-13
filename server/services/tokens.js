const crypto = require("node:crypto");

const DEFAULT_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET || process.env.SESSION_SECRET || "";
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set in production");
  }
  return "dev-only-insecure-secret-change-me";
}

function base64url(input) {
  return Buffer.from(input).toString("base64url");
}

function signAuthToken(user, { ttlSeconds = DEFAULT_TTL_SECONDS } = {}) {
  const nowMs = Date.now();
  const now = Math.floor(nowMs / 1000);
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({
    sub: user.id,
    email: user.email || null,
    role: user.role || "user",
    iat: now,
    // Millisecond issue time lets requireAuth revoke sessions neatly
    // after a password change, even within the same second.
    iatMs: nowMs,
    exp: now + ttlSeconds
  }));
  const signature = crypto
    .createHmac("sha256", getAuthSecret())
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}

// Returns the payload, or null for any tampered, malformed or expired token.
function verifyAuthToken(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;

  const expected = crypto
    .createHmac("sha256", getAuthSecret())
    .update(`${header}.${payload}`)
    .digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length
    || !crypto.timingSafeEqual(actual, expected)) {
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!Number.isInteger(parsed.sub) || parsed.sub < 1) return null;
  if (typeof parsed.exp !== "number"
    || parsed.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return parsed;
}

// Opaque single-use tokens (verify email / reset password). Only the
// SHA-256 hash is stored in the database, never the raw token.
function createOpaqueToken() {
  return crypto.randomBytes(32).toString("base64url");
}

function hashToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

module.exports = {
  createOpaqueToken,
  hashToken,
  signAuthToken,
  verifyAuthToken,
  DEFAULT_TTL_SECONDS
};
