# Testing

## Running the tests

```sh
npm test               # run everything once (what CI runs)
npm run test:watch     # re-run affected tests on save
npx vitest run src/utils           # one folder
npx vitest run -t "bulk"           # tests whose name matches
npm run verify         # lint, typecheck, format check, tests and build
```

Vitest runs in a jsdom environment with globals enabled; `src/test/setup.ts`
loads the jest-dom matchers and unmounts rendered trees after each test.

## What is tested where

Tests live next to the code they cover.

| Kind              | Files                                                               | Approach                                                                         |
| ----------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Pure logic        | `utils/*.test.ts`, `data/mockData.test.ts`, `api/dataStore.test.ts` | Plain function calls; no DOM                                                     |
| Hooks and context | `hooks/*.test.ts`, `context/ToastContext.test.tsx`                  | `renderHook`, fake timers where time matters                                     |
| Components        | `components/*.test.tsx`                                             | Render with Testing Library; interact with `user-event`; query by role and label |
| Pages and app     | `pages/*.test.tsx`, `App.test.tsx`                                  | `renderWithProviders` with the real contexts and the real in-memory store        |

Guidelines:

- Query the way a user finds things: `getByRole`, `getByLabelText`, visible
  text. Avoid test ids and CSS selectors unless there is no accessible handle.
- Use `userEvent.setup()` rather than `fireEvent`, so focus, keyboard and
  pointer behave as in a browser.
- Do not mock the data store. Reset it instead, and simulate failures with the
  hook below.
- Every bug fix comes with a test that fails without the fix.

## Store helpers for tests

```ts
import { __failNextRequestForTests, __resetStoreForTests } from "../api/dataStore";

beforeEach(() => {
  // Small deterministic dataset: 4 orders, 6 tickets. Also resets id
  // counters and clears any pending injected failure.
  __resetStoreForTests(4, 6);
});

it("reports a failure", async () => {
  __failNextRequestForTests("Server unavailable"); // next call rejects
  // ...trigger the action, then assert on the error toast or form alert
});
```

`__failNextRequestForTests(message, times)` fails the next `times` store calls.
An initial load makes two calls (orders and tickets in parallel), so a test that
needs the whole load to fail can pass `times = 2`. In the browser under React
StrictMode, effects run twice in development, so a load there makes four.

The mock data is deterministic for a given seed and reference time
(`generateMockOrders(count, { seed, now })`), so store tests can rely on counts
and ids without depending on test order.

## Rendering helper

`renderWithProviders(ui)` from `src/test/testUtils.tsx` wraps `ui` in
`AppDataProvider` and `ToastProvider` and also renders `ToastContainer`, so a
test can assert on the toasts its actions produce.

## Manual checks for UI changes

Automated tests run in jsdom, which has no layout or real focus rendering.
Before merging a UI change, also check in a browser:

- the whole flow works with the keyboard alone (Tab, Shift+Tab, arrows, Enter,
  Space, Escape) and the focus ring is always visible;
- the layout has no sideways scrolling at a 390px-wide viewport;
- the browser console shows no errors or React warnings.

## Verification status of this revision

The test suite and the browser checks above were written and run as follows
when this revision was prepared (in an offline sandbox where `npm ci` could not
download packages):

- The pure-logic suites (`utils`, `data`, `api`; 65 tests) were executed with
  Node through a small Vitest-compatible shim: all passed.
- `tsc --strict` was run over all of `src/` with stand-in type declarations for
  React and the test libraries: no errors.
- The application was bundled with esbuild and exercised in headless Chromium
  with Playwright (18 scenarios covering every fix: keyboard navigation, focus
  management, selection, error paths, double submission, responsive layout,
  and the production Content-Security-Policy): all passed.
- The Testing Library component and page tests could not be executed there
  (jsdom and Testing Library were not installable). They run in CI on every
  push; check the first CI run on GitHub.
