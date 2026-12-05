import type { Order, OrderItem, Ticket } from "../types";
import { ORDER_STATUSES, PRIORITIES, TICKET_STATUSES } from "../types";

// Deterministic PRNG (mulberry32) so the mock dataset -- and therefore any
// test that reads it -- is stable across runs without relying on Math.random.
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Random = () => number;

export interface MockDataOptions {
  /** Seed for the PRNG. The same seed (and `now`) always yields the same data. */
  seed?: number;
  /** Reference "current time" in epoch ms that generated dates are relative to. */
  now?: number;
}

export const DEFAULT_MOCK_SEED = 20260818;
const DAY_MS = 24 * 60 * 60 * 1000;

function pick<T>(rand: Random, arr: readonly T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

const FIRST_NAMES = [
  "Amara",
  "Kevin",
  "Lucy",
  "Brian",
  "Naomi",
  "Tom",
  "Grace",
  "Peter",
  "Faith",
  "Dennis",
];
const LAST_NAMES = [
  "Otieno",
  "Mwangi",
  "Kariuki",
  "Achieng",
  "Njoroge",
  "Wanjiru",
  "Kimani",
  "Adhiambo",
];
const PRODUCTS = [
  { sku: "SKU-1001", name: "Wireless Mouse", price: 18.5 },
  { sku: "SKU-1002", name: "Mechanical Keyboard", price: 64.0 },
  { sku: "SKU-1003", name: "USB-C Hub", price: 29.99 },
  { sku: "SKU-1004", name: "Laptop Stand", price: 34.0 },
  { sku: "SKU-1005", name: "Noise Cancelling Headset", price: 89.99 },
];
const SUBJECTS = [
  "Order has not arrived",
  "Wrong item received",
  "Requesting refund",
  "Item arrived damaged",
  "Question about shipping time",
  "Need to change delivery address",
  "Missing item from order",
  "Product not working as expected",
];

function randomDateWithin(rand: Random, now: number, daysAgoMax: number): string {
  const offset = Math.floor(rand() * daysAgoMax) * DAY_MS;
  return new Date(now - offset).toISOString();
}

function buildOrder(rand: Random, now: number, index: number): Order {
  const itemCount = 1 + Math.floor(rand() * 3);
  // Picking the same product twice merges into one line with a larger
  // quantity, as a real order would, so SKUs are unique within an order.
  const itemsBySku = new Map<string, OrderItem>();
  for (let i = 0; i < itemCount; i++) {
    const product = pick(rand, PRODUCTS);
    const quantity = 1 + Math.floor(rand() * 3);
    const existing = itemsBySku.get(product.sku);
    if (existing) {
      existing.quantity += quantity;
    } else {
      itemsBySku.set(product.sku, { ...product, quantity });
    }
  }
  const items = Array.from(itemsBySku.values());
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return {
    id: `ORD-${1000 + index}`,
    customerName: `${pick(rand, FIRST_NAMES)} ${pick(rand, LAST_NAMES)}`,
    customerEmail: `customer${index}@example.com`,
    status: pick(rand, ORDER_STATUSES),
    total: Math.round(total * 100) / 100,
    createdAt: randomDateWithin(rand, now, 60),
    items,
  };
}

function buildTicket(rand: Random, now: number, index: number, orders: Order[]): Ticket {
  const hasLinkedOrder = orders.length > 0 && rand() > 0.35;
  const createdAt = randomDateWithin(rand, now, 45);
  // An update can never happen after "now": a ticket created two days ago
  // can have been updated at most two days later.
  const updatedAt = new Date(
    Math.min(now, new Date(createdAt).getTime() + Math.floor(rand() * 5) * DAY_MS)
  ).toISOString();

  return {
    id: `TCK-${2000 + index}`,
    subject: pick(rand, SUBJECTS),
    description:
      "Customer reported an issue and is waiting for a response. See linked order for context.",
    status: pick(rand, TICKET_STATUSES),
    priority: pick(rand, PRIORITIES),
    createdAt,
    updatedAt,
    assignee: rand() > 0.4 ? pick(rand, FIRST_NAMES) : null,
    linkedOrderId: hasLinkedOrder ? pick(rand, orders).id : null,
  };
}

// Each call gets its own PRNG instance, so the output depends only on the
// arguments -- not on how many times the generators were called before.
export function generateMockOrders(count: number, options: MockDataOptions = {}): Order[] {
  const rand = mulberry32(options.seed ?? DEFAULT_MOCK_SEED);
  const now = options.now ?? Date.now();
  return Array.from({ length: count }, (_, i) => buildOrder(rand, now, i));
}

export function generateMockTickets(
  count: number,
  orders: Order[],
  options: MockDataOptions = {}
): Ticket[] {
  // Offset the seed so tickets do not replay the exact sequence used for orders.
  const rand = mulberry32((options.seed ?? DEFAULT_MOCK_SEED) + 1);
  const now = options.now ?? Date.now();
  return Array.from({ length: count }, (_, i) => buildTicket(rand, now, i, orders));
}
