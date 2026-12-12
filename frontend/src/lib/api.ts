import axios, { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import type { Session } from '../types/domain';

const apiPrefix = '/api';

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
  pendingRefresh = api.post<Session>('/auth/refresh')
    .then(({ data }) => {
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

type Request = InternalAxiosRequestConfig & { retryOnce?: boolean };

api.interceptors.request.use((config) => {
  const path = config.url ?? '';
  if (config.baseURL !== apiPrefix || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    throw new AxiosError('API requests must stay on the application origin');
  }
  if (session && !path.startsWith('/auth/')) {
    config.headers.set('Authorization', 'Bearer ' + session.accessToken);
  }
  return config;
});

api.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError(error)) throw error;
  const config = error.config as Request | undefined;
  if (!config || !session || error.response?.status !== 401 || config.url?.startsWith('/auth/') || leaving) {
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
