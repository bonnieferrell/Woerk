# Data store API

`src/api/dataStore.ts` is OpsDesk's simulated backend. It has no HTTP layer:
each function below stands in for an endpoint, returns a promise that resolves
after about 10 ms, and works on in-memory data that is regenerated on every page
load. A real backend can replace it by keeping these signatures and errors.

Types come from `src/types.ts`; errors from `src/api/errors.ts`.

## Guarantees common to every function

- Returned objects are copies. Mutating them, or the input you passed, never
  changes the store.
- Text fields are trimmed before they are stored.
- A rejected call changes nothing.
- `ValidationError` means the input was invalid. `NotFoundError` means a
  referenced record does not exist. Both extend `Error` and carry a message
  suitable for showing to the user.

## Reading

| Function         | Returns             | Notes                                                                |
| ---------------- | ------------------- | -------------------------------------------------------------------- |
| `fetchTickets()` | `Promise<Ticket[]>` | Store order: seeded tickets by id, then newly created ones prepended |
| `fetchOrders()`  | `Promise<Order[]>`  | Store order: seeded orders by id, then newly created ones prepended  |

## Tickets

### `createTicket(input: NewTicketInput): Promise<Ticket>`

`NewTicketInput` is a `Ticket` without `id`, `createdAt` and `updatedAt`. The
store assigns the next `TCK-<n>` id and sets both timestamps to now.

Rejects with `ValidationError` when:

| Field           | Rule                                          |
| --------------- | --------------------------------------------- |
| `subject`       | required (not blank), at most 200 characters  |
| `description`   | required (not blank), at most 5000 characters |
| `status`        | one of `TICKET_STATUSES`                      |
| `priority`      | one of `PRIORITIES`                           |
| `linkedOrderId` | `null`, or the id of an existing order        |

A blank `assignee` is stored as `null`.

### `updateTicketStatus(ticketId: string, status: TicketStatus): Promise<Ticket>`

Sets the status and `updatedAt`. `ValidationError` for an unknown status;
`NotFoundError` for an unknown ticket.

### `bulkUpdateTicketStatus(ticketIds: string[], status: TicketStatus): Promise<Ticket[]>`

Sets the same status (and one shared `updatedAt`) on every listed ticket and
returns the updated tickets. Duplicate ids are ignored. All-or-nothing: if any
id is unknown it rejects with `NotFoundError` listing the missing ids and
changes nothing. `ValidationError` for an unknown status.

## Orders

### `createOrder(input: NewOrderInput): Promise<Order>`

`NewOrderInput` is an `Order` without `id`, `createdAt` and `total`. The store
assigns the next `ORD-<n>` id, the creation time, and computes `total` from the
items in whole cents (`utils/orderTotals.ts`).

Rejects with `ValidationError` when:

| Field              | Rule                                                       |
| ------------------ | ---------------------------------------------------------- |
| `customerName`     | required (not blank), at most 120 characters               |
| `customerEmail`    | one `@`, no spaces, a dot in the domain; at most 254 chars |
| `status`           | one of `ORDER_STATUSES`                                    |
| `items`            | at least one                                               |
| `items[].name`     | required (not blank), at most 120 characters               |
| `items[].quantity` | whole number from 1 to 999                                 |
| `items[].price`    | finite number from 0 to 1,000,000                          |

### `updateOrderStatus(orderId: string, status: OrderStatus): Promise<Order>`

`ValidationError` for an unknown status; `NotFoundError` for an unknown order.

## Test-only helpers

These are exported for tests and must not be used by application code.

| Function                                                  | Effect                                                                                  |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `__resetStoreForTests(orderCount = 24, ticketCount = 40)` | Regenerates the data deterministically, resets id counters and clears injected failures |
| `__failNextRequestForTests(message?, times = 1)`          | The next `times` calls reject with `Error(message)` before doing anything               |

## Context wrapper

Components use the store through `useAppData()` (`src/context/AppDataContext.tsx`),
which adds `tickets`, `orders`, `isLoading`, `error`, `reload()` and
`getOrderById()`. Its update actions resolve to `void` and update context state
from the store's response; on failure they reject with the store's error and
leave state unchanged.
