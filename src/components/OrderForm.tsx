import { useId, useState, type FormEvent } from "react";
import type { Order } from "../types";

interface OrderFormProps {
  onSubmit: (input: Omit<Order, "id" | "createdAt">) => void;
  onCancel: () => void;
}

export function OrderForm({ onSubmit, onCancel }: OrderFormProps) {
  const formId = useId();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (customerName.trim().length === 0) {
      setError("Customer name is required.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(customerEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (itemName.trim().length === 0 || quantity < 1 || price < 0) {
      setError("Enter a valid item, quantity, and price.");
      return;
    }

    setError(null);
    onSubmit({
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      status: "pending",
      total: Math.round(quantity * price * 100) / 100,
      items: [{ sku: `SKU-CUSTOM-${Date.now()}`, name: itemName.trim(), quantity, price }],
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
        <label htmlFor={`${formId}-name`}>Customer name</label>
        <input
          id={`${formId}-name`}
          type="text"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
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
          required
        />
      </div>

      <div className="field field--inline">
        <label htmlFor={`${formId}-qty`}>Quantity</label>
        <input
          id={`${formId}-qty`}
          type="number"
          min={1}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </div>

      <div className="field field--inline">
        <label htmlFor={`${formId}-price`}>Price (USD)</label>
        <input
          id={`${formId}-price`}
          type="number"
          min={0}
          step="0.01"
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
      </div>

      <div className="form-actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit">Create order</button>
      </div>
    </form>
  );
}
