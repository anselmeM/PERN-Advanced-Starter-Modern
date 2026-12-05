const path = require("node:path");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");

const users = require("./routes/users");
const products = require("./routes/products");

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(morgan(app.get("env") === "production" ? "combined" : "dev"));
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",") : false
}));
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: "300kb" }));
app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false
}));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.use("/api/users", users);
app.use("/api/products", products);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

const distDirectory = path.join(__dirname, "..", "dist");
app.use(express.static(distDirectory));
app.get("/{*splat}", (req, res, next) => {
  if (!req.accepts("html")) {
    next();
    return;
  }

  res.sendFile(path.join(distDirectory, "index.html"), (error) => {
    if (error) next();
  });
});

app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({
    error: app.get("env") === "production" && status >= 500
      ? "Internal server error"
      : error.message
  });
});

module.exports = app;
