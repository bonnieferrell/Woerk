# Architecture

OpsDesk is a React single-page application with two interchangeable backends:

- an **in-memory store** in the browser (`src/api/dataStore.ts`), used when no server
  is configured: a self-contained demo with no sign-in;
- the **OpsDesk API** in `server/`, a Flask + SQLite service with accounts, roles and
  persistent data, used when `VITE_API_URL` is set at build time.

Both implement one TypeScript interface, so everything above `src/api` is written
once and behaves the same against either.

## Web app layers

```
main.tsx           reads VITE_API_URL; installs the HTTP client if set
  App.tsx          AuthProvider > ToastProvider > AuthGate
    AuthGate       local mode or signed in -> AppDataProvider > AppShell; otherwise LoginPage
      AppShell     skip link, tab bar (+ Team for admins), page panel, dialogs, toasts
        pages/*    one component per tab; local UI state (filters, sort, selection, dialogs)
          components/*   presentational pieces; receive data and callbacks as props
            utils/*      pure functions: validation, labels, sorting, filtering, stats, CSV, URL state
src/api/
  types.ts         OpsDeskApi: the operations the app needs from a backend
  index.ts         getApi() / setApi(): the active backend
  dataStore.ts     in-memory implementation
  httpApi.ts       HTTP implementation for server/, plus login, users, password
  errors.ts        ValidationError, NotFoundError, AuthenticationError, ApiError
  session.ts       the signed-in session in sessionStorage
  sessionEvents.ts "the server rejected our token" signal for the auth context
```

Data flows one way. Pages read from contexts, render components with props, and call
context actions; actions call `getApi()` and update state with what the backend
returned. Components never call a backend directly. The one exception is the
admin-only Team page, which takes the HTTP client as a prop because user management
exists only on the server.

## The backend contract (`src/api`)

`OpsDeskApi` covers reading tickets and orders, creating and updating them (single,
partial and bulk), deleting tickets, comments and history. Both implementations
promise the same things:

- rejections are typed: `ValidationError` for bad input, `NotFoundError` for missing
  records (the HTTP client maps 400 and 404 to these; 401 becomes
  `AuthenticationError`, anything else `ApiError` with status and code);
- returned objects are copies the caller may keep;
- bulk updates are all-or-nothing;
- order totals are computed by the backend from the line items;
- every status, priority and assignee change and every comment is recorded in the
  ticket's history.

[API.md](API.md) documents the interface; [`server/openapi.yaml`](../server/openapi.yaml)
documents the REST API.

## State

**AuthContext** has four states: `local` (no server), `checking` (a stored session is
being confirmed with `/api/auth/me`), `signed-out` (with an optional notice such as
"Your session has expired") and `signed-in`. A 401 on any request signs the user out
through `sessionEvents`. A stored session survives a reload when the server is
unreachable, so the data load can report the problem instead of forcing a new
sign-in. The session lives in `sessionStorage`, so it ends when the tab is closed.

**AppDataContext** loads tickets and orders in parallel. Each load gets a sequence
number and only the latest may write state, which covers unmounting and retries. It
is keyed by user, so signing in as someone else starts from fresh data. Actions
update state only after the backend succeeds (no optimistic updates).

**ToastContext** keeps the toasts, each removed after 4 seconds or when dismissed.
`ToastContainer` announces successes politely and each error as an alert.

Context values are memoised, so consumers re-render only when what they read changes.

## Pages

| Page            | What it holds                                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `DashboardPage` | Nothing of its own: counts, priority breakdown, longest-waiting and recently updated lists come from `computeTicketStats`         |
| `TicketsPage`   | Filters (search, status, priority, assignee), sort, page, open ticket, selection, dialogs; filters and sort mirrored into the URL |
| `OrdersPage`    | Search, status filter, open order; linked tickets derived from the ticket list                                                    |
| `TeamPage`      | Admins only, server only: users, add form, role changes, removal confirmation                                                     |
| `LoginPage`     | Sign-in form shown by `AuthGate`                                                                                                  |

The open tab and the ticket view live in the query string (`utils/urlState.ts`), so a
reload or a shared link restores them. Only non-default values are written, history
entries are replaced rather than added, and unknown values fall back to defaults.

## Validation and labels

`utils/validation.ts` defines what valid input is (required fields, length limits,
email shape, whole-number quantities, price range, known enums). Forms call it for
immediate feedback; the in-memory store calls it again; the server's pydantic models
in `server/opsdesk_api/validation.py` use the same limits. `utils/labels.ts` maps
every status and priority to the one label used everywhere.

## The server (`server/`)

```
routes/*   one Flask blueprint per resource; parse input, call storage, return JSON
users.py tickets.py orders.py stats.py export.py   storage and queries (plain SQL)
validation.py   pydantic request models;  errors.py   typed errors -> JSON
auth.py   JWT issue/verify, login_required / role_required, sign-in rate limiter
security.py   security headers, CORS;  request_log.py   request IDs, access log
db.py + schema.sql   connections, transactions, id sequences, schema and migrations
```

Design points:

- **Integrity in the database**: foreign keys, CHECK constraints on every enum and on
  quantities and prices, money as integer cents. Multi-row changes (an order with its
  lines, a bulk update with its history) are single transactions.
- **Ids** come from sequences that are never reused, even after a deletion.
- **No user input in SQL text**: values are parameters; sort columns come from a
  whitelist; LIKE wildcards in searches are escaped.
- **History** (`ticket_events`) is append-only and written in the same transaction
  as the change it records.
- **Auth**: tokens are HS256 JWTs with the accepted algorithm pinned. The user is
  reloaded on every request, so role changes and removals take effect at once, and
  tokens issued before a password change are rejected.
- **Migrations**: a new database gets `schema.sql`; an existing one is upgraded step
  by step through `MIGRATIONS` and tracked with `PRAGMA user_version`.
- **Errors**: one JSON shape; unexpected exceptions are logged with the request id
  and returned as a generic 500 quoting that id.

## Accessibility

- The tab bar follows the WAI-ARIA tabs pattern (roving tabindex, arrows, Home/End);
  `<main>` is the tab panel. A skip link is the first tab stop.
- `Modal` moves focus in on open, traps Tab, closes on Escape, restores focus to the
  trigger, and keeps its focus effect independent of parent re-renders.
- Table rows open with Enter or Space without stealing keys from their checkboxes;
  sortable headers are buttons with `aria-sort`; the select-all box shows a mixed
  state.
- Every form field has a label; errors are announced with `role="alert"` and linked
  with `aria-describedby` where a field has one.
- Status is never conveyed by colour alone (badges pair symbols with text; the
  priority bars repeat numbers that are shown as text).

## Security

- React escapes all rendered text; there is no `dangerouslySetInnerHTML`.
- Production builds get a strict Content-Security-Policy from `vite.config.ts`
  (`src/build/csp.ts`), with the API's origin added to `connect-src` when it is
  separate. Set `frame-ancestors` at the host.
- The server's measures are listed above and in [server/README.md](../server/README.md).
- CSV exports, in the browser and on the server, neutralise cells a spreadsheet would
  execute as formulas.

## Making common changes

- **New ticket field**: `src/types.ts`, `utils/validation.ts`, the form and the
  panel; on the server `schema.sql` plus a new migration, `validation.py`,
  `tickets.py`, `openapi.yaml` (the OpenAPI test will remind you).
- **New status**: the union and list in `types.ts`, `utils/labels.ts`, a symbol in
  `StatusBadge.tsx`; on the server the CHECK constraint (via a migration), the
  `Literal` in `validation.py` and the enum in `openapi.yaml`.
- **New endpoint**: a route in `server/opsdesk_api/routes/`, tests, the OpenAPI entry,
  and a method on `HttpApi` (plus `OpsDeskApi` and the in-memory store if the
  feature should also work without the server).
