import { Asterisk, Compass, LogOut, Ticket, Wrench } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Button, Problem } from '../components/ui';
import { apiError, logout } from '../lib/api';
import { useAuth } from '../store/auth';

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Afterlight home">
      <span className="brand-mark"><Asterisk size={21} strokeWidth={2.1} aria-hidden="true" /></span>
      <span>Afterlight</span>
    </Link>
  );
}

export function Shell() {
  const { user } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function signOut() {
    setError('');
    setPending(true);
    try {
      await logout();
    } catch (reason) {
      setError(apiError(reason, 'Could not sign out. Please try again.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <header className="site-header">
        <div className="site-nav container">
          <Brand />
          <nav className="main-nav" aria-label="Main navigation">
            <NavLink to="/events"><Compass size={17} aria-hidden="true" />Explore</NavLink>
            <NavLink to="/bookings"><Ticket size={17} aria-hidden="true" />My Bookings</NavLink>
            {user?.role === 'ADMIN' && <NavLink to="/admin"><Wrench size={16} aria-hidden="true" />Admin</NavLink>}
          </nav>
          {user && <div className="account-nav">
            <span className="avatar" aria-hidden="true">{user.name.trim().slice(0, 1).toUpperCase()}</span>
            <span className="account-name">{user.name}</span>
            <Button tone="quiet" className="icon-button sign-out" aria-label="Sign out" title="Sign out" pending={pending} onClick={() => void signOut()}>
              {!pending && <LogOut size={19} aria-hidden="true" />}
            </Button>
          </div>}
        </div>
      </header>
      <main id="main-content" className="container main-content" tabIndex={-1}>
        {error && <Problem>{error}</Problem>}
        <Outlet />
      </main>
      <footer className="site-footer"><div className="container"><span>Afterlight</span><Link to="/events">Explore events</Link></div></footer>
    </>
  );
}
