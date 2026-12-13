import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AdminPage } from './features/admin/AdminPage';
import { AuthPage } from './features/auth/components/AuthPage';
import { BookingsPage } from './features/bookings/BookingsPage';
import { EventPage } from './features/events/EventPage';
import { EventsPage } from './features/events/EventsPage';
import { Shell } from './layouts/Shell';
import { AuthProvider, useAuth } from './store/auth';
import { ToastProvider } from './store/toast';

function Protected() {
  const { user } = useAuth();
  const location = useLocation();
  return user ? <Outlet /> : <Navigate to="/login" state={{ returnTo: location.pathname }} replace />;
}

function StatusPage({ title, description }: { title: string; description: string }) {
  return <section className="status-page"><h1>{title}</h1><p>{description}</p>
    <Link to="/events" className="button button--primary">Explore events</Link></section>;
}

function AdminRoute() {
  return useAuth().user?.role === 'ADMIN' ? <AdminPage /> : <StatusPage title="Access denied" description="Only administrators can manage events." />;
}

function AppRoutes() {
  const { initializing } = useAuth();
  if (initializing) return <main className="initializing" role="status" aria-label="Restoring session">Opening Afterlight…</main>;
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
      <Route path="*" element={<main>{missing}</main>} />
    </Routes>
  );
}

export default function App() {
  return <BrowserRouter><AuthProvider><ToastProvider><AppRoutes /></ToastProvider></AuthProvider></BrowserRouter>;
}
