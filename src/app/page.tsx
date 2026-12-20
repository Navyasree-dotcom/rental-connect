'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore, useAuthStore, useFavoritesStore } from '@/store';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import HomePage from '@/components/pages/HomePage';
import PropertiesPage from '@/components/pages/PropertiesPage';
import PropertyDetailPage from '@/components/pages/PropertyDetailPage';
import { LoginPage, RegisterPage, AdminLoginPage } from '@/components/pages/AuthPages';
import { OwnerDashboard, FavoritesPage } from '@/components/pages/DashboardPages';
import { AdminPanel } from '@/components/admin/AdminPanel';
import { CityPage, CitiesListPage, AboutPage, ContactPage } from '@/components/pages/StaticPages';
import { PostPropertyPage } from '@/components/pages/PostPropertyPage';
import EditPropertyPage from '@/components/pages/EditPropertyPage';
import { apiFetch } from '@/lib/api';

const FOOTER_PAGES = new Set(['home', 'contact']);

function AppRouter() {
  const { currentPage, selectedPropertyId } = useUIStore();
  const { isAuthenticated, user } = useAuthStore();
  const favStore = useFavoritesStore();

  // Session re-validation: on every load/refresh the client compares its
  // persisted login state against the SIGNED session cookie and the database
  // (via /api/auth/me). Stale or tampered client state is logged out, so a
  // user can never keep a dashboard that no longer matches their verified
  // server-side role (covers back-navigation and manual re-entry too).
  useEffect(() => {
    // apiFetch attaches the persisted Bearer token, so the session check also
    // works when the browser blocks cookie storage (embedded preview iframe)
    apiFetch('/api/auth/me')
      .then(async (r) => (r.ok ? r.json() : { authenticated: false }))
      .then((me: { authenticated: boolean; userId?: string; role?: string }) => {
        const { isAuthenticated, user, logout } = useAuthStore.getState();
        if (!me.authenticated) {
          // Cookie missing/expired/revoked — clear any stale client session
          if (isAuthenticated) logout();
        } else if (isAuthenticated && user && (user.id !== me.userId || user.role !== me.role)) {
          // Client state disagrees with the verified server session
          logout();
        }
      })
      .catch(() => { /* network hiccup — keep current state */ });
  }, []);

  useEffect(() => {
    if (isAuthenticated && user?.role === 'tenant' && user.id) {
      apiFetch(`/api/favorites?userId=${user.id}`)
        .then(r => r.json())
        .then((list) => {
          // GET /api/favorites returns the saved property objects — store
          // their ids so heart states and the favorites page work after a
          // refresh (session-scoped: the server ignores the userId param).
          if (Array.isArray(list)) favStore.setFavorites(list.map((p: { id: string }) => p.id));
        })
        .catch(() => {});
    }
  }, [isAuthenticated, user?.id, favStore]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage, selectedPropertyId]);

  // Use currentPage as the key for AnimatePresence
  const pageContent = (() => {
    switch (currentPage) {
      case 'home':
        return <HomePage />;
      case 'properties':
        return <PropertiesPage />;
      case 'property':
        return <PropertyDetailPage />;
      case 'login':
        return <LoginPage />;
      case 'register':
        return <RegisterPage />;
      case 'admin-login':
        return <AdminLoginPage />;
      case 'dashboard':
        return <OwnerDashboard />;
      case 'admin':
        return <AdminPanel />;
      case 'favorites':
        return <FavoritesPage />;
      case 'cities':
        return <CitiesListPage />;
      case 'city':
        return <CityPage cityName={selectedPropertyId || ''} />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return <ContactPage />;
      case 'post-property':
        return <PostPropertyPage />;
      case 'edit-property':
        return <EditPropertyPage propertyId={selectedPropertyId || ''} />;
      default:
        return <HomePage />;
    }
  })();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={currentPage}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
      >
        {pageContent}
      </motion.div>
    </AnimatePresence>
  );
}

export default function Page() {
  const { currentPage } = useUIStore();
  const showFooter = FOOTER_PAGES.has(currentPage);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <AppRouter />
      </main>
      {showFooter && <Footer />}
    </div>
  );
}