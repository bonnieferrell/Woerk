# OpsDesk

An internal support-ticket tracker with orders linked to tickets. A support
agent can browse tickets, filter and bulk-update them, open a ticket to see
its linked order, and manage orders directly.

## Stack

- React 18 + TypeScript, built with Vite
- No routing library -- three pages, switched with local state and a
  roving-tabindex tab bar
- No backend -- `src/api/dataStore.ts` is a small in-memory store that
  mimics an async API (Promise-returning functions, artificial latency) so
  the rest of the app is written exactly as it would be against a real one
- Vitest + React Testing Library for tests

## Getting started

Requires Node.js 20.

```sh
npm install
npm run dev        # start the dev server
npm test           # run the test suite once
npm run test:watch # run tests in watch mode
npm run lint        # eslint, including react-hooks rules
npm run typecheck   # tsc --noEmit
npm run build        # production build
```

## Project structure

```
src/
  api/            in-memory data store (simulated backend)
  components/     reusable UI pieces (tables, forms, badges, modal, nav)
  context/        AppDataContext (tickets/orders + actions), ToastContext
  data/           deterministic mock data generator
  hooks/          useDebouncedValue, useSelection
  pages/          DashboardPage, TicketsPage, OrdersPage
  utils/          formatDate, formatCurrency, classNames, filterTickets
  test/           test setup and shared render helper
```

## Notable design decisions

- **Selection survives filtering.** `useSelection` tracks selected ticket
  ids independently of whatever the current filters happen to show, so
  filtering the table (or paging through it) never clears a selection.
  See `src/hooks/useSelection.ts` and the integration test in
  `src/pages/TicketsPage.test.tsx`.
- **Status is never color-only.** Every status badge pairs a symbol and a
  text label (`src/components/StatusBadge.tsx`).
- **The detail-panel modal is a real dialog**, not just a positioned div:
  it traps focus, closes on Escape, and restores focus to whatever
  triggered it. See `src/components/Modal.tsx` and its tests.
- **Derived values are computed during render**, not duplicated into their
  own state -- e.g. the dashboard's per-status counts in
  `DashboardSummary.tsx` are a `useMemo` over `tickets`, not a separate
  `useState` kept in sync by an effect.
