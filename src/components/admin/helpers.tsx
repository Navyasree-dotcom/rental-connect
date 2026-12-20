'use client';

import type { ActivityEventItem } from '@/types';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Eye, PlusCircle, Edit, MessageSquare, Heart, Star, Activity, UserPlus, LogIn, Ban, CheckCircle2, XCircle, Settings2, Trash2, DatabaseBackup, ShieldCheck } from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Sidebar structure — 11 sections                                    */
/* ------------------------------------------------------------------ */

export const SIDEBAR_ITEMS = [
  { key: 'overview', label: 'Dashboard Overview', icon: Activity },
  { key: 'users', label: 'All Users', icon: ShieldCheck },
  { key: 'tenants', label: 'Tenants', icon: ShieldCheck },
  { key: 'owners', label: 'Property Owners', icon: ShieldCheck },
  { key: 'properties', label: 'All Properties', icon: ShieldCheck },
  { key: 'views', label: 'Property Views & Activity', icon: Eye },
  { key: 'messages', label: 'Contact Messages', icon: MessageSquare },
  { key: 'logins', label: 'Login History', icon: LogIn },
  { key: 'activity', label: 'Activity Logs', icon: Activity },
  { key: 'settings', label: 'Settings', icon: Settings2 },
] as const;

export type AdminSection = (typeof SIDEBAR_ITEMS)[number]['key'];

/* ------------------------------------------------------------------ */
/*  Badges                                                             */
/* ------------------------------------------------------------------ */

export function QueryStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    new: { label: 'New', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
    in_progress: { label: 'In Progress', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
    resolved: { label: 'Resolved', cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
    closed: { label: 'Closed', cls: 'bg-gray-100 text-gray-600 dark:bg-gray-800/40 dark:text-gray-400' },
  };
  const info = map[status] || map.new;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${info.cls}`}>{info.label}</span>;
}

export function ListingStatusBadge({ listingStatus, reason }: { listingStatus?: string; reason?: string | null }) {
  const map: Record<string, { label: string; cls: string }> = {
    approved: { label: 'Approved', cls: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
    pending: { label: 'Pending', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
    rejected: { label: 'Rejected', cls: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' },
  };
  const info = map[listingStatus || 'approved'] || map.approved;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${info.cls}`}
      title={listingStatus === 'rejected' && reason ? `Reason: ${reason}` : undefined}
    >
      {info.label}
    </span>
  );
}

export function AccountStatusBadge({ status }: { status?: string }) {
  const active = (status || 'active') === 'active';
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
        active
          ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
          : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
      }`}
    >
      {active ? 'Active' : 'Deactivated'}
    </span>
  );
}

export function RoleBadge({ role }: { role: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    admin: { label: 'Admin', cls: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
    owner: { label: 'Owner', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
    tenant: { label: 'Tenant', cls: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300' },
  };
  const info = map[role] || { label: role, cls: 'bg-muted text-muted-foreground' };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${info.cls}`}>{info.label}</span>;
}

/* ------------------------------------------------------------------ */
/*  Activity feed helpers                                              */
/* ------------------------------------------------------------------ */

export function ActivityIcon({ type, className }: { type: string; className?: string }) {
  const cls = className || 'w-4 h-4';
  switch (type) {
    case 'property_view': return <Eye className={`${cls} text-blue-500`} />;
    case 'property_created': return <PlusCircle className={`${cls} text-green-500`} />;
    case 'property_updated': return <Edit className={`${cls} text-amber-500`} />;
    case 'property_deleted': return <Trash2 className={`${cls} text-red-500`} />;
    case 'property_approved': return <CheckCircle2 className={`${cls} text-green-600`} />;
    case 'property_rejected': return <XCircle className={`${cls} text-red-600`} />;
    case 'admin_property_edited': return <Edit className={`${cls} text-orange-500`} />;
    case 'admin_property_status_changed': return <CheckCircle2 className={`${cls} text-teal-500`} />;
    case 'admin_property_deleted': return <Trash2 className={`${cls} text-red-500`} />;
    case 'admin_user_updated': return <Ban className={`${cls} text-orange-500`} />;
    case 'admin_settings_updated': return <Settings2 className={`${cls} text-slate-500`} />;
    case 'admin_data_purge': return <DatabaseBackup className={`${cls} text-slate-500`} />;
    case 'user_registered': return <UserPlus className={`${cls} text-emerald-500`} />;
    case 'user_login': return <LogIn className={`${cls} text-indigo-500`} />;
    case 'contact_query': return <MessageSquare className={`${cls} text-purple-500`} />;
    case 'favorite_added': return <Heart className={`${cls} text-rose-500`} />;
    case 'rating_added': return <Star className={`${cls} text-yellow-500`} />;
    default: return <Activity className={`${cls} text-muted-foreground`} />;
  }
}

export function activityDescription(ev: ActivityEventItem): string {
  const meta = (() => {
    try { return JSON.parse(ev.metadata || '{}'); } catch { return {}; }
  })();
  const userName = ev.user?.name || meta.name || 'Someone';
  const propTitle = ev.property?.title || meta.title;

  switch (ev.type) {
    case 'property_view': return propTitle ? `${userName} viewed "${propTitle}"` : `${userName} viewed a property`;
    case 'property_created': return propTitle ? `${userName} added a new property "${propTitle}"` : `${userName} added a property`;
    case 'property_updated': return propTitle ? `${userName} updated "${propTitle}"` : `${userName} updated a property`;
    case 'property_deleted': return propTitle ? `${userName} deleted "${propTitle}"` : `${userName} deleted a property`;
    case 'property_approved': return `Admin approved listing "${propTitle}"`;
    case 'property_rejected': return `Admin rejected listing "${propTitle}"${meta.rejectionReason ? ` (${meta.rejectionReason})` : ''}`;
    case 'admin_property_edited': return `Admin edited "${propTitle}" (${(meta.updatedFields || []).join(', ')})`;
    case 'admin_property_status_changed': return `Admin changed availability of "${propTitle}" from ${meta.from} to ${meta.to}`;
    case 'admin_property_deleted': return `Admin removed "${meta.title || propTitle}"`;
    case 'admin_user_updated': {
      const changes = meta.changes || {};
      const parts = Object.entries(changes).map(([k, v]) => `${k}: ${v}`);
      return `Admin updated ${meta.targetUserName || meta.targetEmail || 'a user'}${parts.length ? ` (${parts.join(', ')})` : ''}`;
    }
    case 'admin_settings_updated': return `Admin updated platform settings`;
    case 'admin_data_purge': return `Admin purged ${meta.viewsDeleted || 0} old view records (retention ${meta.retentionDays} days)`;
    case 'user_registered': return `${meta.role ? (meta.role === 'owner' ? 'Property owner' : 'Tenant') : 'User'} ${userName} registered`;
    case 'user_login': return `${meta.role === 'owner' ? 'Owner' : meta.role === 'tenant' ? 'Tenant' : meta.role === 'admin' ? 'Admin' : 'User'} ${userName} logged in`;
    case 'contact_query': return propTitle ? `${userName} sent an enquiry about "${propTitle}"` : `${userName} sent a contact message`;
    case 'favorite_added': return propTitle ? `${userName} favorited "${propTitle}"` : `${userName} added a favorite`;
    case 'rating_added': return propTitle ? `${userName} rated "${propTitle}"` : `${userName} added a rating`;
    default: return `${userName} performed an action`;
  }
}

export const ACTIVITY_TYPES = [
  { value: 'user_registered', label: 'New Registration' },
  { value: 'user_login', label: 'User Login' },
  { value: 'property_created', label: 'Property Added' },
  { value: 'property_updated', label: 'Property Updated' },
  { value: 'property_deleted', label: 'Property Deleted' },
  { value: 'property_view', label: 'Property Viewed' },
  { value: 'property_approved', label: 'Listing Approved' },
  { value: 'property_rejected', label: 'Listing Rejected' },
  { value: 'admin_property_edited', label: 'Admin Edited Property' },
  { value: 'admin_user_updated', label: 'Admin Updated User' },
  { value: 'contact_query', label: 'New Enquiry' },
  { value: 'favorite_added', label: 'Favorite Added' },
  { value: 'rating_added', label: 'Rating Added' },
];

/* ------------------------------------------------------------------ */
/*  Shared UI bits                                                     */
/* ------------------------------------------------------------------ */

export function Pagination({ pagination, onPage }: { pagination: { page: number; totalPages: number; total: number }; onPage: (dir: 'prev' | 'next') => void }) {
  if (!pagination.totalPages || pagination.totalPages <= 1) {
    return <p className="text-sm text-muted-foreground">{pagination.total} record{pagination.total === 1 ? '' : 's'}</p>;
  }
  return (
    <div className="flex items-center justify-between">
      <p className="text-sm text-muted-foreground">
        Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={pagination.page <= 1} onClick={() => onPage('prev')}>
          <ChevronLeft className="w-4 h-4 mr-1" /> Previous
        </Button>
        <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages} onClick={() => onPage('next')}>
          Next <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <div className={cn('flex justify-center py-16', className)}>
      <div className="w-6 h-6 border-2 border-muted-foreground/30 border-t-primary rounded-full animate-spin" />
    </div>
  );
}
