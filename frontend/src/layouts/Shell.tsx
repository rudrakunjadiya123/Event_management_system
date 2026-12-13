import { Compass, LogOut, Menu, Sparkles, Ticket, Wrench, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { IconButton, Problem } from '../components/ui';
import { apiError, logout } from '../lib/api';
import { useAuth } from '../store/auth';

export function Brand({ onNavigate }: { onNavigate?: () => void } = {}) {
  return (
    <Link to="/" className="brand" aria-label="Afterlight home" onClick={onNavigate}>
      <span className="brand-mark"><Sparkles size={19} strokeWidth={2} aria-hidden="true" /></span>
      <span>Afterlight</span>
    </Link>
  );
}

export function Shell() {
  const { user } = useAuth();
  const { pathname, hash } = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const expanded = openedOn === pathname;
  const navId = useId();
  const menu = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (!expanded) return;
    nav.current?.querySelector('a')?.focus();
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      setOpenedOn(null);
      menu.current?.focus();
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [expanded]);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    if (!hash) document.scrollingElement?.scrollTo?.(0, 0);
    if (document.activeElement === document.body || nav.current?.contains(document.activeElement)) {
      main.current?.focus({ preventScroll: true });
    }
  }, [pathname, hash]);

  function closeMenu() {
    setOpenedOn(null);
  }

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
          <Brand onNavigate={closeMenu} />
          <nav id={navId} ref={nav} className="main-nav" data-expanded={expanded} aria-label="Main navigation">
            <NavLink to="/events" onClick={closeMenu}><Compass size={18} aria-hidden="true" />Explore</NavLink>
            <NavLink to="/bookings" onClick={closeMenu}><Ticket size={18} aria-hidden="true" />My Bookings</NavLink>
            {user?.role === 'ADMIN' && <NavLink to="/admin" onClick={closeMenu}><Wrench size={17} aria-hidden="true" />Admin</NavLink>}
          </nav>
          {user && <div className="account-nav">
            <span className="avatar" aria-hidden="true">{user.name.trim().slice(0, 1).toUpperCase()}</span>
            <span className="account-name">{user.name}</span>
            <IconButton className="sign-out" aria-label="Sign out" title="Sign out" pending={pending} onClick={() => void signOut()}>
              {!pending && <LogOut size={19} aria-hidden="true" />}
            </IconButton>
            <IconButton ref={menu} className="menu-toggle" aria-label={expanded ? 'Close menu' : 'Open menu'}
              aria-expanded={expanded} aria-controls={navId} onClick={() => setOpenedOn(expanded ? null : pathname)}>
              {expanded ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
            </IconButton>
          </div>}
        </div>
      </header>
      <main ref={main} id="main-content" className="container main-content" tabIndex={-1}>
        {error && <Problem>{error}</Problem>}
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container"><span className="footer-brand">Afterlight</span><Link to="/events">Explore events</Link></div>
      </footer>
    </>
  );
}
