import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Compass, ShieldAlert, Sparkles } from 'lucide-react';
import { AdminPage } from './features/admin/AdminPage';
import { AuthPage } from './features/auth/components/AuthPage';
import { BookingsPage } from './features/bookings/BookingsPage';
import { EventPage } from './features/events/EventPage';
import { EventsPage } from './features/events/EventsPage';
import { Brand, Shell } from './layouts/Shell';
import { AuthProvider, useAuth } from './store/auth';
import { ToastProvider } from './store/toast';

function Protected() {
  const { user } = useAuth();
  const location = useLocation();
  return user ? <Outlet /> : <Navigate to="/login" state={{ returnTo: location.pathname + location.search }} replace />;
}

function StatusPage({ title, description, forbidden = false }: { title: string; description: string; forbidden?: boolean }) {
  const Icon = forbidden ? ShieldAlert : Compass;
  return <section className="status-page">
    <span className="empty-icon"><Icon size={24} aria-hidden="true" /></span>
    <h1>{title}</h1><p>{description}</p>
    <Link to="/events" className="button button--primary">Explore events</Link>
  </section>;
}

function AdminRoute() {
  return useAuth().user?.role === 'ADMIN'
    ? <AdminPage /> : <StatusPage title="Access denied" description="Only administrators can manage events." forbidden />;
}

function AppRoutes() {
  const { user, initializing } = useAuth();
  if (initializing) return <main className="initializing"><div role="status" aria-label="Restoring session">
    <span className="brand-mark"><Sparkles size={19} aria-hidden="true" /></span>Opening Afterlight…
  </div></main>;
  const missing = <StatusPage title="Page not found" description="The page you're looking for could not be found." />;

  return (
    <Routes>
      <Route index element={<Navigate to="/events" replace />} />
      <Route path="login" element={<AuthPage key="login" mode="login" />} />
      <Route path="register" element={<AuthPage key="register" mode="register" />} />
      <Route element={<Protected />}>
        <Route element={<Shell />}>
          <Route path="events" element={<EventsPage />} />
          <Route path="events/:id" element={<EventPage />} />
          <Route path="bookings" element={<BookingsPage />} />
          <Route path="admin" element={<AdminRoute />} />
        </Route>
      </Route>
      {user
        ? <Route element={<Shell />}><Route path="*" element={missing} /></Route>
        : <Route path="*" element={<><header className="auth-top container"><Brand /></header><main className="container">{missing}</main></>} />}
    </Routes>
  );
}

export default function App() {
  return <BrowserRouter><AuthProvider><ToastProvider><AppRoutes /></ToastProvider></AuthProvider></BrowserRouter>;
}
