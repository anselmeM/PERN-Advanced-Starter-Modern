const promise = require('bluebird');
const repos = require('./repos');
const initOptions = {
  promiseLib: promise,
  extend(obj) {
    obj.users = new repos.Users(obj, pgp);
    obj.products = new repos.Products(obj, pgp);
  }
};

const config = {
  host: process.env.DB_HOST || 'localhost',
  port: Number.parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'pern_starter',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
};

const pgp = require('pg-promise')(initOptions);
const db = pgp(process.env.DATABASE_URL || config);
const diagnostics = require('./diagnostics');

diagnostics.init(initOptions);
module.exports = db;
