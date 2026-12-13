const db = require("../db");
const { signAuthToken, verifyAuthToken } = require("../services/tokens");

const AUTH_COOKIE = "token";

// Strip secrets before a user row can reach any API response.
function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    message: user.message,
    tacos: user.tacos,
    email: user.email || null,
    role: user.role || "user",
    emailVerifiedAt: user.email_verified_at || null,
    createdAt: user.created_at || null,
    updatedAt: user.updated_at || null
  };
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const cookies = {};
  for (const pair of header.split(";")) {
    const index = pair.indexOf("=");
    if (index < 1) continue;
    const key = pair.slice(0, index).trim();
    cookies[key] = decodeURIComponent(pair.slice(index + 1).trim());
  }
  return cookies;
}

function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge
  };
}

function setAuthCookie(res, user) {
  const token = signAuthToken(user);
  res.cookie(AUTH_COOKIE, token, cookieOptions(7 * 24 * 60 * 60 * 1000));
  return token;
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions(0));
}

function unauthorized(res, message = "Authentication required") {
  const error = new Error(message);
  error.status = 401;
  return res.status(401).json({ error: error.message });
}

// True when the session was issued before the user's last password
// change. Legacy tokens without iatMs fall back to iat in seconds.
function isSessionRevoked(payload, userRow) {
  if (!payload || !userRow || !userRow.password_changed_at) return false;
  const changedMs = new Date(userRow.password_changed_at).getTime();
  if (!Number.isFinite(changedMs)) return false;
  const issuedMs = typeof payload.iatMs === "number"
    ? payload.iatMs
    : payload.iat * 1000;
  return Number.isFinite(issuedMs) && issuedMs < changedMs;
}

// Verifies the cookie signature first (no database hit for tampered
// cookies), then loads the fresh user row so role changes apply next request.
async function requireAuth(req, res, next) {
  try {
    const token = parseCookies(req)[AUTH_COOKIE];
    const payload = token ? verifyAuthToken(token) : null;
    if (!payload) return unauthorized(res);

    const user = await db.users.findById(payload.sub);
    if (!user) return unauthorized(res, "Session user no longer exists");
    if (isSessionRevoked(payload, user)) return unauthorized(res);

    req.user = publicUser(user);
    req.userRow = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return unauthorized(res);
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    return next();
  };
}

module.exports = {
  AUTH_COOKIE,
  publicUser,
  parseCookies,
  setAuthCookie,
  clearAuthCookie,
  isSessionRevoked,
  requireAuth,
  requireRole
};
