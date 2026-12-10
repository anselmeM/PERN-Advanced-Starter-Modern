/*
    Inserts a registered SaaS user with credentials.
    Role is always 'user' here; promote admins with SQL, see README.
*/

INSERT INTO ${schema~}.users(name, email, password_hash)
VALUES(${name}, ${email}, ${passwordHash})
RETURNING *
