# OpsDesk API

A Flask + SQLite REST API for OpsDesk. The web app in the repository root uses it
when `VITE_API_URL` is set; without it, the web app runs on an in-memory demo store
and this server is not needed.

## What it provides

- **Accounts**: sign-in with bearer tokens (JWT, HS256), agent and admin roles,
  password changes that sign out other sessions, and admin user management that
  never lets the last admin be removed or demoted.
- **Tickets**: filtering, search, sorting and pagination; partial updates;
  all-or-nothing bulk status changes; comments; an append-only history of every
  change; CSV export protected against spreadsheet formula injection; deletion
  for admins.
- **Orders**: listing, search, creation with server-computed totals (money is
  stored as integer cents) and status changes.
- **Dashboard statistics** aggregated in SQL.
- **Hardening**: request validation that matches the web app's rules, consistent
  JSON errors that never leak internals, rate-limited sign-in, security headers,
  an exact-match CORS allow-list, request IDs and an access log.

The full contract is in [openapi.yaml](openapi.yaml) (OpenAPI 3.1). A test fails if
the spec and the code ever disagree about which endpoints exist.

## Requirements

Python 3.11 or newer.

## Set-up

```sh
cd server
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt  # or requirements.txt for runtime only
```

## Running it

```sh
flask --app opsdesk_api seed            # demo data; prints the demo accounts and password
flask --app opsdesk_api run --debug     # http://localhost:5000
```

The database file and its tables are created automatically on start-up. To use it
from the web app, run `npm run dev` in the repository root with `VITE_API_URL=/` in
`.env.local` (see `.env.example`): the dev server proxies `/api` to port 5000.

### Commands

| Command                                                                  | Purpose                                                        |
| ------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `flask --app opsdesk_api run`                                            | Development server                                             |
| `flask --app opsdesk_api seed [--orders N] [--tickets N] [--password P]` | Fill an **empty** database with demo users, orders and tickets |
| `flask --app opsdesk_api create-user --email E --name N [--role admin]`  | Add an account (prompts for the password)                      |
| `flask --app opsdesk_api init-db`                                        | Create or migrate the schema explicitly                        |

## Configuration

All settings are environment variables. Defaults suit local development.

| Variable                            | Default                           | Meaning                                                                                            |
| ----------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------- |
| `OPSDESK_DATABASE_PATH`             | `server/instance/opsdesk.sqlite3` | SQLite file (git-ignored folder)                                                                   |
| `OPSDESK_SECRET_KEY`                | random per process                | Signs tokens. At least 32 characters. Without it, every restart signs everyone out.                |
| `OPSDESK_REQUIRE_SECRET_KEY`        | `false`                           | Set to `true` in production so the server refuses to start without `OPSDESK_SECRET_KEY`.           |
| `OPSDESK_TOKEN_TTL_MINUTES`         | `480`                             | How long a sign-in lasts.                                                                          |
| `OPSDESK_CORS_ORIGINS`              | `http://localhost:5173`           | Comma-separated origins allowed to call the API from a browser (exact match). Empty disables CORS. |
| `OPSDESK_LOGIN_ATTEMPTS_PER_MINUTE` | `10`                              | Sign-in attempts allowed per client address and email.                                             |
| `OPSDESK_LOG_LEVEL`                 | `INFO`                            | `DEBUG`, `INFO`, `WARNING`, `ERROR` or `CRITICAL`.                                                 |

Generate a secret with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
Changing the secret signs everyone out.

## Layout

```
opsdesk_api/
  __init__.py     application factory: config, blueprints, schema on start-up
  config.py       Settings from environment variables
  db.py           connections, transactions, id sequences, schema and migrations
  schema.sql      tables, constraints and indexes (latest version)
  validation.py   pydantic request models (limits match the web app)
  errors.py       typed API errors and JSON error handlers
  auth.py         tokens, login_required / role_required, login rate limiter
  security.py     security headers and CORS
  request_log.py  request IDs, access log, logging set-up
  users.py tickets.py orders.py stats.py export.py   storage and queries
  routes/         one blueprint per resource
  seed.py cli.py  command-line tools
wsgi.py           entry point for production WSGI servers
openapi.yaml      API reference
tests/            pytest suite
```

## Quality checks

```sh
python -m pytest        # warnings are errors (unclosed connections fail the run)
ruff check .            # lint, including bandit security rules
ruff format --check .
mypy                    # strict
```

CI runs all four on Python 3.11, 3.12 and 3.13, plus `pip-audit` on the runtime
requirements.

## Production notes

See [docs/DEPLOYMENT.md](../docs/DEPLOYMENT.md). In short: set
`OPSDESK_REQUIRE_SECRET_KEY=true` and a strong `OPSDESK_SECRET_KEY`, serve `wsgi:app`
with a production WSGI server behind HTTPS, and back up the SQLite file. The sign-in
rate limiter keeps its counts in memory per process, so with several worker
processes, also rate-limit `/api/auth/login` at the reverse proxy.
