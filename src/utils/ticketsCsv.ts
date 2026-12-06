import type { Ticket } from "../types";
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from "./labels";

const COLUMNS: { title: string; value: (t: Ticket) => string | null }[] = [
  { title: "ID", value: (t) => t.id },
  { title: "Subject", value: (t) => t.subject },
  { title: "Status", value: (t) => TICKET_STATUS_LABELS[t.status] },
  { title: "Priority", value: (t) => PRIORITY_LABELS[t.priority] },
  { title: "Assignee", value: (t) => t.assignee },
  { title: "Linked order", value: (t) => t.linkedOrderId },
  { title: "Created", value: (t) => t.createdAt },
  { title: "Updated", value: (t) => t.updatedAt },
  { title: "Description", value: (t) => t.description },
];

// Spreadsheets treat cells starting with these as formulas ("CSV injection").
const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

/** One CSV field: formula-like text is neutralised, then quoted if needed (RFC 4180). */
export function csvField(value: string | null): string {
  let text = value ?? "";
  if (FORMULA_PREFIXES.some((prefix) => text.startsWith(prefix))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The tickets as CSV with a header row and CRLF line endings. */
export function ticketsToCsv(tickets: readonly Ticket[]): string {
  const rows = [COLUMNS.map((c) => csvField(c.title))];
  for (const ticket of tickets) rows.push(COLUMNS.map((c) => csvField(c.value(ticket))));
  return rows.map((row) => row.join(",")).join("\r\n") + "\r\n";
}
