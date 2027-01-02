# PERN Advanced Starter — Modern

A maintained starter for building full-stack applications with **PostgreSQL, Express, React, and Node.js**.

This project preserves the useful demonstration pieces from the original starter while updating the runtime, build tooling, UI library, server security defaults, database setup, and maintenance workflow.

## Stack

- Node.js 22.12+
- PostgreSQL 18 (local Docker Compose setup)
- Express 5
- React 19 with Material UI 9
- Redux 5
- Vite 8, Sass 2 (Dart Sass module system), and React Fast Refresh
- pg-promise
- ESLint 9, Node's test runner, and GitHub Actions

## Quick start

```powershell
git clone https://github.com/anselmeM/PERN-Advanced-Starter-Modern.git
cd PERN-Advanced-Starter-Modern
npm ci
Copy-Item .env.example .env
docker compose up -d postgres
npm run db:setup
npm run dev
```

Open `http://localhost:3001`. Vite proxies `/api` requests to the Express server on `http://localhost:3000`.

If Docker is unavailable, create a PostgreSQL database named `pern_starter`, copy `.env.example` to `.env`, and update its database settings.

## Commands

```powershell
npm run dev        # React dev server and Express in watch mode
npm run build      # Production client build into dist/
npm start          # Serve the API and built client
npm run db:setup   # Create tables and load initial demo users
npm run lint       # Lint the source
npm test           # Run server smoke and validation tests
npm run test:db    # Database-backed integration tests (needs TEST_DATABASE_URL, see below)
npm run check      # Lint, test, and build
```

For `test:db`, set `TEST_DATABASE_URL` to a PostgreSQL URL whose database name contains `test` (for example `postgres://postgres@localhost:5432/pern_starter_test`, adding your local password after the user if needed). The tests create that database if it is missing and clean up their own rows. Without the variable they skip. CI sets it automatically.

## SaaS kit

The starter now ships a minimal single-tenant SaaS layer so you can build a product on it instead of wiring accounts first.

What you get out of the box:

- **Accounts**: register, log in, log out, email verification, and password reset. Passwords are hashed with scrypt (Node built-in, no new dependency). Sessions are HMAC-signed, httpOnly cookies (`SameSite=Lax`, `Secure` in production). No token reaches JavaScript. Password reset revokes every session issued before the change.
- **Roles**: every user is `user` or `admin`. List/manage user accounts is admin-only. Promote yourself in SQL: `UPDATE users SET role = 'admin' WHERE email = 'you@example.com';`
- **Ownership**: products belong to their owner. Signed-in users only see and change their own products; admins see all.
- **Dashboard**: `/dashboard` (protected route) shows account, plan, and an owned-products CRUD demo.
- **Billing-ready**: one `subscriptions` row per user, created `free` at registration. `POST /api/billing/checkout` creates a Stripe Checkout Session over the Stripe REST API. `POST /api/billing/webhook` verifies the Stripe signature and upgrades or cancels the plan. Without Stripe keys both return `501` instead of pretending to work.
- **Email**: verification and reset emails print to the server log in development, so flows work with Docker Postgres only. Set `MAIL_HOST` (plus `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASS`, and `MAIL_FROM`) to send real mail over SMTP via nodemailer from `server/services/mailer.js`; routes do not change either way.

Suggested first steps for your app: rebuild the dashboard around your domain, add your tables next to `users` and `products` in `server/db/`, and replace the marketing pages.

## API

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service health |
| `POST` | `/api/auth/register` | Public | Create account, start session, send verification email |
| `POST` | `/api/auth/login` | Public | Log in, start session |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Signed in | Current user and subscription |
| `POST` | `/api/auth/verify-email` | Public | Confirm email with emailed token |
| `POST` | `/api/auth/forgot-password` | Public | Email a reset link (same reply either way) |
| `POST` | `/api/auth/reset-password` | Public | Set a new password with emailed token |
| `GET` | `/api/billing/subscription` | Signed in | Own plan and status |
| `POST` | `/api/billing/checkout` | Signed in | Stripe Checkout URL, or 501 if unconfigured |
| `POST` | `/api/billing/webhook` | Stripe | Signature-checked plan updates |
| `GET` | `/api/users` | Admin | List users (secrets stripped) |
| `GET` | `/api/users/:id` | Self or admin | Read one user |
| `POST` | `/api/users` | Admin | Legacy demo create (name/message/tacos) |
| `DELETE` | `/api/users/:id` | Admin | Delete a user |
| `GET` | `/api/products` | Signed in | Own products (admin: all) |
| `GET` | `/api/products/:userId/:name` | Owner or admin | Find one product |
| `POST` | `/api/products` | Owner or admin | Create or return a product |
| `DELETE` | `/api/products/:id` | Owner or admin | Delete a product |

Frontend routes: `/` marketing home, `/register`, `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, and protected `/dashboard`.

Breaking change from the plain starter: demo routes are no longer public. Register an account first; seed demo users from `db:setup` have no email or password and cannot log in.

Schema creation is deliberately a local CLI operation (`npm run db:setup`) rather than a public HTTP endpoint. Re-running it is safe on existing databases: new auth and subscription columns are added with idempotent statements.

### Turn on Stripe billing

1. In Stripe, create a product with a recurring Price. Copy its price id and your secret key.
2. Set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, and `APP_URL` (your public app URL) in `.env`.
3. Add a webhook endpoint pointing at `https://YOUR-DOMAIN/api/billing/webhook` with events `checkout.session.completed` and `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Restart the server, then use Upgrade to Pro on the dashboard.

Plans are stored as `free` or `pro`. Rename them in one place each: registration default in `server/db/repos/subscriptions.js`, and webhook mapping in `server/routes/billing.js`.

## Configuration

Hosted deployments can provide `DATABASE_URL`. Local development can use the `DB_*` values from [.env.example](./.env.example). Use `CORS_ORIGIN` as a comma-separated allowlist; when it is omitted, cross-origin browser requests are not granted access.

Set a long random `AUTH_SECRET` for hosted deployments. In production the server refuses to sign session cookies when it is missing. `APP_URL` is the public frontend URL used in email links and Stripe redirect URLs; it defaults to `http://localhost:3001`.

Set `DB_SSL=true` for providers that require TLS. The included setting uses `rejectUnauthorized: false` for compatibility with managed PostgreSQL providers; replace that policy when your provider supplies a CA bundle.

## Production

```powershell
npm ci
npm run build
$env:NODE_ENV = "production"
npm start
```

The Express process serves `dist/` with Helmet headers, request size limits, API rate limiting, and SPA fallback routing. API errors are logged server-side while production responses avoid exposing internal details.

## Maintenance

Dependabot opens weekly npm and GitHub Actions updates. CI runs lint, tests, the production build, and a dependency audit on Node.js 22 and 24, with a Postgres service for the database-backed integration tests.

The client builds with Vite (`vite.config.mjs`): index.html lives at the repo root, JSX files use the `.jsx` extension, and a small `resolveFromSrc` plugin keeps the original starter's bare `components/...` / `assets/...` imports working by resolving them from `src/` before `node_modules`. The Material Kit SCSS uses the Dart Sass module system (`@use "sass:color"`, `color.adjust`/`color.change`/`color.mix`) and compiles to identical CSS on Sass 1.109 and Sass 2.3. `sass` stays pinned to `^1.x` because Vite 8.4 declares an optional peer of `^1.70.0`; Vite 8.5 widens that peer to `^2.0.0`, so bump `sass` and `vite` together when 8.5 is stable (the Dependabot ignore on sass majors covers the gap).

Dependabot major bumps for `eslint` are ignored (eslint-plugin-import, eslint-plugin-react and eslint-plugin-jsx-a11y still cap peers at eslint 9) until those plugins support 10. The `js-yaml` override in `package.json` patches an audit finding in `@eslint/eslintrc`; remove it once eslint depends on js-yaml 4.3.3 or newer.

## License and attribution

MIT. This maintained version builds on the original work by Tyler Goodman in `tg970/PERN-Advanced-Starter`; the original copyright and license remain intact.
