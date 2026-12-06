import { describe, expect, it } from "vitest";
import type { Ticket } from "../types";
import { csvField, ticketsToCsv } from "./ticketsCsv";

const ticket: Ticket = {
  id: "TCK-1",
  subject: 'Box "crushed", contents broken',
  description: "Line one\nLine two",
  status: "in_progress",
  priority: "urgent",
  createdAt: "2026-06-01T12:00:00.000Z",
  updatedAt: "2026-06-02T12:00:00.000Z",
  assignee: null,
  linkedOrderId: "ORD-9",
};

describe("csvField", () => {
  it("leaves plain text alone and empties nulls", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField(null)).toBe("");
  });

  it("quotes fields with commas, quotes or newlines and doubles inner quotes", () => {
    expect(csvField('a "b", c')).toBe('"a ""b"", c"');
    expect(csvField("x\ny")).toBe('"x\ny"');
  });

  it("neutralises text a spreadsheet would run as a formula", () => {
    expect(csvField("=1+1")).toBe("'=1+1");
    expect(csvField("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvField("-5")).toBe("'-5");
    expect(csvField('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  });
});

describe("ticketsToCsv", () => {
  it("writes a header and one row per ticket with readable labels", () => {
    const lines = ticketsToCsv([ticket]).split("\r\n");
    expect(lines[0]).toBe(
      "ID,Subject,Status,Priority,Assignee,Linked order,Created,Updated,Description"
    );
    expect(lines[1]).toBe(
      'TCK-1,"Box ""crushed"", contents broken",In progress,Urgent,,ORD-9,' +
        '2026-06-01T12:00:00.000Z,2026-06-02T12:00:00.000Z,"Line one\nLine two"'
    );
  });

  it("produces just the header for an empty list", () => {
    expect(ticketsToCsv([])).toBe(
      "ID,Subject,Status,Priority,Assignee,Linked order,Created,Updated,Description\r\n"
    );
  });
});
