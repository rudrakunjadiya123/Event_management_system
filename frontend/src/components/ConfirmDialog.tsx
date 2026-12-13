import { useRef, useState, type ReactNode } from 'react';
import { apiError } from '../lib/api';
import { Button, Modal, Problem } from './ui';

export function ConfirmDialog({ title, children, submitLabel, keepLabel = 'Keep it', fallbackError, onConfirm, onClose }: {
  title: string;
  children: ReactNode;
  submitLabel: string;
  keepLabel?: string;
  fallbackError: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const confirming = useRef(false);

  async function confirm() {
    if (confirming.current) return;
    confirming.current = true;
    setPending(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (reason) {
      setError(apiError(reason, fallbackError));
    } finally {
      confirming.current = false;
      setPending(false);
    }
  }

  return (
    <Modal title={title} busy={pending} onClose={onClose} initialFocus="[data-safe-action]">
      <div className="dialog-explanation">{children}</div>
      {error && <Problem>{error}</Problem>}
      <div className="modal-actions">
        <Button data-safe-action tone="secondary" disabled={pending} onClick={onClose}>{keepLabel}</Button>
        <Button tone="danger" pending={pending} onClick={() => void confirm()}>{submitLabel}</Button>
      </div>
    </Modal>
  );
}
