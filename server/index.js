require("dotenv").config();

const http = require("node:http");
const app = require("./app");
const db = require("./db");

const port = Number.parseInt(process.env.PORT || "3000", 10);
const server = http.createServer(app);

server.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received; closing server`);
  server.close(async (error) => {
    if (error) {
      console.error(error);
      process.exitCode = 1;
    }

    try {
      await db.$pool.end();
    } catch (shutdownError) {
      console.error(shutdownError);
      process.exitCode = 1;
    }
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
