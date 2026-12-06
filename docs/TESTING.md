# Testing

## Running the tests

Web app (repository root):

```sh
npm test                       # everything once (what CI runs)
npm run test:watch             # re-run affected tests on save
npx vitest run src/utils       # one folder
npx vitest run -t "bulk"       # tests whose name matches
npm run verify                 # lint, typecheck, format check, tests and build
```

API (`server/`):

```sh
python -m pytest               # warnings are errors: unclosed connections fail the run
python -m pytest -k tickets    # tests whose name matches
ruff check . && ruff format --check . && mypy
```

## What is tested where

### Web app (42 files, 257 cases)

Tests live next to the code they cover. Vitest runs them in jsdom with globals
enabled; `src/test/setup.ts` loads the jest-dom matchers and cleans up after each
test.

| Kind              | Examples                                                                                         | Approach                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Pure logic        | `utils/*`, `data/mockData`, `api/dataStore`, `api/httpApi`, `api/session`, `build/csp`, `config` | Plain function calls. The HTTP client is tested with a fake `fetch`, the session with a fake `Storage`.                  |
| Hooks and context | `hooks/*`, `context/ToastContext`                                                                | `renderHook`, fake timers where time matters                                                                             |
| Components        | `components/*` (tables, rows, forms, panels, dialog, nav, toasts)                                | Testing Library queries by role and label; `user-event`                                                                  |
| Pages and app     | `pages/*`, `App.test`, `App.auth.test`                                                           | `renderWithProviders` with the real contexts and in-memory store; sign-in flows use a stand-in server built on the store |

### API (16 files, 151 tests)

Each test gets a fresh SQLite file (`tests/conftest.py`). Fixtures provide an HTTP
`client` and `agent_headers` / `admin_headers` for signed-in requests. Tests cover
configuration, schema and migrations, validation models, error responses,
authentication (forged, unsigned, expired and revoked tokens, rate limiting),
password changes, user management safeguards, tickets, comments and history,
orders, statistics, CSV export, security headers and CORS, request IDs and
logging, the seed command, and the OpenAPI spec's agreement with the routes.

## Guidelines

- Query the way a user finds things: `getByRole`, `getByLabelText`, visible text.
- Use `userEvent.setup()` rather than `fireEvent`.
- Do not mock the data store. Reset it, and simulate failures with the hook below.
- Every bug fix comes with a test that fails without the fix.
- API tests go through HTTP rather than calling storage functions, unless the unit
  is pure (money, pagination, the rate limiter).

## Store helpers for web-app tests

```ts
import { __failNextRequestForTests, __resetStoreForTests } from "../api/dataStore";

beforeEach(() => {
  // Small deterministic dataset: 4 orders, 6 tickets. Also resets id counters,
  // comments and history, and clears any pending injected failure.
  __resetStoreForTests(4, 6);
});

it("reports a failure", async () => {
  __failNextRequestForTests("Server unavailable"); // next call rejects
  // ...trigger the action, then assert on the error toast or form alert
});
```

`__failNextRequestForTests(message, times)` fails the next `times` store calls. An
initial load makes two calls in parallel; so does opening a ticket's activity
(comments and history).

`renderWithProviders(ui, { serverApi })` wraps `ui` in the auth, toast and data
providers, in the same order as `App.tsx`, and renders the toast outlet. Without
`serverApi` the app is in local mode (no sign-in).

## Manual checks for UI changes

jsdom has no layout and no real focus rendering. Before merging a UI change, also
check in a browser: the flow works with the keyboard alone and focus is always
visible; there is no sideways scrolling at 390px wide; the console shows no errors
or React warnings; and, for anything server-related, the flow works signed in
against the API.

## Verification record for this revision

This revision was prepared in an offline sandbox where `npm ci` could not download
packages (Python packages were available). What was and was not executed there:

| Check                                                                                                                                                                                                                                                  | Result                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| API: `pytest` (151 tests), `ruff check`, `ruff format --check`, `mypy --strict`                                                                                                                                                                        | All passed, on a clean clone, with Python 3.13                                              |
| Web app: the 139 test cases that need no DOM (utilities, both backends, session, CSP, config)                                                                                                                                                          | All passed, run under Node through a small Vitest-compatible shim                           |
| Web app: `tsc --strict` over all of `src/`                                                                                                                                                                                                             | No errors, using stand-in declarations for React and the test libraries                     |
| Web app: Prettier                                                                                                                                                                                                                                      | Clean                                                                                       |
| Browser: 24 scenarios in headless Chromium (Playwright) against an esbuild bundle in demo mode, covering every fix and feature                                                                                                                         | All passed, with and without the production CSP                                             |
| Full stack: 10 scenarios with the real Flask API and the web app in server mode (sign-in, edits recorded in the server's history, persistence across reloads, bulk updates, orders, ticket deletion, team management, password change, revoked tokens) | All passed                                                                                  |
| Web app: the 118 Testing Library cases, ESLint, `vite build`                                                                                                                                                                                           | **Not executed there** (their packages could not be installed). CI runs them on every push. |

The first CI run on GitHub is therefore the first time the Testing Library suite,
ESLint and the Vite build run against this code; check it before merging.
