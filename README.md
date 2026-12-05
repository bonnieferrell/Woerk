# OpsDesk

OpsDesk is an internal support-ticket tracker in which tickets can be linked to
customer orders. A support agent can browse, search, filter and page through
tickets, select several and change their status in one go, open a ticket to see
its linked order, create tickets and orders, and manage order status.

It is a front-end application. There is no server: `src/api/dataStore.ts` is an
in-memory store that behaves like an asynchronous API (it returns promises, adds
latency, validates input and throws typed errors). Data is generated on start-up
and is lost on reload.

[![CI](https://github.com/bonnieferrell/Woerk/actions/workflows/ci.yml/badge.svg)](https://github.com/bonnieferrell/Woerk/actions/workflows/ci.yml)
[![Security](https://github.com/bonnieferrell/Woerk/actions/workflows/security.yml/badge.svg)](https://github.com/bonnieferrell/Woerk/actions/workflows/security.yml)

## Features

- **Dashboard**: ticket counts per status, urgent-and-unresolved count, total
  orders, and the five most recently updated tickets.
- **Tickets**
  - Debounced search over subject, ID and assignee; status and priority filters;
    pagination (8 per page).
  - Multi-select with bulk status changes. Selections survive filtering and
    paging; the select-all box shows a partial ("mixed") state, and the bulk bar
    says how many selected tickets the current filters hide.
  - Detail panel with status changes and the linked order.
  - "New ticket" dialog with validation.
- **Orders**: order list, detail panel with line items and total, status
  changes, and a "New order" dialog. Totals are computed from the line items.
- **Feedback and errors**: confirmations and failures appear as toasts (failures
  are announced as alerts). A failed initial load shows the reason and a
  **Try again** button; a failed create keeps the dialog open with the input.
- **Accessibility**: WAI-ARIA tabs with arrow/Home/End keys, a skip link, a
  focus-trapping dialog that restores focus on close, keyboard-operable table
  rows, a visible focus ring, and status badges that never rely on colour alone.
- **Security**: a strict Content-Security-Policy is added to production builds.

## Technology

| Area    | Choice                                                             |
| ------- | ------------------------------------------------------------------ |
| UI      | React 18, TypeScript (strict)                                      |
| Build   | Vite 5                                                             |
| Tests   | Vitest 2, React Testing Library, user-event, jsdom                 |
| Quality | ESLint 9 (typescript-eslint, react-hooks, react-refresh), Prettier |
| CI      | GitHub Actions, CodeQL, Dependabot                                 |

There is no router, state library or CSS framework. Pages are switched with local
state, and shared data lives in two React contexts.

## Getting started

Requires **Node.js 20 or newer** (22 LTS recommended; see `.nvmrc`) and npm.

```sh
git clone https://github.com/bonnieferrell/Woerk.git
cd Woerk
npm ci          # install exactly the locked dependency versions
npm run dev     # start the dev server, then open the printed URL
```

### Configuration

No configuration is needed. The application reads **no environment
variables** and needs no API keys, because the backend is simulated in the
browser. If a real backend is added later, document its variables here and
in a committed `.env.example`; `.env` files themselves are git-ignored.

## Scripts

| Command                | What it does                                                    |
| ---------------------- | --------------------------------------------------------------- |
| `npm run dev`          | Start the Vite dev server with hot reload                       |
| `npm run build`        | Type-check, then build for production into `dist/`              |
| `npm run preview`      | Serve the production build locally                              |
| `npm test`             | Run the test suite once                                         |
| `npm run test:watch`   | Run tests in watch mode                                         |
| `npm run lint`         | ESLint, including the React hooks rules                         |
| `npm run typecheck`    | `tsc --noEmit`                                                  |
| `npm run format`       | Format everything with Prettier                                 |
| `npm run format:check` | Check formatting without writing                                |
| `npm run verify`       | Everything CI runs: lint, typecheck, format check, tests, build |

Prettier runs through a pinned `npx prettier@3.8.1` rather than a
devDependency, so the first `format` or `format:check` downloads it.

## Testing

```sh
npm test
```

Tests sit next to the code they cover (`*.test.ts` / `*.test.tsx`). Pure logic
(validation, formatting, the data store, mock data) has unit tests. Components
and pages are tested through the DOM with Testing Library, using the real
providers and the real in-memory store. See [docs/TESTING.md](docs/TESTING.md)
for conventions and the test-only hooks for simulating failures.

## Project structure

```
src/
  api/          in-memory data store (simulated backend) and its typed errors
  components/   reusable UI: tables, rows, forms, badges, dialog, nav, toasts
  context/      AppDataContext (tickets, orders, actions), ToastContext
  data/         deterministic mock data generator
  hooks/        useDebouncedValue, useSelection
  pages/        DashboardPage, TicketsPage, OrdersPage
  test/         Vitest setup and the shared render helper
  utils/        validation, labels, date and currency formatting, filtering, totals
  navigation.ts page keys and the ids that link the tab bar to the page panel
  types.ts      domain types and enum value lists
docs/           architecture, data store API and testing guides
.github/        CI and security workflows, Dependabot, issue and PR templates
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the data store
reference in [docs/API.md](docs/API.md).

## Notable design decisions

- **Selection survives filtering.** `useSelection` tracks selected IDs
  independently of the visible rows, so filtering or paging never clears it.
- **One set of validation rules.** `src/utils/validation.ts` is used by both the
  forms (for immediate feedback) and the store (which, like a real API, does not
  trust its callers).
- **The store behaves like a network API.** It copies data in and out, assigns
  IDs from a collision-free sequence, computes order totals itself, and throws
  `ValidationError` or `NotFoundError`.
- **Derived values are computed, not stored.** Dashboard counts, the recent list
  and hidden-selection counts are memoised from existing state.
- **Status is never colour-only.** Badges pair a symbol with a text label, and
  every enum value has one label used everywhere (`src/utils/labels.ts`).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: see
[SECURITY.md](SECURITY.md). Notable changes are recorded in
[CHANGELOG.md](CHANGELOG.md).

## Licence

No licence has been chosen for this repository yet, so default copyright
applies. The owner should add a `LICENSE` file before others reuse the code.
