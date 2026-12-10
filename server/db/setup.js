require("dotenv").config();

const db = require(".");

async function setup() {
  await db.tx("setup-database", async (transaction) => {
    await transaction.users.create();
    await transaction.products.create();
    await transaction.subscriptions.create();
  });
  console.log("Database schema is ready.");
}

setup()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$pool.end());
