import { AlertCircle, CalendarX2, LoaderCircle, X } from 'lucide-react';
import {
  cloneElement, isValidElement, useEffect, useId, useRef,
  type ComponentProps, type ReactNode,
} from 'react';
import { formatPrice } from '../utils/format';

type ButtonProps = ComponentProps<'button'> & {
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

export function IconButton({ tone = 'quiet', className = '', ...props }: ButtonProps) {
  return <Button tone={tone} className={'icon-button ' + className} {...props} />;
}

export function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return <input {...props} className={'input-control ' + className} />;
}

export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select {...props} className={'input-control ' + className} />;
}

export function Textarea({ className = '', ...props }: ComponentProps<'textarea'>) {
  return <textarea {...props} className={'input-control ' + className} />;
}

export function Badge({ tone = 'neutral', className = '', children }: {
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger'; className?: string; children: ReactNode;
}) {
  return <span className={'badge badge--' + tone + ' ' + className}>{children}</span>;
}

export function Card({ className = '', ...props }: ComponentProps<'article'>) {
  return <article className={'card ' + className} {...props} />;
}

export function PageHeader({ title, description, actions, children }: {
  title: string; description?: string; actions?: ReactNode; children?: ReactNode;
}) {
  return <header className={'page-heading' + (actions ? ' page-heading--with-action' : '')}>
    <div>{children}<h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="page-heading-actions">{actions}</div>}
  </header>;
}

export function Price({ value, className = '', children }: { value: string; className?: string; children?: ReactNode }) {
  return <span className={'price ' + className}><strong>{formatPrice(value)}</strong>{children}</span>;
}

export function Field({ label, error, className = '', controlId, children }: {
  label: ReactNode; error?: string; className?: string; controlId?: string; children: ReactNode;
}) {
  const generatedId = useId();
  const errorId = (controlId ?? generatedId) + '-error';
  const control = !controlId && error && isValidElement<{ 'aria-describedby'?: string; 'aria-invalid'?: boolean }>(children)
    ? cloneElement(children, {
      'aria-describedby': [children.props['aria-describedby'], errorId].filter(Boolean).join(' '),
      'aria-invalid': true,
    }) : children;
  return (
    <div className={'field ' + className}>
      {controlId ? <><label htmlFor={controlId}>{label}</label>{control}</> : <label><span>{label}</span>{control}</label>}
      {error && <span className="field-error" role="alert" id={errorId}>{error}</span>}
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

export function Modal({ title, children, onClose, busy = false, size = 'default', className = '', description, initialFocus }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  size?: 'default' | 'wide';
  className?: string;
  description?: string;
  initialFocus?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const trigger = document.activeElement;
    node.showModal();
    if (initialFocus) node.querySelector<HTMLElement>(initialFocus)?.focus();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [initialFocus]);

  return (
    <dialog ref={dialog} className={'modal modal--' + size + ' ' + className} aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined} onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      <div className="modal-content">
        <header className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <IconButton aria-label="Close dialog" onClick={onClose} disabled={busy}>
            <X size={20} aria-hidden="true" />
          </IconButton>
        </header>
        {description && <p className="modal-description" id={descriptionId}>{description}</p>}
        {children}
      </div>
    </dialog>
  );
}
