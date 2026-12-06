# Contributing to OpsDesk

Thanks for helping. This guide covers the workflow and the standards a change
needs to meet.

## Setup

1. Install Node.js 20 or newer (22 LTS recommended: `nvm use` reads `.nvmrc`).
2. `npm ci`
3. `npm run dev`

No environment variables or credentials are needed.

## Workflow

1. Create a branch from `main` named after the change, for example
   `fix/modal-focus` or `feat/ticket-assignee-filter`.
2. Make focused commits (see below).
3. Run `npm run verify` locally. It runs exactly what CI runs.
4. Open a pull request and fill in the template: what changed, why, and how you
   tested it. CI must pass before merging.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <summary in the imperative, under ~70 characters>

<body: what was wrong or missing, and why this change fixes it>
```

Types used in this repository: `feat`, `fix`, `refactor`, `perf`, `test`,
`docs`, `style` (formatting only), `chore` (tooling, dependencies), `ci`,
`security`.

Keep each commit to one logical change, and keep formatting-only changes in
their own `style:` commit so reviews are not cluttered.

## Code standards

- **TypeScript strict.** No `any` unless unavoidable and commented.
- **Formatting** is Prettier's (`npm run format`); `.editorconfig` covers
  editors.
- **Lint clean.** In particular, follow the React hooks rules; component files
  export only components (move helpers and constants to separate modules).
- **Validation** belongs in `src/utils/validation.ts` so forms and the data
  store share it.
- **Labels** for statuses and priorities come from `src/utils/labels.ts`; never
  format enum values inline.
- **Errors** from the store must be handled: show a toast for actions, or an
  in-form message for submissions. No unhandled promise rejections.

## Tests

- Every bug fix includes a test that fails without the fix.
- New behaviour needs tests at the lowest level that can show it works
  (a pure function test is better than a page test when it is enough).
- Query by role and label, interact with `user-event`, and use the real store
  with `__resetStoreForTests` / `__failNextRequestForTests` rather than mocks.

Details: [docs/TESTING.md](docs/TESTING.md).

## Accessibility

UI changes must remain usable with the keyboard alone and with a screen reader:

- every control has a visible label or an accessible name;
- focus is always visible and never lost or moved unexpectedly;
- information is never conveyed by colour alone;
- dynamic messages use the existing toast regions (polite for confirmations,
  alerts for failures).

## Documentation

Update the README, the files in `docs/` and `CHANGELOG.md` (under
"Unreleased") when behaviour, setup or the data store API changes.

## Security

Never commit secrets or personal data. Report vulnerabilities privately as
described in [SECURITY.md](SECURITY.md).
