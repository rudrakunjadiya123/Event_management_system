import axios, { AxiosError, AxiosHeaders, CanceledError, type InternalAxiosRequestConfig } from 'axios';
import type { Session } from '../types/domain';

const apiPrefix = '/api';
const publicAuthPaths = new Set(['/auth/register', '/auth/login', '/auth/refresh', '/auth/logout']);

export const api = axios.create({
  baseURL: apiPrefix,
  withCredentials: true,
  allowAbsoluteUrls: false,
  timeout: 15_000,
});

let session: Session | null = null;
let pendingRefresh: Promise<Session> | null = null;
let leaving = false;
const listeners = new Set<(value: Session | null) => void>();

export function setSession(value: Session | null) {
  session = value;
  listeners.forEach((listener) => listener(value));
}

export function subscribeToSession(listener: (value: Session | null) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export async function logout() {
  leaving = true;
  try {
    // If a refresh rotated the cookie, revoke the replacement on sign-out.
    await pendingRefresh?.catch(() => undefined);
    await api.post('/auth/logout');
    setSession(null);
  } finally {
    leaving = false;
  }
}

export function refreshSession(): Promise<Session> {
  if (leaving) return Promise.reject(new Error('Sign-out in progress'));
  if (pendingRefresh) return pendingRefresh;
  const currentAccount = session?.user.id;
  pendingRefresh = api.post<Session>('/auth/refresh')
    .then(({ data }) => {
      // Another tab can replace the cookie while this tab still has an access token.
      if (currentAccount && data.user.id !== currentAccount) throw new Error('The account changed. Please log in again.');
      setSession(data);
      return data;
    })
    .catch((error: unknown) => {
      setSession(null);
      throw error;
    })
    .finally(() => { pendingRefresh = null; });
  return pendingRefresh;
}

type Request = InternalAxiosRequestConfig & { retryOnce?: boolean; accountId?: string };

api.interceptors.request.use((config: Request) => {
  const path = config.url ?? '';
  if (config.baseURL !== apiPrefix || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    throw new AxiosError('API requests must stay on the application origin');
  }
  if (session && !publicAuthPaths.has(path.split('?')[0])) {
    config.headers.set('Authorization', 'Bearer ' + session.accessToken);
    config.accountId = session.user.id;
  }
  return config;
});

api.interceptors.response.use((response) => {
  const { accountId } = response.config as Request;
  if (accountId && accountId !== session?.user.id) throw new CanceledError('The session changed');
  return response;
}, async (error: unknown) => {
  if (!axios.isAxiosError(error)) throw error;
  const config = error.config as Request | undefined;
  const path = config?.url?.split('?')[0] ?? '';
  if (!config || !session || config.accountId !== session.user.id || error.response?.status !== 401 || publicAuthPaths.has(path) || leaving) {
    throw error;
  }
  const requestToken = AxiosHeaders.from(config.headers).get('Authorization');
  if (config.retryOnce) {
    if (requestToken === 'Bearer ' + session.accessToken) setSession(null);
    throw error;
  }
  config.retryOnce = true;
  // A late 401 can belong to a request issued before an already completed refresh.
  if (requestToken === 'Bearer ' + session.accessToken) {
    try {
      await refreshSession();
    } catch {
      throw error;
    }
  }
  if (session?.user.id !== config.accountId) throw error;
  return api.request(config);
});

interface ApiIssue {
  error?: { code?: string; message?: string };
}

export function apiError(error: unknown, fallback: string) {
  if (!axios.isAxiosError<ApiIssue>(error)) return fallback;
  const issue = error.response?.data?.error;
  return issue?.message ?? fallback;
}

export function isConflict(error: unknown) {
  return axios.isAxiosError(error) && [404, 409].includes(error.response?.status ?? 0);
}
