const express = require("express");
const db = require("../db");

const router = express.Router();

router.get("/", asyncRoute(() => db.users.all()));
router.get("/:id", asyncRoute((req) => {
  const id = parsePositiveInteger(req.params.id);
  return db.users.findById(id);
}));
router.post("/", asyncRoute(async (req, res) => {
  const payload = validateUser(req.body);
  const existing = await db.users.findByName(payload.name);
  const user = existing || await db.users.add(payload);
  res.status(existing ? 200 : 201);
  return user;
}));
router.delete("/:id", asyncRoute((req) => {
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
