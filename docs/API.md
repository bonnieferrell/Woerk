# Backend interface

The web app talks to its backend only through `OpsDeskApi` (`src/api/types.ts`).
Two implementations exist:

| Implementation  | File                   | Used when                                            |
| --------------- | ---------------------- | ---------------------------------------------------- |
| In-memory store | `src/api/dataStore.ts` | `VITE_API_URL` is not set (demo, tests)              |
| HTTP client     | `src/api/httpApi.ts`   | `VITE_API_URL` is set; talks to the API in `server/` |

The REST API itself is specified in [`server/openapi.yaml`](../server/openapi.yaml).
This page describes the TypeScript interface the app codes against.

## Shared guarantees

- Every function returns a promise. The in-memory store adds about 10 ms of latency
  so loading states behave as they would over a network.
- Returned objects are copies. Mutating them, or the input you passed, never changes
  the backend.
- Text is trimmed before it is stored. A rejected call changes nothing.
- Errors are typed (`src/api/errors.ts`):

| Error                 | Meaning                                        | HTTP status it comes from              |
| --------------------- | ---------------------------------------------- | -------------------------------------- |
| `ValidationError`     | The input broke a rule; the message says which | 400                                    |
| `NotFoundError`       | A referenced record does not exist             | 404                                    |
| `AuthenticationError` | Not signed in, or the session ended            | 401                                    |
| `ApiError`            | Anything else; has `status` and `code`         | 403, 409, 429, 5xx, network (status 0) |

## Operations

| Function                               | Returns           | Notes                                                                                        |
| -------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| `fetchTickets()`                       | `Ticket[]`        | All tickets (the HTTP client follows every page).                                            |
| `fetchOrders()`                        | `Order[]`         | All orders.                                                                                  |
| `createTicket(input: NewTicketInput)`  | `Ticket`          | Assigns the next `TCK-<n>` id; records a `created` event.                                    |
| `updateTicket(id, patch: TicketPatch)` | `Ticket`          | Any of status, priority, assignee (`null` or blank unassigns). Unchanged values are a no-op. |
| `updateTicketStatus(id, status)`       | `Ticket`          | Shorthand for `updateTicket(id, { status })`.                                                |
| `bulkUpdateTicketStatus(ids, status)`  | `Ticket[]`        | All-or-nothing: an unknown id rejects with `NotFoundError`.                                  |
| `deleteTicket(id)`                     | `void`            | Removes comments and history too. The server allows admins only. Ids are never reused.       |
| `createOrder(input: NewOrderInput)`    | `Order`           | The total is computed from the items, in whole cents.                                        |
| `updateOrderStatus(id, status)`        | `Order`           |                                                                                              |
| `fetchComments(ticketId)`              | `TicketComment[]` | Oldest first.                                                                                |
| `addComment(ticketId, body)`           | `TicketComment`   | Moves the ticket's `updatedAt`; records a `commented` event.                                 |
| `fetchEvents(ticketId)`                | `TicketEvent[]`   | The ticket's history, oldest first.                                                          |

### Validation rules

Enforced by `src/utils/validation.ts` (forms and in-memory store) and by the server's
pydantic models with the same limits:

| Field                                | Rule                                                            |
| ------------------------------------ | --------------------------------------------------------------- |
| ticket `subject`                     | required, at most 200 characters                                |
| ticket `description`, comment `body` | required, at most 5000 characters                               |
| ticket `assignee`                    | at most 120 characters; blank means unassigned                  |
| ticket `linkedOrderId`               | `null` or an existing order                                     |
| `status`, `priority`                 | one of the values in `src/types.ts`                             |
| order `customerName`, item `name`    | required, at most 120 characters                                |
| order `customerEmail`                | one `@`, no spaces, a dot in the domain; at most 254 characters |
| order `items`                        | at least one (the server allows up to 50)                       |
| item `quantity`                      | whole number from 1 to 999                                      |
| item `price`                         | finite number from 0 to 1,000,000                               |

## Server-only operations (`HttpApi`)

The HTTP client adds:

| Function                           | Purpose                                                                           |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| `login(email, password)`           | Returns `{ token, user }`. A wrong password is not treated as an expired session. |
| `me()`                             | The signed-in user; used to confirm a stored session.                             |
| `changePassword(current, next)`    | Returns a fresh `{ token, user }`; older tokens stop working.                     |
| `listUsers()`                      | Everyone who can sign in.                                                         |
| `createUser(input)`                | Admins only.                                                                      |
| `updateUser(id, { name?, role? })` | Admins only; the last admin cannot be demoted (409).                              |
| `deleteUser(id)`                   | Admins only; not yourself, not the last admin (409).                              |

A 401 on any request except `login` calls the `onUnauthorized` callback, which the app
uses to sign the user out with "Your session has expired".

## In-memory store specifics

- Seeded at start-up with 24 orders and 40 tickets from a deterministic generator
  (`src/data/mockData.ts`); every seeded ticket starts with a `created` event.
- There is no sign-in, so actions are attributed to a single local user named "You".

### Test-only helpers

Exported for tests; application code must not use them.

| Function                                                  | Effect                                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `__resetStoreForTests(orderCount = 24, ticketCount = 40)` | Regenerates the data, resets id counters and history, clears injected failures |
| `__failNextRequestForTests(message?, times = 1)`          | The next `times` calls reject with `Error(message)` before doing anything      |
