import { useId, useState, type FormEvent } from "react";
import { PRIORITIES, type NewTicketInput, type Priority } from "../types";
import { useAppData } from "../context/AppDataContext";
import { PRIORITY_LABELS } from "../utils/labels";
import { errorMessage } from "../utils/errorMessage";
import { LIMITS, validateNewTicket } from "../utils/validation";

interface TicketFormProps {
  /** May return a promise; the form waits for it and shows any rejection. */
  onSubmit: (input: NewTicketInput) => Promise<void> | void;
  onCancel: () => void;
}

export function TicketForm({ onSubmit, onCancel }: TicketFormProps) {
  const { orders } = useAppData();
  const formId = useId();

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [linkedOrderId, setLinkedOrderId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const input: NewTicketInput = {
      subject: subject.trim(),
      description: description.trim(),
      status: "open",
      priority,
      assignee: null,
      linkedOrderId: linkedOrderId || null,
    };
    // Same rules the store enforces, so the form never sends what will be rejected.
    const problem = validateNewTicket(input);
    if (problem) {
      setError(problem);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(input);
    } catch (submitError) {
      // Keep the dialog open with everything the user typed, and say why.
      setError(errorMessage(submitError, "Could not create the ticket."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}

      <div className="field">
        <label htmlFor={`${formId}-subject`}>Subject</label>
        <input
          id={`${formId}-subject`}
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={LIMITS.subjectMaxLength}
          required
        />
      </div>

      <div className="field">
        <label htmlFor={`${formId}-description`}>Description</label>
        <textarea
          id={`${formId}-description`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={LIMITS.descriptionMaxLength}
          required
          rows={4}
        />
      </div>

      <div className="field">
        <label htmlFor={`${formId}-priority`}>Priority</label>
        <select
          id={`${formId}-priority`}
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor={`${formId}-order`}>Linked order (optional)</label>
        <select
          id={`${formId}-order`}
          value={linkedOrderId}
          onChange={(e) => setLinkedOrderId(e.target.value)}
        >
          <option value="">No linked order</option>
          {orders.map((order) => (
            <option key={order.id} value={order.id}>
              {order.id} &mdash; {order.customerName}
            </option>
          ))}
        </select>
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating\u2026" : "Create ticket"}
        </button>
      </div>
    </form>
  );
}
