import { useEffect, useId, useRef, type ReactNode } from "react";
export function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="soft-card live-panel">
      <h2 className="font-title text-xl font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}
export function Feedback({
  state,
}: {
  state: { error?: string; notice?: string; loading?: boolean; busy?: boolean };
}) {
  return (
    <>
      {(state.loading || state.busy) && <p role="status">Cargando…</p>}
      {state.error && (
        <p className="live-error" role="alert">
          {state.error}
        </p>
      )}
      {state.notice && (
        <p className="live-success" role="status">
          {state.notice}
        </p>
      )}
    </>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="live-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Empty({ items }: { items: unknown[] | null }) {
  return items?.length === 0 ? (
    <p className="text-muted">Todavía no hay registros.</p>
  ) : null;
}
export function Confirm({
  message,
  onConfirm,
  onCancel,
  busy,
}: {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy: boolean;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const source = document.activeElement;
    element.showModal();
    cancel.current?.focus();
    return () => {
      element.close();
      if (source instanceof HTMLElement && source.isConnected) source.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="live-dialog live-confirm"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h3 id={titleId}>Confirmar acción</h3>
      <p>{message}</p>
      <div className="live-actions">
        <button
          type="button"
          ref={cancel}
          onClick={onCancel}
          disabled={busy}
          data-feedback-action="cancel"
          data-feedback-message="Acción cancelada."
        >
          Cancelar
        </button>
        <button type="button" onClick={onConfirm} disabled={busy}>
          Confirmar
        </button>
      </div>
    </dialog>
  );
}
