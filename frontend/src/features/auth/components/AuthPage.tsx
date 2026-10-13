import { isAxiosError } from 'axios';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button, Field, IconButton, Input, Problem } from '../../../components/ui';
import { Brand } from '../../../layouts/Shell';
import { apiError } from '../../../lib/api';
import { useAuth } from '../../../store/auth';
import { demoLogIn, logIn, register } from '../api/session';
import '../auth.css';

type ErrorFields = { name?: string; email?: string; password?: string };
type ValidationIssue = { error?: { code?: string; fields?: Partial<Record<keyof ErrorFields, string[]>> } };
const emailFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const memberRoutes = new Set(['/events', '/bookings', '/admin']);
const eventRoute = /^\/events\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

function authenticatedDestination(candidate: unknown) {
  if (typeof candidate !== 'string' || !candidate.startsWith('/') || candidate.includes('\\')) return '/events';
  const pathname = candidate.split(/[?#]/, 1)[0];
  if (!memberRoutes.has(pathname) && !eventRoute.test(pathname)) return '/events';
  return candidate.split('#', 1)[0];
}

function authFieldErrors(reason: unknown, isRegister: boolean): ErrorFields {
  const errors: ErrorFields = {};
  if (!isAxiosError<ValidationIssue>(reason) || reason.response?.status !== 400) return errors;
  const issue = reason.response.data?.error;
  if (issue?.code !== 'INVALID_INPUT') return errors;

  const fields = isRegister ? ['name', 'email', 'password'] as const : ['email', 'password'] as const;
  for (const field of fields) {
    const messages = issue.fields?.[field];
    if (Array.isArray(messages) && typeof messages[0] === 'string' && messages[0]) errors[field] = messages[0];
  }
  return errors;
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const { user } = useAuth();
  const location = useLocation();
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const submitting = useRef(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<ErrorFields>({});
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);
  const [pendingDemo, setPendingDemo] = useState<'USER' | 'ADMIN' | null>(null);
  const action = isRegister ? 'Create account' : 'Log in';

  useEffect(() => {
    const first = Object.keys(errors)[0];
    if (pending || !first) return;
    // API errors arrive while form inputs are disabled. Focus after they are enabled again.
    const field = form.current?.elements.namedItem(first);
    if (field instanceof HTMLInputElement) field.focus();
  }, [errors, pending]);

  if (user) {
    return <Navigate to={authenticatedDestination(location.state?.returnTo)} replace />;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setProblem('');
    const nextErrors: ErrorFields = {};
    if (isRegister && !name.trim()) nextErrors.name = 'Enter your full name.';
    if (!email.trim()) nextErrors.email = 'Enter your email address.';
    else if (!emailFormat.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Enter your password.';
    else if (isRegister && password.length < 12) nextErrors.password = 'Use at least 12 characters.';
    else if (new TextEncoder().encode(password).length > 72) nextErrors.password = 'Your password is too long.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    submitting.current = true;
    setPending(true);
    try {
      const credentials = { email: email.trim(), password };
      if (isRegister) await register({ ...credentials, name: name.trim() });
      else await logIn(credentials);
    } catch (reason) {
      const fieldErrors = authFieldErrors(reason, isRegister);
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      else setProblem(apiError(reason, isRegister ? 'Could not create your account. Please try again.' : 'Could not log in. Please try again.'));
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  async function runDemo(role: 'USER' | 'ADMIN') {
    if (submitting.current) return;
    setProblem('');
    setErrors({});
    submitting.current = true;
    setPending(true);
    setPendingDemo(role);
    try {
      await demoLogIn(role);
    } catch (reason) {
      setProblem(apiError(reason, 'Could not log in. Please try again.'));
    } finally {
      submitting.current = false;
      setPending(false);
      setPendingDemo(null);
    }
  }

  const nameId = formId + '-name';
  const emailId = formId + '-email';
  const passwordId = formId + '-password';
  const passwordHintId = passwordId + '-hint';

  return (
    <div className="afterlight-auth">
      <a href="#auth-main" className="skip-link">Skip to content</a>
      <header className="container afterlight-auth-header"><Brand /></header>
      <main id="auth-main" className="container afterlight-auth-layout" tabIndex={-1}>
        <div className="afterlight-auth-photo" aria-hidden="true" />
        <section className="afterlight-auth-panel" aria-labelledby={formId + '-title'}>
          <div className="afterlight-auth-content">
            <h1 id={formId + '-title'}>{isRegister ? 'Create an account' : 'Welcome back'}</h1>
            <p className="afterlight-auth-intro">{isRegister ? 'Find events you love and keep your tickets together.' : 'Log in to explore events and manage your tickets.'}</p>
            <form ref={form} className="afterlight-auth-form" onSubmit={(event) => void submit(event)} noValidate>
              {isRegister && <Field label="Full name" error={errors.name} controlId={nameId}>
                <Input id={nameId} name="name" value={name} onChange={(event) => setName(event.target.value)}
                  autoComplete="name" maxLength={100} required disabled={pending} aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? nameId + '-error' : undefined} />
              </Field>}
              <Field label="Email address" error={errors.email} controlId={emailId}>
                <Input id={emailId} name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email" maxLength={254} required disabled={pending} aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? emailId + '-error' : undefined} />
              </Field>
              <Field label="Password" error={errors.password} controlId={passwordId}>
                <div className="afterlight-password">
                  <Input id={passwordId} name="password" type={showPassword ? 'text' : 'password'} value={password}
                    onChange={(event) => setPassword(event.target.value)} autoComplete={isRegister ? 'new-password' : 'current-password'}
                    required disabled={pending} aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? passwordId + '-error' : isRegister ? passwordHintId : undefined} />
                  <IconButton tone="quiet" aria-controls={passwordId} aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((visible) => !visible)}>
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </IconButton>
                </div>
                {isRegister && !errors.password && <p className="afterlight-auth-hint" id={passwordHintId}>Use at least 12 characters.</p>}
              </Field>
              {problem && <Problem>{problem}</Problem>}
              <Button type="submit" pending={pending && !pendingDemo}>{action}{(!pending || pendingDemo) && <ArrowRight size={18} aria-hidden="true" />}</Button>
            </form>
            {!isRegister && (
              <div className="afterlight-auth-demo">
                <p className="afterlight-auth-demo-label">Instant demo access</p>
                <div className="afterlight-auth-demo-actions">
                  <Button tone="secondary" pending={pendingDemo === 'USER'} disabled={pending} onClick={() => void runDemo('USER')}>
                    User demo
                  </Button>
                  <Button tone="secondary" pending={pendingDemo === 'ADMIN'} disabled={pending} onClick={() => void runDemo('ADMIN')}>
                    Admin demo
                  </Button>
                </div>
              </div>
            )}
            <p className="afterlight-auth-switch">
              {isRegister ? 'Already a member? ' : 'New to Afterlight? '}
              <Link to={isRegister ? '/login' : '/register'} state={location.state}>{isRegister ? 'Log in' : 'Create account'}</Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
