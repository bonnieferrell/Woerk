# Architecture

OpsDesk is a single-page React application with no server. This document
describes how the pieces fit together and where to make common changes.

## Layers

```
main.tsx
  App.tsx            providers + app shell (skip link, tab bar, page panel, toasts)
    AppDataProvider  tickets, orders, loading/error state, actions
    ToastProvider    transient notifications
      pages/*        one component per tab; local UI state (filters, selection, dialogs)
        components/* presentational pieces; receive data and callbacks as props
          utils/*    pure functions (validation, labels, formatting, filtering, totals)
api/dataStore.ts     simulated backend: async functions over module-level state
data/mockData.ts     deterministic seed data for the store
```

Data flows one way: pages read from `useAppData()`, render components with
props, and call context actions. Actions call the store, then update context
state with what the store returned. Components never call the store directly.

## The simulated backend (`src/api`)

`dataStore.ts` holds tickets and orders in module-level arrays and exposes
`async` functions that mirror REST endpoints. It deliberately behaves like a
network API so the rest of the app is written as it would be against a real one:

- every call resolves after a short delay (10 ms);
- inputs are validated with the shared rules and rejected with
  `ValidationError`; missing records raise `NotFoundError` (`errors.ts`);
- objects are copied on the way in and out, so callers cannot mutate store
  state by holding a reference;
- IDs come from per-entity counters that start above the highest existing ID;
- order totals are computed from line items, never taken from the caller;
- bulk updates are all-or-nothing.

The full contract is in [API.md](API.md). Replacing the store with a real HTTP
client means re-implementing those functions with `fetch`; the context and pages
need no changes as long as the signatures and error behaviour stay the same.

## State (`src/context`)

**AppDataContext** loads tickets and orders in parallel on mount. Each load gets
a sequence number and only the latest may write state, which covers both
unmounting and the user pressing **Try again** while a load is in flight. It
exposes `reload()`, the create/update actions and `getOrderById`. Actions update
state only after the store succeeds (no optimistic updates), so a failed request
leaves the UI unchanged.

**ToastContext** keeps a list of toasts, each removed after 4 seconds or when
dismissed; timers are cleared on dismiss and unmount. `ToastContainer` renders
successes in a polite `role="status"` region and each error as its own
`role="alert"`.

Both context values are memoised so consumers re-render only when the data they
read changes.

## Pages and UI state

| Page            | Local state                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------- |
| `DashboardPage` | none (derived counts and the recent list are memoised)                                        |
| `TicketsPage`   | filters, debounced search, page number, active ticket, selection, dialog, bulk-in-flight flag |
| `OrdersPage`    | active order, dialog                                                                          |

Selection (`useSelection`) is a `Set` of IDs kept apart from the filtered view,
so filtering and paging never clear it. The page computes how many selected IDs
the filters hide and shows that in the bulk bar.

Error handling: page actions wrap store calls in `try/catch` and report
failures with an error toast. Forms await their `onSubmit`, disable the submit
button while it is pending (preventing duplicate records) and show a rejection
inside the form.

## Validation and labels

`utils/validation.ts` is the single source of truth for what a valid ticket or
order is (required fields, length limits, email format, whole-number quantities,
price range, known statuses and priorities). Forms call it for immediate
feedback; the store calls it again because a backend cannot trust its client.

`utils/labels.ts` maps every status and priority to the one label used in
selects, badges, dashboard cards and toasts.

## Accessibility

- `Nav` implements the WAI-ARIA tabs pattern: roving tabindex, arrow keys that
  move selection and focus, Home/End, and `aria-controls` pointing at `<main>`,
  which is the `role="tabpanel"`. IDs live in `navigation.ts`.
- A skip link is the first tab stop; `<main>` accepts programmatic focus.
- `Modal` is a true dialog: focus moves inside on open, Tab is trapped, Escape
  closes it, and focus returns to the trigger. Its focus effect depends only on
  `isOpen`, so parent re-renders (such as a toast expiring) do not move focus.
- Table rows are focusable and open with Enter or Space, but key presses that
  start inside a row's checkbox are left to the checkbox (`utils/rowActivation.ts`).
- Status badges pair a symbol with text. `:focus-visible` draws a 3px outline.

## Security

- React escapes all rendered text; the app never uses `dangerouslySetInnerHTML`.
- Production builds get a strict Content-Security-Policy `<meta>` tag from a
  small Vite plugin in `vite.config.ts` (everything limited to `'self'`). It is
  not applied to the dev server, whose hot-reload code needs inline scripts.
  `frame-ancestors` cannot be set from a meta tag, so set it (or
  `X-Frame-Options`) as a response header wherever `dist/` is hosted.
- There are no secrets, tokens or environment variables. `.env*` files and key
  files are git-ignored in case that changes.

## Making common changes

- **New ticket or order field**: add it to `types.ts`, to the validation in
  `utils/validation.ts` if it has rules, to the mock generator, to the form,
  and to the table row or detail panel.
- **New status**: add it to the union and the `*_STATUSES` list in `types.ts`,
  to `utils/labels.ts`, and give it a symbol in `StatusBadge.tsx`. TypeScript
  reports every `Record<Status, ...>` that is missing it.
- **Real backend**: re-implement `api/dataStore.ts` (keep the function
  signatures and throw `ValidationError` / `NotFoundError`), and add any base
  URL to configuration and to the CSP's `connect-src`.
