import { useEffect, useState } from 'react';

export function useDeadline(isoTime: string) {
  const [, renderAtDeadline] = useState(0);
  const deadline = Date.parse(isoTime);

  useEffect(() => {
    let timer: number | undefined;
    function check() {
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        renderAtDeadline((count) => count + 1);
      } else {
        timer = window.setTimeout(check, Math.min(remaining, 2_147_483_647));
      }
    }
    if (deadline > Date.now()) check();
    return () => window.clearTimeout(timer);
  }, [deadline]);

  return deadline <= Date.now();
}
