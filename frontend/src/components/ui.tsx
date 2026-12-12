import { AlertCircle, CalendarX2, LoaderCircle, X } from 'lucide-react';
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'primary' | 'secondary' | 'quiet' | 'danger';
  pending?: boolean;
};

export function Button({ tone = 'primary', pending = false, className = '', disabled, children, type = 'button', ...props }: ButtonProps) {
  return (
    <button {...props} type={type} className={'button button--' + tone + ' ' + className}
      aria-busy={pending || undefined} disabled={disabled || pending}>
      {pending && <LoaderCircle className="spin" size={16} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Field({ label, error, className = '', controlId, children }: {
  label: string; error?: string; className?: string; controlId?: string; children: ReactNode;
}) {
  return (
    <div className={'field ' + className}>
      {controlId ? <><label htmlFor={controlId}>{label}</label>{children}</> : <label><span>{label}</span>{children}</label>}
      {error && <span className="field-error" role="alert" id={controlId ? controlId + '-error' : undefined}>{error}</span>}
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return <div className="problem" role="alert"><AlertCircle size={18} aria-hidden="true" /><div>{children}</div></div>;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><CalendarX2 size={23} aria-hidden="true" /></span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Skeleton({ label, cards = false }: { label: string; cards?: boolean }) {
  return (
    <div className={cards ? 'event-grid' : 'list-grid'} role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: 3 }, (_, index) => <div className={cards ? 'skeleton skeleton--card' : 'skeleton'} key={index} />)}
    </div>
  );
}

export function Modal({ title, children, onClose, busy = false }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const trigger = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} className="modal" aria-labelledby={titleId} onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <div className="modal-content">
        <header className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <Button tone="quiet" className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={busy}>
            <X size={20} aria-hidden="true" />
          </Button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
