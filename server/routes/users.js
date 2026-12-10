const express = require("express");
const db = require("../db");
const { publicUser, requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// SaaS rule: every user route needs a signed-in account.
router.use(requireAuth);

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Listing and managing accounts is an admin job in the starter.
router.get("/", requireRole("admin"), asyncRoute(async () => {
  const users = await db.users.all();
  return users.map(publicUser);
}));

router.get("/:id", asyncRoute(async (req) => {
  const id = parsePositiveInteger(req.params.id);
  if (id !== req.user.id && req.user.role !== "admin") {
    throw httpError(403, "Forbidden");
  }
  return publicUser(await db.users.findById(id));
}));

// Legacy demo create (name/message/tacos). Public registration lives at
// POST /api/auth/register; this route now stays admin-only.
router.post("/", requireRole("admin"), asyncRoute(async (req, res) => {
  const payload = validateUser(req.body);
  const existing = await db.users.findByName(payload.name);
  const user = existing || await db.users.add(payload);
  res.status(existing ? 200 : 201);
  return publicUser(user);
}));

router.delete("/:id", requireRole("admin"), asyncRoute((req) => {
  const id = parsePositiveInteger(req.params.id);
  return db.users.remove(id);
}));

function asyncRoute(handler) {
  return async (req, res, next) => {
    try {
      const result = await handler(req, res);
      if (!res.headersSent) res.json(result);
    } catch (error) {
      next(error);
    }
  };
}

function validateUser(body) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120) {
    const error = new Error("name must be between 1 and 120 characters");
    error.status = 400;
    throw error;
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  return {
    name,
    message: message || null,
    tacos: body.tacos === true
  };
}

function parsePositiveInteger(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || String(parsed) !== value) {
    const error = new Error("id must be a positive integer");
    error.status = 400;
    throw error;
  }
  return parsed;
}

module.exports = router;
