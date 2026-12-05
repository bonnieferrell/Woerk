import { useId, useState, type FormEvent } from "react";
import type { NewOrderInput } from "../types";
import { errorMessage } from "../utils/errorMessage";
import { LIMITS, validateNewOrder } from "../utils/validation";

/** Blank text becomes NaN (invalid) rather than Number("") === 0. */
function parseNumberField(text: string): number {
  return text.trim() === "" ? Number.NaN : Number(text);
}

interface OrderFormProps {
  /** May return a promise; the form waits for it and shows any rejection. */
  onSubmit: (input: NewOrderInput) => Promise<void> | void;
  onCancel: () => void;
}

export function OrderForm({ onSubmit, onCancel }: OrderFormProps) {
  const formId = useId();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [itemName, setItemName] = useState("");
  // Number fields keep the raw text the user typed. Converting on every
  // keystroke turned a cleared field into 0 (so an empty price silently
  // became a free item) and made editing awkward.
  const [quantityText, setQuantityText] = useState("1");
  const [priceText, setPriceText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const input: NewOrderInput = {
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      status: "pending",
      items: [
        {
          sku: `SKU-CUSTOM-${Date.now()}`,
          name: itemName.trim(),
          quantity: parseNumberField(quantityText),
          price: parseNumberField(priceText),
        },
      ],
    };
    // Same rules the store enforces, so the form never sends what will be rejected.
    const problem = validateNewOrder(input);
    if (problem) {
      setError(problem);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit(input);
    } catch (submitError) {
      setError(errorMessage(submitError, "Could not create the order."));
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
        <label htmlFor={`${formId}-name`}>Customer name</label>
        <input
          id={`${formId}-name`}
          type="text"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          maxLength={LIMITS.customerNameMaxLength}
          autoComplete="name"
          required
        />
      </div>

      <div className="field">
        <label htmlFor={`${formId}-email`}>Customer email</label>
        <input
          id={`${formId}-email`}
          type="email"
          value={customerEmail}
          onChange={(e) => setCustomerEmail(e.target.value)}
          maxLength={LIMITS.emailMaxLength}
          autoComplete="email"
          required
        />
      </div>

      <div className="field">
        <label htmlFor={`${formId}-item`}>Item name</label>
        <input
          id={`${formId}-item`}
          type="text"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          maxLength={LIMITS.itemNameMaxLength}
          required
        />
      </div>

      <div className="field field--inline">
        <label htmlFor={`${formId}-qty`}>Quantity</label>
        <input
          id={`${formId}-qty`}
          type="number"
          min={1}
          max={LIMITS.maxQuantity}
          step={1}
          inputMode="numeric"
          value={quantityText}
          onChange={(e) => setQuantityText(e.target.value)}
          required
        />
      </div>

      <div className="field field--inline">
        <label htmlFor={`${formId}-price`}>Price (USD)</label>
        <input
          id={`${formId}-price`}
          type="number"
          min={0}
          max={LIMITS.maxPrice}
          step="0.01"
          inputMode="decimal"
          value={priceText}
          onChange={(e) => setPriceText(e.target.value)}
          required
        />
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating\u2026" : "Create order"}
        </button>
      </div>
    </form>
  );
}
