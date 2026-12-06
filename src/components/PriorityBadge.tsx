import { classNames } from "../utils/classNames";
import { PRIORITY_LABELS } from "../utils/labels";
import type { Priority } from "../types";

export function PriorityBadge({ priority }: { priority: Priority }) {
  // "Urgent" stands on its own; the other levels read better with a suffix.
  const text =
    priority === "urgent" ? PRIORITY_LABELS.urgent : `${PRIORITY_LABELS[priority]} priority`;
  return <span className={classNames("priority-badge", `priority--${priority}`)}>{text}</span>;
}
