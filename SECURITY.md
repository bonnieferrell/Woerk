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

OpsDesk is a front-end application with an in-memory, simulated backend
(`src/api/dataStore.ts`). It stores no real customer data, uses no
credentials and makes no network requests. Reports are most useful when they
concern:

- cross-site scripting or HTML injection through ticket or order fields
- weaknesses in the production Content-Security-Policy (`vite.config.ts`)
- vulnerable dependencies that affect the built application

## Supported versions

Only the latest commit on `main` is supported.
