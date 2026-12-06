## What and why

<!-- What problem does this change solve, and how? Link the issue if there is one. -->

## How it was tested

<!-- Commands you ran and what you checked by hand (keyboard and screen reader too, for UI changes). -->

- [ ] `npm test`
- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm run format:check`
- [ ] `npm run build`
- [ ] API changes: `python -m pytest`, `ruff check .`, `ruff format --check .`, `mypy` (in `server/`)

## Checklist

- [ ] Tests cover the new behaviour or the fixed bug
- [ ] Documentation (README, docs/, CHANGELOG) updated where behaviour changed
- [ ] New or changed API routes are in `server/openapi.yaml`; schema changes have a migration
- [ ] No secrets, credentials or personal data added
