import {
  ORDER_STATUSES,
  PRIORITIES,
  TICKET_STATUSES,
  type NewOrderInput,
  type NewTicketInput,
  type TicketPatch,
  type OrderItem,
  type OrderStatus,
  type Priority,
  type TicketStatus,
} from "../types";

// Validation rules shared by the forms (for immediate feedback) and the data
// store (which, like a real API, must not trust its callers). Keeping them in
// one place means the UI can never accept something the store will reject.

export const LIMITS = {
  subjectMaxLength: 200,
  descriptionMaxLength: 5000,
  customerNameMaxLength: 120,
  emailMaxLength: 254,
  itemNameMaxLength: 120,
  maxQuantity: 999,
  maxPrice: 1_000_000,
  assigneeMaxLength: 120,
  commentMaxLength: 5000,
} as const;

// Deliberately simple: one "@", no whitespace, and a dot in the domain part.
// Full RFC 5322 validation is not useful for a support tool's contact field.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isTicketStatus(value: unknown): value is TicketStatus {
  return TICKET_STATUSES.includes(value as TicketStatus);
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return ORDER_STATUSES.includes(value as OrderStatus);
}

export function isPriority(value: unknown): value is Priority {
  return PRIORITIES.includes(value as Priority);
}

export function isValidEmail(value: string): boolean {
  return value.length <= LIMITS.emailMaxLength && EMAIL_PATTERN.test(value);
}

function isBlank(value: string): boolean {
  return value.trim().length === 0;
}

/** Returns the first problem with a new ticket, or null if it is valid. */
export function validateNewTicket(input: NewTicketInput): string | null {
  if (isBlank(input.subject)) return "Subject is required.";
  if (input.subject.trim().length > LIMITS.subjectMaxLength) {
    return `Subject must be at most ${LIMITS.subjectMaxLength} characters.`;
  }
  if (isBlank(input.description)) return "Description is required.";
  if (input.description.trim().length > LIMITS.descriptionMaxLength) {
    return `Description must be at most ${LIMITS.descriptionMaxLength} characters.`;
  }
  if (!isTicketStatus(input.status)) return "Status is not valid.";
  if (!isPriority(input.priority)) return "Priority is not valid.";
  return null;
}

/** Returns the first problem with one order line, or null if it is valid. */
export function validateOrderItem(item: OrderItem): string | null {
  if (isBlank(item.name)) return "Item name is required.";
  if (item.name.trim().length > LIMITS.itemNameMaxLength) {
    return `Item name must be at most ${LIMITS.itemNameMaxLength} characters.`;
  }
  if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > LIMITS.maxQuantity) {
    return `Quantity must be a whole number from 1 to ${LIMITS.maxQuantity}.`;
  }
  if (!Number.isFinite(item.price) || item.price < 0 || item.price > LIMITS.maxPrice) {
    return `Price must be a number from 0 to ${LIMITS.maxPrice.toLocaleString("en-US")}.`;
  }
  return null;
}

/** Returns the first problem with a new order, or null if it is valid. */
export function validateNewOrder(input: NewOrderInput): string | null {
  if (isBlank(input.customerName)) return "Customer name is required.";
  if (input.customerName.trim().length > LIMITS.customerNameMaxLength) {
    return `Customer name must be at most ${LIMITS.customerNameMaxLength} characters.`;
  }
  if (!isValidEmail(input.customerEmail.trim())) return "Enter a valid email address.";
  if (!isOrderStatus(input.status)) return "Status is not valid.";
  if (input.items.length === 0) return "An order needs at least one item.";
  for (const item of input.items) {
    const problem = validateOrderItem(item);
    if (problem) return problem;
  }
  return null;
}

/** Returns the first problem with a ticket update, or null if it is valid. */
export function validateTicketPatch(patch: TicketPatch): string | null {
  if (Object.keys(patch).length === 0) return "Nothing to update.";
  if (patch.status !== undefined && !isTicketStatus(patch.status)) return "Status is not valid.";
  if (patch.priority !== undefined && !isPriority(patch.priority)) {
    return "Priority is not valid.";
  }
  if (patch.assignee !== undefined && patch.assignee !== null) {
    if (patch.assignee.trim().length > LIMITS.assigneeMaxLength) {
      return `Assignee must be at most ${LIMITS.assigneeMaxLength} characters.`;
    }
  }
  return null;
}

/** Returns the problem with a comment body, or null if it is valid. */
export function validateComment(body: string): string | null {
  if (isBlank(body)) return "Write a comment first.";
  if (body.trim().length > LIMITS.commentMaxLength) {
    return `Comments must be at most ${LIMITS.commentMaxLength} characters.`;
  }
  return null;
}
