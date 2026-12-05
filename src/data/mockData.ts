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

const rand = mulberry32(20260818);

function pick<T>(arr: readonly T[]): T {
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

function randomDateWithin(daysAgoMax: number): string {
  const now = Date.now();
  const offset = Math.floor(rand() * daysAgoMax) * 24 * 60 * 60 * 1000;
  return new Date(now - offset).toISOString();
}

function buildOrder(index: number): Order {
  const itemCount = 1 + Math.floor(rand() * 3);
  const items: OrderItem[] = Array.from({ length: itemCount }, () => {
    const product = pick(PRODUCTS);
    const quantity = 1 + Math.floor(rand() * 3);
    return { sku: product.sku, name: product.name, quantity, price: product.price };
  });
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return {
    id: `ORD-${1000 + index}`,
    customerName: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    customerEmail: `customer${index}@example.com`,
    status: pick(ORDER_STATUSES),
    total: Math.round(total * 100) / 100,
    createdAt: randomDateWithin(60),
    items,
  };
}

function buildTicket(index: number, orders: Order[]): Ticket {
  const hasLinkedOrder = rand() > 0.35;
  const createdAt = randomDateWithin(45);
  const updatedAt = new Date(
    new Date(createdAt).getTime() + Math.floor(rand() * 5) * 24 * 60 * 60 * 1000
  ).toISOString();

  return {
    id: `TCK-${2000 + index}`,
    subject: pick(SUBJECTS),
    description:
      "Customer reported an issue and is waiting for a response. See linked order for context.",
    status: pick(TICKET_STATUSES),
    priority: pick(PRIORITIES),
    createdAt,
    updatedAt,
    assignee: rand() > 0.4 ? pick(FIRST_NAMES) : null,
    linkedOrderId: hasLinkedOrder ? pick(orders).id : null,
  };
}

export function generateMockOrders(count: number): Order[] {
  return Array.from({ length: count }, (_, i) => buildOrder(i));
}

export function generateMockTickets(count: number, orders: Order[]): Ticket[] {
  return Array.from({ length: count }, (_, i) => buildTicket(i, orders));
}
