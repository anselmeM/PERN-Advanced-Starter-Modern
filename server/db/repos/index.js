/* eslint object-shorthand: "off" */

// Renaming and exporting all repository classes:

const Users = require('./users');
const Products = require('./products');
const Subscriptions = require('./subscriptions');

module.exports = {
  Users: Users,
  Products: Products,
  Subscriptions: Subscriptions
};
