const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");

const { sendEmail, getAppUrl } = require("./services/mailer");

const originalEnv = { ...process.env };

afterEach(() => {
  for (const key of ["MAIL_HOST", "MAIL_PORT", "MAIL_SECURE", "MAIL_USER", "MAIL_PASS", "MAIL_FROM", "APP_URL", "FRONTEND_URL"]) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

test("getAppUrl strips a trailing slash", () => {
  process.env.APP_URL = "https://example.com/";
  assert.equal(getAppUrl(), "https://example.com");
  process.env.APP_URL = "https://example.com";
  assert.equal(getAppUrl(), "https://example.com");
});

test("sendEmail falls back to the log stub without MAIL_HOST", async () => {
  delete process.env.MAIL_HOST;
  const result = await sendEmail({
    to: "user@example.com",
    subject: "Verify your email",
    text: "link"
  });
  assert.deepEqual(result, { delivered: false, stub: true });
});
