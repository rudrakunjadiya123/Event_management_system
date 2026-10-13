import { api, setSession } from '../../../lib/api';
import type { Session } from '../../../types/domain';

interface LoginInput { email: string; password: string }
type RegisterInput = LoginInput & { name: string };

export async function logIn(input: LoginInput) {
  const { data } = await api.post<Session>('/auth/login', input);
  setSession(data);
}

export async function register(input: RegisterInput) {
  const { data } = await api.post<Session>('/auth/register', input);
  setSession(data);
}

export async function demoLogIn(role: 'USER' | 'ADMIN') {
  const { data } = await api.post<Session>('/auth/demo', { role });
  setSession(data);
}
