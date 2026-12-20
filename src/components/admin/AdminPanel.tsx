'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUIStore, useAuthStore } from '@/store';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SIDEBAR_ITEMS, type AdminSection, Spinner } from './helpers';
import { AdminOverview } from './sections/Overview';
import { AdminProperties } from './sections/Properties';
import { AdminUsers } from './sections/Users';
import { AdminTenants } from './sections/Tenants';
import { AdminOwners } from './sections/Owners';
import { AdminPropertyViews } from './sections/Views';
import { AdminContactQueries } from './sections/Messages';
import { AdminLoginHistory } from './sections/Logins';
import { AdminActivityLogs } from './sections/ActivityLogs';
import { AdminSettings } from './sections/Settings';
import {
  Shield, Menu, LogOut, User as UserIcon, ArrowLeft, Building2, Eye,
} from 'lucide-react';

const SECTION_TITLES: Record<AdminSection, string> = {
  overview: 'Dashboard Overview',
  users: 'All Users',
  tenants: 'Tenants',
  owners: 'Property Owners',
  properties: 'All Properties',
  views: 'Property Views & Activity',
  messages: 'Contact Messages',
  logins: 'Login History',
  activity: 'Activity Logs',
  settings: 'Settings',
};

export function AdminPanel() {
  const { navigate } = useUIStore();
  const { user, isAuthenticated, logout } = useAuthStore();

  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Cross-section focus: open a specific property / owner / tenant detail from another section
  const [focusPropertyId, setFocusPropertyId] = useState<string | null>(null);
  const [focusOwnerId, setFocusOwnerId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const res = await fetch('/api/admin/dashboard');
      if (res.ok) setDashboardData(await res.json());
    } catch { /* silent */ }
    setDashboardLoading(false);
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const handleLogout = async () => {
    logout(); // clears store + server cookies (via store logout)
    navigate('home');
  };

  const goProperty = (propertyId: string) => {
    setFocusPropertyId(propertyId);
    setActiveSection('properties');
  };

  const goOwner = (ownerId: string) => {
    setFocusOwnerId(ownerId);
    setActiveSection('owners');
  };

  if (!isAuthenticated || user?.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md mx-4 p-8 text-center">
          <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Admin Access Required</h2>
          <p className="text-muted-foreground mb-4">
            This section is only accessible to administrators. Please log in with an admin account.
          </p>
          <div className="flex items-center justify-center gap-2">
            <Button onClick={() => navigate('admin-login')}>Admin Login</Button>
            <Button variant="outline" onClick={() => navigate('home')}>Back to Site</Button>
          </div>
        </Card>
      </div>
    );
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'overview':
        return dashboardLoading
          ? <Spinner />
          : <AdminOverview data={dashboardData} onNavigate={setActiveSection} />;
      case 'properties':
        return <AdminProperties onOpenOwner={goOwner} />;
      case 'users':
        return <AdminUsers />;
      case 'tenants':
        return <AdminTenants />;
      case 'owners':
        return <AdminOwners key={focusOwnerId || 'list'} onOpenProperty={goProperty} />;
      case 'views':
        return <AdminPropertyViews onOpenProperty={goProperty} />;
      case 'messages':
        return <AdminContactQueries />;
      case 'logins':
        return <AdminLoginHistory />;
      case 'activity':
        return <AdminActivityLogs onOpenProperty={goProperty} />;
      case 'settings':
        return <AdminSettings />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[250px] shrink-0 border-r border-border bg-card flex-col sticky top-0 h-screen">
        <AdminSidebarContent
          active={activeSection}
          onNavigate={(s) => setActiveSection(s)}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Sidebar (Sheet) */}
      <div className="lg:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-[270px] p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Admin Navigation</SheetTitle>
            </SheetHeader>
            <AdminSidebarContent
              active={activeSection}
              onNavigate={(s) => { setActiveSection(s); setMobileOpen(false); }}
              onLogout={handleLogout}
            />
          </SheetContent>
        </Sheet>
      </div>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        {/* Header */}
        <div className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-20">
          <div className="flex items-center gap-3 px-4 sm:px-6 py-3">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
              <Menu className="w-5 h-5" />
            </Button>
            <div className="flex-1 min-w-0">
              <h1 className="text-lg sm:text-xl font-bold truncate">{SECTION_TITLES[activeSection]}</h1>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <UserIcon className="w-4 h-4" />
              <span className="hidden sm:inline">{user?.name}</span>
            </div>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="text-muted-foreground">
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline ml-1">Logout</span>
            </Button>
          </div>
        </div>

        {/* Content Area */}
        <div className="p-4 sm:p-6 lg:p-8 max-w-[1500px]">
          {renderSection()}
        </div>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sidebar                                                            */
/* ------------------------------------------------------------------ */

function AdminSidebarContent({ active, onNavigate, onLogout }: {
  active: AdminSection;
  onNavigate: (s: AdminSection) => void;
  onLogout: () => void;
}) {
  const { navigate } = useUIStore();

  const iconFor = (key: string) => {
    const item = SIDEBAR_ITEMS.find((i) => i.key === key);
    return item ? item.icon : Building2;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border">
        <h2 className="text-lg font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
          Admin Panel
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">Rental Connect</p>
      </div>
      <ScrollArea className="flex-1 py-2">
        <nav className="space-y-1 px-2">
          {SIDEBAR_ITEMS.map((item) => {
            const isActive = active === item.key;
            const Icon = iconFor(item.key);
            return (
              <button
                key={item.key}
                onClick={() => onNavigate(item.key)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </ScrollArea>
      <div className="border-t border-border p-2 space-y-1">
        <button
          onClick={() => navigate('home')}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          Back to Site
        </button>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Logout
        </button>
      </div>
    </div>
  );
}
