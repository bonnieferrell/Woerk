import { useId, useState, type FormEvent } from "react";
import { PRIORITIES, type NewTicketInput, type Priority } from "../types";
import { useAppData } from "../context/AppDataContext";
import { PRIORITY_LABELS } from "../utils/labels";

interface TicketFormProps {
  onSubmit: (input: NewTicketInput) => void;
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (subject.trim().length === 0) {
      setError("Subject is required.");
      return;
    }
    if (description.trim().length === 0) {
      setError("Description is required.");
      return;
    }

    setError(null);
    onSubmit({
      subject: subject.trim(),
      description: description.trim(),
      status: "open",
      priority,
      assignee: null,
      linkedOrderId: linkedOrderId || null,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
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
          required
        />
      </div>

      <div className="field">
        <label htmlFor={`${formId}-description`}>Description</label>
        <textarea
          id={`${formId}-description`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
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
        <button type="submit">Create ticket</button>
      </div>
    </form>
  );
}
