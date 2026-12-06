# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them privately
through GitHub's
[private vulnerability reporting](https://github.com/bonnieferrell/Woerk/security/advisories/new)
for this repository. (The repository owner needs to have it enabled under
Settings, then Code security.)

Include what you found, how to reproduce it, and the impact you expect. You
should get an acknowledgement within a few working days.

## Scope

OpsDesk consists of a React web app and an optional Flask API (`server/`) with
accounts and a SQLite database. Reports are most useful when they concern:

- authentication or authorisation: token handling, role checks, the sign-in
  rate limit, password changes, session expiry
- injection: SQL, cross-site scripting through ticket, comment or order fields,
  CSV formula injection in exports, log forging through request IDs
- the production Content-Security-Policy (`src/build/csp.ts`) and the API's
  security headers and CORS rules (`server/opsdesk_api/security.py`)
- vulnerable dependencies that affect the built app or the API

How the API is meant to be deployed securely is described in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Supported versions

Only the latest commit on `main` is supported.
