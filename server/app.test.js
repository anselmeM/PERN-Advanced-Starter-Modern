const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const http = require("node:http");

process.env.NODE_ENV = "test";
const app = require("./app");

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

test("reports server health without contacting the database", async () => {
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("returns JSON for unknown API routes", async () => {
  const response = await fetch(`${baseUrl}/api/unknown`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "API route not found" });
});

test("does not expose database setup over HTTP", async () => {
  const response = await fetch(`${baseUrl}/api/users/create`);

  assert.notEqual(response.status, 200);
});

// The SaaS kit protects user routes: unauthenticated requests stop at
// the auth middleware, before validation or any PostgreSQL query.
// (Validation-before-database is covered in server/auth.test.js.)
test("requires authentication before reaching user routes", async () => {
  const response = await fetch(`${baseUrl}/api/users`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: " " })
  });

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    error: "Authentication required"
  });
});
