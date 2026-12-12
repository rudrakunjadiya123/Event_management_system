import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { refreshSession, subscribeToSession } from '../lib/api';
import type { User } from '../types/domain';

interface AuthState {
  user: User | null;
  initializing: boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, initializing: true });

  useEffect(() => {
    const unsubscribe = subscribeToSession((session) => {
      setState({ user: session?.user ?? null, initializing: false });
    });
    void refreshSession().catch(() => undefined);
    return unsubscribe;
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const state = useContext(AuthContext);
  if (!state) throw new Error('The authentication provider is missing');
  return state;
}
