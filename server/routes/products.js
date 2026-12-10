const express = require("express");
const db = require("../db");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// SaaS rule: products belong to the signed-in owner. Admins see all.
router.use(requireAuth);

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function assertCanAccessUserId(req, userId) {
  if (req.user.role !== "admin" && req.user.id !== userId) {
    throw httpError(403, "Forbidden");
  }
}

// Lists the caller's own products (admins list everything).
router.get("/", asyncRoute(async (req) => {
  if (req.user.role === "admin") return db.products.all();
  return db.products.findByUserId(req.user.id);
}));

router.get("/:userId/:name", asyncRoute((req) => {
  const userId = Number(req.params.userId);
  if (!Number.isInteger(userId) || userId < 1) {
    throw httpError(400, "userId must be a positive integer");
  }
  assertCanAccessUserId(req, userId);
  return db.products.find({ userId, name: req.params.name });
}));

router.post("/", asyncRoute(async (req, res) => {
  const payload = validateProduct(req.body);
  assertCanAccessUserId(req, payload.userId);
  const existing = await db.products.find(payload);
  const product = existing || await db.products.add(payload);
  res.status(existing ? 200 : 201);
  return product;
}));

router.delete("/:id", asyncRoute(async (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    throw httpError(400, "id must be a positive integer");
  }
  const product = await db.products.findById(id);
  if (product) assertCanAccessUserId(req, product.user_id);
  return db.products.remove(id);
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

function validateProduct(body) {
  const userId = Number(body.userId);
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!Number.isInteger(userId) || userId < 1) {
    const error = new Error("userId must be a positive integer");
    error.status = 400;
    throw error;
  }
  if (!name || name.length > 120) {
    const error = new Error("name must be between 1 and 120 characters");
    error.status = 400;
    throw error;
  }

  return { userId, name };
}

module.exports = router;
