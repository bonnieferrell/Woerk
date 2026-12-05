import { classNames } from "../utils/classNames";
import type { Priority } from "../types";

const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Low priority",
  medium: "Medium priority",
  high: "High priority",
  urgent: "Urgent",
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={classNames("priority-badge", `priority--${priority}`)}>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}
