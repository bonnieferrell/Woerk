import { describe, expect, it } from "vitest";
import type { NewOrderInput, NewTicketInput } from "../types";
import {
  LIMITS,
  isOrderStatus,
  isPriority,
  isTicketStatus,
  isValidEmail,
  validateNewOrder,
  validateNewTicket,
  validateComment,
  validateOrderItem,
  validateTicketPatch,
} from "./validation";

const validTicket: NewTicketInput = {
  subject: "Order missing",
  description: "Customer says the parcel never arrived.",
  status: "open",
  priority: "medium",
  assignee: null,
  linkedOrderId: null,
};

const validOrder: NewOrderInput = {
  customerName: "Amara Otieno",
  customerEmail: "amara@example.com",
  status: "pending",
  items: [{ sku: "SKU-1001", name: "Wireless Mouse", quantity: 2, price: 18.5 }],
};

describe("status and priority guards", () => {
  it("accept every known value and reject anything else", () => {
    expect(isTicketStatus("in_progress")).toBe(true);
    expect(isTicketStatus("shipped")).toBe(false);
    expect(isOrderStatus("shipped")).toBe(true);
    expect(isOrderStatus("open")).toBe(false);
    expect(isPriority("urgent")).toBe(true);
    expect(isPriority("critical")).toBe(false);
    expect(isTicketStatus(undefined)).toBe(false);
  });
});

describe("isValidEmail", () => {
  it("accepts ordinary addresses", () => {
    expect(isValidEmail("a.b+tag@example.co.ke")).toBe(true);
  });

  it("rejects addresses without a domain dot, with spaces, or with two @", () => {
    expect(isValidEmail("user@localhost")).toBe(false);
    expect(isValidEmail("user name@example.com")).toBe(false);
    expect(isValidEmail("a@b@example.com")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });

  it("rejects addresses longer than the limit", () => {
    expect(isValidEmail(`${"a".repeat(250)}@example.com`)).toBe(false);
  });
});

describe("validateNewTicket", () => {
  it("accepts a valid ticket", () => {
    expect(validateNewTicket(validTicket)).toBeNull();
  });

  it("requires a non-blank subject and description", () => {
    expect(validateNewTicket({ ...validTicket, subject: "   " })).toBe("Subject is required.");
    expect(validateNewTicket({ ...validTicket, description: "\n" })).toBe(
      "Description is required."
    );
  });

  it("enforces length limits", () => {
    const subject = "x".repeat(LIMITS.subjectMaxLength + 1);
    expect(validateNewTicket({ ...validTicket, subject })).toMatch(/at most 200/);
  });

  it("rejects unknown status and priority values", () => {
    expect(validateNewTicket({ ...validTicket, status: "bogus" as NewTicketInput["status"] })).toBe(
      "Status is not valid."
    );
    expect(
      validateNewTicket({ ...validTicket, priority: "bogus" as NewTicketInput["priority"] })
    ).toBe("Priority is not valid.");
  });
});

describe("validateOrderItem", () => {
  const item = validOrder.items[0];

  it("rejects fractional, zero and excessive quantities", () => {
    expect(validateOrderItem({ ...item, quantity: 1.5 })).toMatch(/whole number/);
    expect(validateOrderItem({ ...item, quantity: 0 })).toMatch(/whole number/);
    expect(validateOrderItem({ ...item, quantity: LIMITS.maxQuantity + 1 })).toMatch(
      /whole number/
    );
  });

  it("rejects negative, non-finite and excessive prices", () => {
    expect(validateOrderItem({ ...item, price: -1 })).toMatch(/Price/);
    expect(validateOrderItem({ ...item, price: Number.NaN })).toMatch(/Price/);
    expect(validateOrderItem({ ...item, price: Infinity })).toMatch(/Price/);
    expect(validateOrderItem({ ...item, price: LIMITS.maxPrice + 1 })).toMatch(/Price/);
  });

  it("allows a free item", () => {
    expect(validateOrderItem({ ...item, price: 0 })).toBeNull();
  });
});

describe("validateNewOrder", () => {
  it("accepts a valid order", () => {
    expect(validateNewOrder(validOrder)).toBeNull();
  });

  it("requires a customer name and a valid email", () => {
    expect(validateNewOrder({ ...validOrder, customerName: " " })).toBe(
      "Customer name is required."
    );
    expect(validateNewOrder({ ...validOrder, customerEmail: "nope" })).toBe(
      "Enter a valid email address."
    );
  });

  it("requires at least one valid item", () => {
    expect(validateNewOrder({ ...validOrder, items: [] })).toBe(
      "An order needs at least one item."
    );
    expect(validateNewOrder({ ...validOrder, items: [{ ...validOrder.items[0], name: "" }] })).toBe(
      "Item name is required."
    );
  });
});

describe("validateTicketPatch", () => {
  it("accepts any combination of valid fields, including unassigning", () => {
    expect(validateTicketPatch({ status: "closed" })).toBeNull();
    expect(validateTicketPatch({ priority: "urgent", assignee: "Ana" })).toBeNull();
    expect(validateTicketPatch({ assignee: null })).toBeNull();
  });

  it("rejects an empty patch, unknown values and long assignees", () => {
    expect(validateTicketPatch({})).toBe("Nothing to update.");
    expect(validateTicketPatch({ status: "nope" as never })).toBe("Status is not valid.");
    expect(validateTicketPatch({ priority: "nope" as never })).toBe("Priority is not valid.");
    expect(validateTicketPatch({ assignee: "x".repeat(121) })).toMatch(/at most 120/);
  });
});

describe("validateComment", () => {
  it("requires text and enforces the length limit", () => {
    expect(validateComment("Looks good")).toBeNull();
    expect(validateComment("   ")).toBe("Write a comment first.");
    expect(validateComment("x".repeat(5001))).toMatch(/at most 5000/);
  });
});
