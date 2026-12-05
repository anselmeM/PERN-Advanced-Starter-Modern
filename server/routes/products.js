const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/", asyncRoute(() => db.products.all()));
router.get("/:userId/:name", asyncRoute((req) => db.products.find(req.params)));
router.post("/", asyncRoute(async (req, res) => {
  const payload = validateProduct(req.body);
  const existing = await db.products.find(payload);
  const product = existing || await db.products.add(payload);
  res.status(existing ? 200 : 201);
  return product;
}));
router.delete("/:id", asyncRoute((req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    const error = new Error("id must be a positive integer");
    error.status = 400;
    throw error;
  }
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
