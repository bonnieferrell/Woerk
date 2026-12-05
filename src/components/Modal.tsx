import { useEffect, useId, useRef, type ReactNode } from "react";

interface ModalProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
}

// Disabled controls and hidden inputs cannot take focus, so including them
// would make the Tab trap jump to an element that silently refuses focus.
const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

export function Modal({ title, isOpen, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  // Parents usually pass an inline arrow (onClose={() => setOpen(false)}), a
  // new function on every render. Reading it through a ref keeps the focus
  // effect below keyed on isOpen alone. When onClose was an effect
  // dependency, any parent re-render while the dialog was open (a toast
  // appearing or expiring, for example) re-ran the effect: focus was
  // restored to the trigger and then forced back onto the first field,
  // yanking it away from whatever the user was typing in.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    // Remember what had focus so we can restore it when the modal closes --
    // otherwise focus silently drops to <body> and keyboard users lose
    // their place in the page.
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;

    const dialogNode = dialogRef.current;
    // Initial focus goes to the first focusable element in the BODY, not
    // the dialog as a whole -- the header's close button is first in DOM
    // order, and autofocusing it would put keyboard users on "close"
    // before they've seen any of the dialog's actual content.
    const bodyFocusable = bodyRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    if (bodyFocusable && bodyFocusable.length > 0) {
      bodyFocusable[0].focus();
    } else {
      dialogNode?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogNode) return;

      const focusableEls = Array.from(dialogNode.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusableEls.length === 0) return;

      const first = focusableEls[0];
      const last = focusableEls[focusableEls.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" aria-label="Close dialog" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body" ref={bodyRef}>
          {children}
        </div>
      </div>
    </div>
  );
}
