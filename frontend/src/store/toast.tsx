import { CheckCircle2, X } from 'lucide-react';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Button } from '../components/ui';

const ToastContext = createContext<((text: string) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ text: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <ToastContext.Provider value={(text) => setNotice({ text })}>
      {children}
      <div className="toast-region" aria-live="polite">
        {notice && <div className="toast"><CheckCircle2 size={19} aria-hidden="true" />
          <span>{notice.text}</span>
          <Button tone="quiet" className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice(null)}>
            <X size={16} aria-hidden="true" />
          </Button>
        </div>}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error('The notification provider is missing');
  return notify;
}
