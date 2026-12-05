# PERN Advanced Starter — Modern

A maintained starter for building full-stack applications with **PostgreSQL, Express, React, and Node.js**.

This project preserves the useful demonstration pieces from the original starter while updating the runtime, build tooling, UI library, server security defaults, database setup, and maintenance workflow.

## Stack

- Node.js 22+
- PostgreSQL 18 (local Docker Compose setup)
- Express 5
- React 18 with Material UI 5
- Redux 4
- Webpack 5 and Babel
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

Open `http://localhost:3001`. Webpack proxies `/api` requests to the Express server on `http://localhost:3000`.

If Docker is unavailable, create a PostgreSQL database named `pern_starter`, copy `.env.example` to `.env`, and update its database settings.

## Commands

```powershell
npm run dev        # React dev server and Express in watch mode
npm run build      # Production client build into dist/
npm start          # Serve the API and built client
npm run db:setup   # Create tables and load initial demo users
npm run lint       # Lint the source
npm test           # Run server smoke and validation tests
npm run check      # Lint, test, and build
```

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service health |
| `GET` | `/api/users` | List users |
| `GET` | `/api/users/:id` | Read one user |
| `POST` | `/api/users` | Create or return an existing user |
| `DELETE` | `/api/users/:id` | Delete a user |
| `GET` | `/api/products` | List products |
| `POST` | `/api/products` | Create or return a product |
| `DELETE` | `/api/products/:id` | Delete a product |

Schema creation is deliberately a local CLI operation (`npm run db:setup`) rather than a public HTTP endpoint.

## Configuration

Hosted deployments can provide `DATABASE_URL`. Local development can use the `DB_*` values from [.env.example](./.env.example). Use `CORS_ORIGIN` as a comma-separated allowlist; when it is omitted, cross-origin browser requests are not granted access.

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

Dependabot opens weekly npm and GitHub Actions updates. CI runs lint, tests, the production build, and a dependency audit on Node.js 22 and 24.

## License and attribution

MIT. This maintained version builds on the original work by Tyler Goodman in `tg970/PERN-Advanced-Starter`; the original copyright and license remain intact.
