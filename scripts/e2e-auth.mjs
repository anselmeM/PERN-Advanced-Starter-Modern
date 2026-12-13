/*
    Browser end-to-end check for the auth pages and dashboard.

    Spawns the production server (built dist/) on port 3100 with the
    email log stub, then drives Chromium through:

      protected route redirect -> register -> verify-email link ->
      dashboard -> add/delete product -> billing 501 alert ->
      logout -> wrong-password login -> login -> forgot-password

    Run `npm run build` first, then `npm run test:e2e`. The test user
    (e2e-...@example.com) stays in the dev database; delete it with:
      DELETE FROM users WHERE email LIKE 'e2e-%@example.com';
    (products reference users, so delete those rows first if present.)
*/
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 3100;
const base = `http://127.0.0.1:${PORT}`;
const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const email = `e2e-${stamp}@example.com`;
const password = randomBytes(12).toString("base64url");

let pass = 0;
let fail = 0;
function check(name, condition, detail = "") {
  if (condition) {
    pass += 1;
    console.log(`PASS  ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL  ${name}  ${detail}`);
  }
}

const server = spawn(process.execPath, ["server/index.js"], {
  cwd: root,
  env: {
    ...process.env,
    PORT: String(PORT),
    APP_URL: base,
    MAIL_HOST: ""
  },
  stdio: ["ignore", "pipe", "pipe"]
});
let serverLog = "";
server.stdout.on("data", (chunk) => {
  serverLog += chunk.toString();
});
server.stderr.on("data", (chunk) => {
  serverLog += chunk.toString();
});

let browser;
let page;
try {
  const deadline = Date.now() + 30000;
  let healthy = false;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) {
        healthy = true;
        break;
      }
    } catch {
      // Server not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!healthy) throw new Error(`Server did not start. Log:\n${serverLog}`);

  browser = await chromium.launch({ headless: true });
  page = await browser.newPage();

  // 1. Protected route bounces a logged-out visitor to /login.
  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForURL("**/login", { timeout: 15000 });
  check(
    "logged-out /dashboard redirects to /login",
    (await page.getByRole("heading", { name: "Log in" }).count()) === 1
  );

  // 2. Register through the form; lands on the dashboard unverified.
  await page.goto(`${base}/register`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Name").fill("E2E Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  // The dashboard is a lazy chunk; wait for its content, not just the URL.
  await page.getByText(email).first().waitFor({ timeout: 15000 });
  check("register lands on dashboard showing the account email", true);
  await page.getByText(/Email not verified yet/).waitFor({ timeout: 15000 });
  check("dashboard warns the email is not verified yet", true);
  await page.getByText("Plan: free").waitFor({ timeout: 15000 });
  check("dashboard shows the free plan", true);

  // 3. Follow the verification link from the mail stub log.
  const tokenMatches = [...serverLog.matchAll(/verify-email\?token=([A-Za-z0-9_-]+)/g)];
  const token = tokenMatches.length
    ? tokenMatches[tokenMatches.length - 1][1]
    : null;
  check("verification token appears in the mail stub log", Boolean(token));
  await page.goto(`${base}/verify-email?token=${token}`, {
    waitUntil: "domcontentloaded"
  });
  await page.getByText("Email verified.").waitFor({ timeout: 15000 });
  check("verify-email page confirms success", true);

  // 4. Back on the dashboard the warning is gone.
  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.getByText("Your products").waitFor({ timeout: 15000 });
  check(
    "verified dashboard no longer warns",
    (await page.getByText(/Email not verified yet/).count()) === 0
  );

  // 5. Add a product through the dashboard form.
  await page.getByLabel("Product name").fill("BrowserWidget");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByText("BrowserWidget").waitFor({ timeout: 15000 });
  check("product added through the dashboard form appears", true);

  // 6. Upgrade without Stripe keys surfaces the honest 501 message.
  // Center the button first: Playwright's own scroll aligns it under
  // the fixed header, which then intercepts the click.
  const upgrade = page.getByRole("button", { name: "Upgrade to Pro" });
  await upgrade.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await upgrade.click();
  await page
    .getByText(/Billing is not configured/)
    .waitFor({ timeout: 15000 });
  check("upgrade without Stripe keys shows the 501 message", true);

  await page.screenshot({
    path: path.join(root, ".tmp-e2e-dashboard.png"),
    fullPage: true
  });

  // 7. Delete the product again.
  const deleteButton = page.getByRole("button", { name: "Delete" }).first();
  await deleteButton.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await deleteButton.click();
  await page
    .getByText(/No products yet/)
    .waitFor({ timeout: 15000 });
  check("product deleted through the dashboard", true);

  // 8. Log out; the protected route bounces to /login again.
  const logoutButton = page.getByRole("button", { name: "Log out" });
  await logoutButton.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await logoutButton.click();
  await page.waitForURL(`${base}/`, { timeout: 15000 });
  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForURL("**/login", { timeout: 15000 });
  check("after logout /dashboard redirects to /login", true);

  // 9. Wrong password shows the generic error on the login page.
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page
    .getByText("Invalid email or password")
    .waitFor({ timeout: 15000 });
  check("wrong password shows the generic login error", true);

  // 10. Correct password lands back on the dashboard (from-state).
  await page.getByLabel(/Password/).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  check("correct login returns to the dashboard", true);

  // 11. Forgot-password page answers generically.
  await page.goto(`${base}/forgot-password`, {
    waitUntil: "domcontentloaded"
  });
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await page
    .getByText(/If an account exists for this email/)
    .waitFor({ timeout: 15000 });
  check("forgot-password page shows the generic success message", true);
} catch (error) {
  if (page) {
    try {
      await page.screenshot({
        path: path.join(root, ".tmp-e2e-failure.png"),
        fullPage: true
      });
    } catch {
      // Screenshot is best-effort diagnostics only.
    }
  }
  fail += 1;
  console.log(`FAIL  e2e aborted: ${error.message}`);
  console.log(`--- server log tail ---\n${serverLog.slice(-3000)}`);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.kill();
}

console.log(`\nRESULT: pass=${pass} fail=${fail} user=${email}`);
process.exit(fail > 0 ? 1 : 0);
