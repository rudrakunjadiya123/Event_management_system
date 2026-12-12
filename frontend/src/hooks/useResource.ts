import { useEffect, useState } from 'react';
import { apiError } from '../lib/api';

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, fallbackError: string) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    void load(controller.signal).then((value) => {
      if (controller.signal.aborted) return;
      setData(value);
      setStatus('ready');
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      setError(apiError(reason, fallbackError));
      setStatus('error');
    });
    return () => controller.abort();
  }, [load, fallbackError, revision]);

  return { data, status, error, reload: () => setRevision((value) => value + 1) };
}
