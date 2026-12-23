"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "./button";

export function Dialog({ title, children, onClose, busy = false, variant = "dialog" }: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  busy?: boolean;
  variant?: "dialog" | "alert" | "sheet";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className={"app-dialog dialog-" + variant}
      role={variant === "alert" ? "alertdialog" : undefined}
      aria-labelledby={titleId} onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}>
      <div className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <Button type="button" variant="ghost" disabled={busy} onClick={onClose} aria-label="Close dialog">×</Button>
      </div>
      {children}
    </dialog>
  );
}

export function ConfirmDialog({ title, description, action, onConfirm, onClose, busy, error }: {
  title: string;
  description: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
  error?: string;
}) {
  return (
    <Dialog title={title} onClose={onClose} busy={busy} variant="alert">
      <p>{description}</p>
      {error && <p role="alert">{error}</p>}
      <div className="dialog-actions">
        <Button autoFocus variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button variant="destructive" disabled={busy} onClick={onConfirm}>{busy ? "Working…" : action}</Button>
      </div>
    </Dialog>
  );
}
