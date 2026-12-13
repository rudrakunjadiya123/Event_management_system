import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Button, Field, IconButton, Input, Problem } from '../../../components/ui';
import { Brand } from '../../../layouts/Shell';
import { apiError } from '../../../lib/api';
import { useAuth } from '../../../store/auth';
import { logIn, register } from '../api/session';
import '../auth.css';

type ErrorFields = { name?: string; email?: string; password?: string };
const emailFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const memberRoutes = new Set(['/events', '/bookings', '/admin']);
const eventRoute = /^\/events\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

function authenticatedDestination(candidate: unknown) {
  if (typeof candidate !== 'string' || !candidate.startsWith('/') || candidate.includes('\\')) return '/events';
  const pathname = candidate.split(/[?#]/, 1)[0];
  if (!memberRoutes.has(pathname) && !eventRoute.test(pathname)) return '/events';
  return candidate.split('#', 1)[0];
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const { user } = useAuth();
  const location = useLocation();
  const formId = useId();
  const submitting = useRef(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<ErrorFields>({});
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);
  const action = isRegister ? 'Create account' : 'Log in';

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
    if (Object.keys(nextErrors).length) {
      event.currentTarget.querySelector<HTMLInputElement>('[name=' + Object.keys(nextErrors)[0] + ']')?.focus();
      return;
    }

    submitting.current = true;
    setPending(true);
    try {
      const credentials = { email: email.trim(), password };
      if (isRegister) await register({ ...credentials, name: name.trim() });
      else await logIn(credentials);
    } catch (reason) {
      setProblem(apiError(reason, isRegister ? 'Could not create your account. Please try again.' : 'Could not log in. Please try again.'));
    } finally {
      submitting.current = false;
      setPending(false);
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
            <form className="afterlight-auth-form" onSubmit={(event) => void submit(event)} noValidate>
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
              <Button type="submit" pending={pending}>{action}{!pending && <ArrowRight size={18} aria-hidden="true" />}</Button>
            </form>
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
