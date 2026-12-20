'use client';

import { useState, useEffect } from 'react';
import { useTheme } from 'next-themes';
import {
  Sun,
  Moon,
  Menu,
  X,
  Home,
  Building2,
  MapPin,
  PlusCircle,
  Info,
  Phone,
  LogIn,
  UserPlus,
  LayoutDashboard,
  LogOut,
  Heart,
  Shield,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUIStore, useAuthStore } from '@/store';
import { cn } from '@/lib/utils';

const NAV_LABELS = ['Home', 'Browse Properties', 'Cities', 'About', 'Contact'] as const;

function NavbarSkeleton() {
  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-md border-b border-border shadow-sm">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Desktop skeleton */}
        <div className="hidden md:flex items-center justify-between h-16 w-full">
          <div className="shrink-0 w-[180px]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-muted" />
              <span className="text-lg font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent whitespace-nowrap">
                Rental Connect
              </span>
            </div>
          </div>
          <nav className="flex-1 flex items-center justify-center gap-1">
            {NAV_LABELS.map((label) => (
              <div key={label} className="px-3.5 py-2 rounded-lg text-sm font-medium text-muted-foreground whitespace-nowrap">
                {label}
              </div>
            ))}
          </nav>
          <div className="shrink-0 w-[180px] flex items-center justify-end gap-2">
            <div className="w-9 h-9 rounded-full bg-muted" />
            <div className="w-[70px] h-8 rounded-md bg-muted" />
            <div className="w-[80px] h-8 rounded-md bg-muted" />
          </div>
        </div>
        {/* Mobile skeleton */}
        <div className="flex md:hidden items-center justify-between h-14 w-full">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-muted" />
            <span className="text-base font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent whitespace-nowrap">
              Rental Connect
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-9 h-9 rounded-full bg-muted" />
            <div className="w-9 h-9 rounded-md bg-muted" />
          </div>
        </div>
      </div>
    </header>
  );
}

export function Navbar() {
  const [mounted, setMounted] = useState(false);
  const { setTheme, resolvedTheme } = useTheme();
  const { currentPage, navigate, mobileMenuOpen, setMobileMenuOpen } = useUIStore();
  const { user, isAuthenticated, logout } = useAuthStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  const navItems = [
    { label: 'Home', icon: Home, page: 'home' },
    { label: 'Browse Properties', icon: Building2, page: 'properties' },
    { label: 'Cities', icon: MapPin, page: 'cities' },
    { label: 'About', icon: Info, page: 'about' },
    { label: 'Contact', icon: Phone, page: 'contact' },
  ];

  const isActive = (page: string) =>
    page === 'home'
      ? currentPage === 'home'
      : page === 'properties'
        ? currentPage === 'properties' || currentPage === 'property' || currentPage === 'city'
        : currentPage === page;

  // Render matching skeleton during SSR to prevent hydration mismatch
  // (browser extensions like LastPass inject fdprocessedid, Zustand rehydration
  //  timing differs server vs client, theme is unknown on server)
  if (!mounted) {
    return <NavbarSkeleton />;
  }

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-md border-b border-border shadow-sm">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Desktop (md+): 3-zone flex */}
        <div className="hidden md:flex items-center justify-between h-16 w-full">
          {/* Zone 1 — Logo */}
          <div className="shrink-0 w-[180px]">
            <button
              onClick={() => navigate('home')}
              className="flex items-center gap-2.5"
            >
              <img
                src="/logo.png"
                alt="Rental Connect"
                className="w-9 h-9 rounded-lg object-cover shrink-0"
                draggable={false}
              />
              <span className="text-lg font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent whitespace-nowrap">
                Rental Connect
              </span>
            </button>
          </div>

          {/* Zone 2 — Centered nav links */}
          <nav className="flex-1 flex items-center justify-center gap-1">
            {navItems.map((item) => (
              <button
                key={item.page}
                onClick={() => navigate(item.page)}
                className={cn(
                  'px-3.5 py-2 rounded-lg text-sm font-medium transition-all duration-200 whitespace-nowrap',
                  isActive(item.page)
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                )}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3 — Right-side actions */}
          <div className="shrink-0 w-[180px] flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              className="rounded-full"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>

            {isAuthenticated && user ? (
              <>
                {user.role === 'tenant' && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('favorites')}>
                    <Heart className="w-4 h-4 mr-1.5" />
                    <span className="hidden lg:inline">Favorites</span>
                  </Button>
                )}
                {user.role === 'owner' && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('dashboard')}>
                    <LayoutDashboard className="w-4 h-4 mr-1.5" />
                    <span className="hidden lg:inline">Dashboard</span>
                  </Button>
                )}
                {user.role === 'admin' && (
                  <Button variant="ghost" size="sm" onClick={() => navigate('admin')}>
                    <Shield className="w-4 h-4 mr-1.5" />
                    <span className="hidden lg:inline">Admin</span>
                  </Button>
                )}
                {user.role === 'owner' && (
                  <Button size="sm" onClick={() => navigate('post-property')} className="bg-primary hover:bg-primary/90">
                    <PlusCircle className="w-4 h-4 mr-1.5" />
                    <span className="hidden xl:inline">Post Property</span>
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={logout}>
                  <LogOut className="w-4 h-4 mr-1.5" />
                  <span className="hidden lg:inline">Logout</span>
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate('login')}>
                  <LogIn className="w-4 h-4 mr-1.5" />
                  <span className="hidden lg:inline">Login</span>
                </Button>
                <Button size="sm" onClick={() => navigate('register')} className="bg-primary hover:bg-primary/90">
                  <UserPlus className="w-4 h-4 mr-1.5" />
                  <span className="hidden lg:inline">Register</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Mobile (< md): Logo + hamburger */}
        <div className="flex md:hidden items-center justify-between h-14 w-full">
          <button onClick={() => navigate('home')} className="flex items-center gap-2 shrink-0">
            <img src="/logo.png" alt="Rental Connect" className="w-8 h-8 rounded-lg object-cover shrink-0" draggable={false} />
            <span className="text-base font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent whitespace-nowrap">
              Rental Connect
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              className="rounded-full h-9 w-9"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="h-9 w-9"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border bg-background shadow-lg mobile-menu-enter" style={{ maxHeight: 'calc(100vh - 56px)', overflowY: 'auto' }}>
          <div className="max-w-[1400px] mx-auto px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.page}
                onClick={() => navigate(item.page)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  isActive(item.page)
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-accent'
                )}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            ))}

            {isAuthenticated && user && (
              <>
                {user.role === 'tenant' && (
                  <button
                    onClick={() => navigate('favorites')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-accent"
                  >
                    <Heart className="w-4 h-4 shrink-0" /> Favorites
                  </button>
                )}
                {user.role === 'owner' && (
                  <button
                    onClick={() => navigate('dashboard')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-accent"
                  >
                    <LayoutDashboard className="w-4 h-4 shrink-0" /> Dashboard
                  </button>
                )}
                {user.role === 'admin' && (
                  <button
                    onClick={() => navigate('admin')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-accent"
                  >
                    <Shield className="w-4 h-4 shrink-0" /> Admin
                  </button>
                )}
                {user.role === 'owner' && (
                  <button
                    onClick={() => navigate('post-property')}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-primary font-medium"
                  >
                    <PlusCircle className="w-4 h-4 shrink-0" /> Post Property
                  </button>
                )}
                <div className="pt-2 border-t border-border/50">
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-accent"
                  >
                    <LogOut className="w-4 h-4 shrink-0" /> Logout
                  </button>
                </div>
              </>
            )}

            {!isAuthenticated && (
              <div className="pt-3 border-t border-border/50 flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => navigate('login')}>
                  Login
                </Button>
                <Button className="flex-1 bg-primary hover:bg-primary/90" onClick={() => navigate('register')}>
                  Register
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}