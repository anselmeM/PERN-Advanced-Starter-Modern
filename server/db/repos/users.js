const sql = require('../sql').users;

const cs = {}; // Reusable ColumnSet objects.

/*
This repository mixes hard-coded and dynamic SQL, primarily to show a diverse example of using both.
 */

// Statically initializing ColumnSet objects:

function createColumnsets(pgp) {
  // create all ColumnSet objects only once:
  if (!cs.insert) {
    // Type TableName is useful when schema isn't default "public" ,
    // otherwise you can just pass in a string for the table name.
    const table = new pgp.helpers.TableName({ table: 'users', schema: 'public' });

    cs.insert = new pgp.helpers.ColumnSet(['name'], { table });
    cs.update = cs.insert.extend(['?id']);
  }
  return cs;
}

class UsersRepository {
  constructor(db, pgp) {
    this.db = db;
    this.pgp = pgp;

    // set-up all ColumnSet objects, if needed:
    createColumnsets(pgp);
  }

  // Creates the table;
  async create() {
    await this.db.none(sql.create);
    return this.init();
  }

  // Initializes the table with some user records, and return their id-s;
  async init() {
    const count = await this.db.one('SELECT count(*) FROM users', [], a => +a.count);
    if (count > 0) {
      return null
    }
    return this.db.result(sql.init, [], result => result.rows);
  }

  // // Drops the table;
  // drop() {
  //   return this.db.none(sql.drop);
  // }
  //
  // // Removes all records from the table;
  // empty() {
  //   return this.db.none(sql.empty);
  // }

  // Adds a registered SaaS user (name, email, password hash);
  createWithCredentials(values) {
    return this.db.one(sql.addAuth, {
      name: values.name,
      email: values.email,
      passwordHash: values.passwordHash
    });
  }

  // Tries to find a user from email (login, registration);
  findByEmail(email) {
    return this.db.oneOrNone('SELECT * FROM users WHERE email = $1', email);
  }

  // Tries to find a user holding a verification-token hash;
  findByVerifyTokenHash(tokenHash) {
    return this.db.oneOrNone(
      'SELECT * FROM users WHERE verify_token_hash = $1',
      tokenHash
    );
  }

  // Tries to find a user holding a password-reset-token hash;
  findByResetTokenHash(tokenHash) {
    return this.db.oneOrNone(
      'SELECT * FROM users WHERE reset_token_hash = $1',
      tokenHash
    );
  }

  setVerifyToken(id, tokenHash, expiresAt) {
    return this.db.one(
      `UPDATE users
       SET verify_token_hash = $2, verify_token_expires_at = $3, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [+id, tokenHash, expiresAt]
    );
  }

  setResetToken(id, tokenHash, expiresAt) {
    return this.db.one(
      `UPDATE users
       SET reset_token_hash = $2, reset_token_expires_at = $3, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [+id, tokenHash, expiresAt]
    );
  }

  markEmailVerified(id) {
    return this.db.one(
      `UPDATE users
       SET email_verified_at = now(), verify_token_hash = NULL,
           verify_token_expires_at = NULL, updated_at = now()
       WHERE id = $1 RETURNING *`,
      +id
    );
  }

  updatePassword(id, passwordHash) {
    return this.db.one(
      `UPDATE users
       SET password_hash = $2, reset_token_hash = NULL,
           reset_token_expires_at = NULL, password_changed_at = now(),
           updated_at = now()
       WHERE id = $1 RETURNING *`,
      [+id, passwordHash]
    );
  }

  // Adds a new user, and returns the new object;
  add(values) {
    return this.db.one(sql.add, {
      name: values.name,
      message: values.message,
      tacos: values.tacos,
    });
  }

  // Tries to delete a user by id, and returns the number of records deleted;
  remove(id) {
    return this.db.result('DELETE FROM users WHERE id = $1', +id, r => r.rowCount);
  }

  // Tries to find a user from id;
  findById(id) {
    return this.db.oneOrNone('SELECT * FROM users WHERE id = $1', +id);
  }

  // Tries to find a user from name;
  findByName(name) {
    return this.db.oneOrNone('SELECT * FROM users WHERE name = $1', name);
  }

  // Returns all user records;
  all() {
    return this.db.any('SELECT * FROM users');
  }

  // Returns the total number of users;
  total() {
    return this.db.one('SELECT count(*) FROM users', [], a => +a.count);
  }
}

module.exports = UsersRepository;
