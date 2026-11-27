"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  children: ReactNode;
  /** Tailwind max-width class for the panel. */
  size?: "max-w-md" | "max-w-lg" | "max-w-xl" | "max-w-2xl" | "max-w-4xl";
};

/**
 * Shared modal shell: consistent backdrop, Escape-to-close, scroll lock and
 * initial focus. Keep all dialogs on this so they look and behave the same.
 */
export function Modal({ open, onClose, eyebrow, title, children, size = "max-w-lg" }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Callers usually pass an inline function; keep the latest one without re-running the effect
  // (re-running would steal focus from whatever field the user is typing in).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      // Keep Tab focus inside the dialog.
      if (e.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      // Return focus to whatever opened the dialog.
      previouslyFocused?.focus?.();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-200 flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-foreground/80 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            tabIndex={-1}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className={`custom-scrollbar relative max-h-[92vh] w-full ${size} overflow-y-auto rounded-t-section border border-border bg-surface-strong p-7 shadow-2xl outline-none sm:rounded-section sm:p-10`}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="focus-gentle absolute right-5 top-5 rounded-full bg-black/5 p-2.5 text-muted transition hover:bg-black/10 hover:text-foreground sm:right-7 sm:top-7"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {eyebrow && (
              <p className="mb-2 text-xs font-black uppercase tracking-[0.25em] text-accent">{eyebrow}</p>
            )}
            <h2 id="modal-title" className="mb-8 pr-12 font-serif text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{title}</h2>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
