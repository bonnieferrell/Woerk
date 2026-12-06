import type { Priority, TicketEvent, TicketStatus } from "../types";
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from "./labels";

function statusLabel(value: string | null): string {
  return (value && TICKET_STATUS_LABELS[value as TicketStatus]) || value || "none";
}

function priorityLabel(value: string | null): string {
  return (value && PRIORITY_LABELS[value as Priority]) || value || "none";
}

/** What happened, as a sentence fragment without the actor: "changed status from Open to Closed". */
export function describeEventAction(event: TicketEvent): string {
  switch (event.kind) {
    case "created":
      return "created the ticket";
    case "status_changed":
      return `changed status from ${statusLabel(event.from)} to ${statusLabel(event.to)}`;
    case "priority_changed":
      return `changed priority from ${priorityLabel(event.from)} to ${priorityLabel(event.to)}`;
    case "assignee_changed":
      if (event.from === null) return `assigned it to ${event.to}`;
      if (event.to === null) return `unassigned ${event.from}`;
      return `reassigned it from ${event.from} to ${event.to}`;
    case "commented":
      return "added a comment";
  }
}

/** Full sentence including who did it: "Ana changed status from Open to Closed". */
export function describeEvent(event: TicketEvent): string {
  return `${event.actor?.name ?? "System"} ${describeEventAction(event)}`;
}
