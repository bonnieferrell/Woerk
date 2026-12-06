# Deployment

OpsDesk has two parts:

- **The web app**, a static bundle built with `npm run build` into `dist/`.
- **The API** in `server/`, a Flask application with a SQLite database.

Without the API (no `VITE_API_URL` at build time), the web app is a self-contained
demo with in-memory data that resets on reload. Deploy it like any static site.

The rest of this guide covers running both parts for real use.

## 1. Build the web app

Set `VITE_API_URL` at build time to where the browser will reach the API:

- `VITE_API_URL=/` when the API is served under `/api` on the same origin as the
  web app (recommended: no CORS, simplest CSP).
- `VITE_API_URL=https://api.example.com` for a separate origin. The build then adds
  that origin to the Content-Security-Policy's `connect-src`, and the API must list
  the web app's origin in `OPSDESK_CORS_ORIGINS`.

```sh
npm ci
VITE_API_URL=/ npm run build
```

Serve `dist/` with any static file server. For a single-page app no rewrite rules are
needed: the view is kept in the query string, so every URL is `/` plus parameters.

## 2. Run the API

```sh
cd server
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
pip install gunicorn            # or another WSGI server of your choice

export OPSDESK_REQUIRE_SECRET_KEY=true
export OPSDESK_SECRET_KEY='<output of: python -c "import secrets; print(secrets.token_urlsafe(48))">'
export OPSDESK_DATABASE_PATH=/var/lib/opsdesk/opsdesk.sqlite3
export OPSDESK_CORS_ORIGINS=          # empty when the web app is on the same origin

flask --app opsdesk_api init-db       # creates or migrates the schema (also done on start-up)
flask --app opsdesk_api create-user --email you@example.com --name "Your Name" --role admin
gunicorn --workers 2 --bind 127.0.0.1:5000 wsgi:app
```

Do not run `flask run` in production; it is a development server.

## 3. Put a reverse proxy in front

Terminate HTTPS at the proxy, serve `dist/` at `/`, and forward `/api/` to the API.
Recommended additions at the proxy:

- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Content-Security-Policy: frame-ancestors 'none'` (or `X-Frame-Options: DENY`) on
  the web app's responses. A `<meta>` tag cannot set `frame-ancestors`, so the
  build's CSP cannot cover this. The API already sends both headers itself.
- Rate limiting for `POST /api/auth/login`. The API's own limiter counts attempts
  in memory per worker process, so with several workers an attacker gets
  `workers × limit` attempts unless the proxy limits too.
- Pass through or generate `X-Request-ID`; the API logs it with each request and
  quotes it in error messages.

## 4. Data, backups and upgrades

- The whole database is one SQLite file in WAL mode. Back it up with
  `sqlite3 opsdesk.sqlite3 ".backup backup.sqlite3"`, which is safe while the
  server is running. Copying the file alone during writes is not.
- Schema changes ship as numbered migrations in `server/opsdesk_api/db.py`. They run
  automatically when the app starts, each in its own transaction. Take a backup
  before upgrading. The app refuses to open a database written by a newer version.
- SQLite suits a team-sized internal tool with a single API host. For several API
  hosts or heavy write traffic, move to a client-server database.

## 5. Operations

- **Logs**: one line per request on stderr (`opsdesk.access`), plus
  `opsdesk.errors` with stack traces for unexpected failures. Control the level
  with `OPSDESK_LOG_LEVEL`.
- **Health check**: `GET /api/health` returns `{"status": "ok"}` without
  authentication.
- **Signing everyone out**: change `OPSDESK_SECRET_KEY` and restart.
- **A lost or leaked password**: the user changes it in the app, which also ends
  every other session. An admin can remove the account from the Team page.

## Checklist

- [ ] `OPSDESK_REQUIRE_SECRET_KEY=true` and a random `OPSDESK_SECRET_KEY` of 32 or more characters
- [ ] HTTPS only, HSTS enabled
- [ ] `frame-ancestors` / `X-Frame-Options` set at the proxy for the web app
- [ ] Sign-in rate-limited at the proxy when running more than one worker
- [ ] Database on persistent storage with scheduled `.backup` copies
- [ ] At least one admin created; demo data (`flask seed`) **not** used
