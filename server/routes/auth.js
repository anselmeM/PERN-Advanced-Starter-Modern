const express = require("express");
const db = require("../db");
const {
  clearAuthCookie,
  publicUser,
  requireAuth,
  setAuthCookie
} = require("../middleware/auth");
const { hashPassword, verifyPassword } = require("../services/passwords");
const { createOpaqueToken, hashToken } = require("../services/tokens");
const { getAppUrl, sendEmail } = require("../services/mailer");

const router = express.Router();

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validateEmail(value) {
  const email = normalizeEmail(value);
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError(400, "email must be a valid email address");
  }
  return email;
}

function validatePassword(value) {
  if (typeof value !== "string" || value.length < 8 || value.length > 128) {
    throw httpError(400, "password must be between 8 and 128 characters");
  }
  return value;
}

function validateName(value) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 120) {
    throw httpError(400, "name must be between 1 and 120 characters");
  }
  return name;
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

async function sendVerificationEmail(user) {
  const rawToken = createOpaqueToken();
  await db.users.setVerifyToken(
    user.id,
    hashToken(rawToken),
    new Date(Date.now() + VERIFY_TTL_MS)
  );
  await sendEmail({
    to: user.email,
    subject: "Verify your email",
    text: [
      `Hi ${user.name},`,
      "",
      "Verify your email address:",
      `${getAppUrl()}/verify-email?token=${rawToken}`,
      "",
      "This link expires in 24 hours. If you did not create this account, ignore this email."
    ].join("\n")
  });
}

// POST /api/auth/register — validation runs before any database query.
router.post("/register", asyncRoute(async (req, res) => {
  const name = validateName(req.body?.name);
  const email = validateEmail(req.body?.email);
  const password = validatePassword(req.body?.password);

  const existing = await db.users.findByEmail(email);
  if (existing) throw httpError(409, "An account with this email already exists");

  const passwordHash = await hashPassword(password);
  const user = await db.users.createWithCredentials({ name, email, passwordHash });
  const subscription = await db.subscriptions.createFree(user.id);
  await sendVerificationEmail(user);
  setAuthCookie(res, user);
  res.status(201);
  return { user: publicUser(user), subscription };
}));

// POST /api/auth/login — one generic error for unknown email and wrong password.
router.post("/login", asyncRoute(async (req, res) => {
  const email = validateEmail(req.body?.email);
  const password = req.body?.password;
  if (typeof password !== "string" || !password) {
    throw httpError(400, "password is required");
  }

  const user = await db.users.findByEmail(email);
  const ok = user && user.password_hash
    ? await verifyPassword(password, user.password_hash)
    : false;
  if (!ok) throw httpError(401, "Invalid email or password");

  const subscription = await db.subscriptions.findByUserId(user.id);
  setAuthCookie(res, user);
  return { user: publicUser(user), subscription };
}));

// POST /api/auth/logout
router.post("/logout", asyncRoute(async (_req, res) => {
  clearAuthCookie(res);
  return { status: "ok" };
}));

// GET /api/auth/me
router.get("/me", requireAuth, asyncRoute(async (req) => {
  const subscription = await db.subscriptions.findByUserId(req.user.id);
  return { user: req.user, subscription };
}));

// POST /api/auth/verify-email { token }
router.post("/verify-email", asyncRoute(async (req) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  if (!token) throw httpError(400, "token is required");

  const user = await db.users.findByVerifyTokenHash(hashToken(token));
  if (!user || !user.verify_token_expires_at
    || new Date(user.verify_token_expires_at).getTime() < Date.now()) {
    throw httpError(400, "Verification link is invalid or expired");
  }

  const verified = await db.users.markEmailVerified(user.id);
  return { user: publicUser(verified) };
}));

// POST /api/auth/forgot-password { email } — always the same public answer.
router.post("/forgot-password", asyncRoute(async (req) => {
  const email = validateEmail(req.body?.email);
  const user = await db.users.findByEmail(email);
  if (user && user.password_hash) {
    const rawToken = createOpaqueToken();
    await db.users.setResetToken(
      user.id,
      hashToken(rawToken),
      new Date(Date.now() + RESET_TTL_MS)
    );
    await sendEmail({
      to: user.email,
      subject: "Reset your password",
      text: [
        `Hi ${user.name},`,
        "",
        "Reset your password:",
        `${getAppUrl()}/reset-password?token=${rawToken}`,
        "",
        "This link expires in 1 hour. If you did not request this, ignore this email."
      ].join("\n")
    });
  }
  return { message: "If an account exists for this email, a reset link has been sent" };
}));

// POST /api/auth/reset-password { token, password }
router.post("/reset-password", asyncRoute(async (req) => {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  if (!token) throw httpError(400, "token is required");
  const password = validatePassword(req.body?.password);

  const user = await db.users.findByResetTokenHash(hashToken(token));
  if (!user || !user.reset_token_expires_at
    || new Date(user.reset_token_expires_at).getTime() < Date.now()) {
    throw httpError(400, "Reset link is invalid or expired");
  }

  const passwordHash = await hashPassword(password);
  const updated = await db.users.updatePassword(user.id, passwordHash);
  return { user: publicUser(updated) };
}));

module.exports = router;
module.exports.validators = { normalizeEmail, validateEmail, validatePassword, validateName };
