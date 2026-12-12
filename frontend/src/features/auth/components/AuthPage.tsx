import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import courtyard from '../../../assets/courtyard.jpg';
import { Button, Field, Problem } from '../../../components/ui';
import { Brand } from '../../../layouts/Shell';
import { apiError } from '../../../lib/api';
import { useAuth } from '../../../store/auth';
import { logIn, register } from '../api/session';

type ErrorFields = { name?: string; email?: string; password?: string };
const emailFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const memberRoutes = new Set(['/events', '/bookings', '/admin']);

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const { user } = useAuth();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<ErrorFields>({});
  const [problem, setProblem] = useState('');
  const [pending, setPending] = useState(false);
  const destination: unknown = location.state?.returnTo;
  const action = isRegister ? 'Create account' : 'Log in';

  if (user) {
    return <Navigate to={typeof destination === 'string' && memberRoutes.has(destination) ? destination : '/events'} replace />;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

    setPending(true);
    try {
      const credentials = { email: email.trim(), password };
      if (isRegister) await register({ ...credentials, name: name.trim() });
      else await logIn(credentials);
    } catch (reason) {
      setProblem(apiError(reason, isRegister ? 'Could not create your account. Please try again.' : 'Could not log in. Please try again.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-top container"><Brand /></header>
      <main className="auth-layout container">
        <div className="auth-photo" style={{ backgroundImage: 'linear-gradient(0deg, #171811db, #17181100 65%), url(' + courtyard + ')' }}>
          <p>Good nights<br /><em>start here.</em></p>
        </div>
        <section className="auth-card" aria-labelledby="auth-title">
          <h1 id="auth-title">{isRegister ? 'Create an account' : 'Welcome back'}</h1>
          <p className="lede">{isRegister ? 'Discover events and keep all your tickets in one place.' : 'Log in to find your next event and manage your tickets.'}</p>
          <form className="auth-form" onSubmit={(event) => void submit(event)} noValidate>
            {isRegister && <Field label="Full name" error={errors.name}>
              <input name="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={120}
                required aria-invalid={Boolean(errors.name)} />
            </Field>}
            <Field label="Email address" error={errors.email}>
              <input name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email"
                maxLength={254} required aria-invalid={Boolean(errors.email)} />
            </Field>
            <Field label="Password" error={errors.password} controlId="password-field">
              <span className="password-field">
                <input id="password-field" name="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)}
                  autoComplete={isRegister ? 'new-password' : 'current-password'} required aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'password-field-error' : isRegister ? 'password-hint' : undefined} />
                <Button className="icon-button" tone="quiet" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </Button>
              </span>
            </Field>
            {isRegister && !errors.password && <p className="field-hint" id="password-hint">Use at least 12 characters.</p>}
            {problem && <Problem>{problem}</Problem>}
            <Button type="submit" pending={pending}>{action}<ArrowRight size={18} aria-hidden="true" /></Button>
          </form>
          <p className="auth-switch">
            {isRegister ? 'Already a member? ' : 'New to Afterlight? '}
            <Link to={isRegister ? '/login' : '/register'} state={location.state}>{isRegister ? 'Log in' : 'Create account'}</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
