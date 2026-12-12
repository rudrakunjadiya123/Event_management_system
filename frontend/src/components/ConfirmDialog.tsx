import { useState, type ReactNode } from 'react';
import { apiError } from '../lib/api';
import { Button, Modal, Problem } from './ui';

export function ConfirmDialog({ title, children, submitLabel, fallbackError, onConfirm, onClose }: {
  title: string;
  children: ReactNode;
  submitLabel: string;
  fallbackError: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    setPending(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (reason) {
      setError(apiError(reason, fallbackError));
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal title={title} busy={pending} onClose={onClose}>
      <div className="dialog-explanation">{children}</div>
      {error && <Problem>{error}</Problem>}
      <div className="modal-actions">
        <Button tone="secondary" disabled={pending} onClick={onClose}>Keep it</Button>
        <Button tone="danger" pending={pending} onClick={() => void confirm()}>{submitLabel}</Button>
      </div>
    </Modal>
  );
}
