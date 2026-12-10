const crypto = require("node:crypto");
const { promisify } = require("node:util");

const scrypt = promisify(crypto.scrypt);

// scrypt parameters (OWASP-recommended interactive-login baseline).
const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, KEY_LENGTH, { N, r: R, p: P });
  return [
    "scrypt", N, R, P,
    salt.toString("base64"),
    derived.toString("base64")
  ].join("$");
}

async function verifyPassword(password, stored) {
  if (typeof password !== "string" || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const n = Number.parseInt(parts[1], 10);
  const r = Number.parseInt(parts[2], 10);
  const p = Number.parseInt(parts[3], 10);
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }

  const salt = Buffer.from(parts[4], "base64");
  const expected = Buffer.from(parts[5], "base64");
  if (expected.length === 0) return false;

  const derived = await scrypt(password, salt, expected.length, { N: n, r, p });
  return derived.length === expected.length
    && crypto.timingSafeEqual(derived, expected);
}

module.exports = { hashPassword, verifyPassword };
