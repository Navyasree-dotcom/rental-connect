'use client';

import { useState, useEffect, useCallback } from 'react';
import { formatRent, timeAgo, formatDate } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Search, Eye, Users, Eye as EyeIcon, Mail, Phone, Calendar, Clock,
  ShieldOff, ShieldCheck, Loader2, MessageSquare, Ban, Ban as BanIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Pagination, Spinner, AccountStatusBadge } from '../helpers';

interface TenantRow {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  status: string;
  loginCount: number;
  lastLoginAt?: string | null;
  createdAt: string;
  _count: { propertyViews: number; contactQueries: number; favorites: number };
}

export function AdminTenants({ onOpenProperty }: { onOpenProperty?: (propertyId: string) => void }) {
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('recent');

  const [detailTenant, setDetailTenant] = useState<TenantRow | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchTenants = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '20');
      if (search) params.set('search', search);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      params.set('sort', sort);
      const res = await fetch(`/api/admin/tenants?${params}`);
      if (res.ok) {
        const data = await res.json();
        setTenants(data.tenants || []);
        setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
      }
    } catch { /* silent */ }
    setLoading(false);
  }, [pagination.page, search, statusFilter, sort]);

  useEffect(() => { fetchTenants(); }, [fetchTenants]);

  const handlePage = (dir: 'prev' | 'next') => {
    setPagination(prev => ({
      ...prev,
      page: dir === 'prev' ? Math.max(1, prev.page - 1) : Math.min(prev.totalPages, prev.page + 1),
    }));
  };

  const openDetail = async (t: TenantRow) => {
    setDetailTenant(t);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/tenants/${t.id}`);
      if (res.ok) setDetailData(await res.json());
    } catch { /* silent */ }
    setDetailLoading(false);
  };

  const toggleStatus = async (t: TenantRow) => {
    const newStatus = t.status === 'active' ? 'deactivated' : 'active';
    setBusyId(t.id);
    try {
      const res = await fetch(`/api/admin/users/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(newStatus === 'deactivated' ? 'Tenant account deactivated' : 'Tenant account activated');
        setDetailTenant(prev => (prev && prev.id === t.id ? { ...prev, status: newStatus } : prev));
        if (detailData?.tenant?.id === t.id) {
          setDetailData({ ...detailData, tenant: { ...detailData.tenant, status: newStatus } });
        }
        fetchTenants();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'Failed to update account status');
      }
    } catch {
      toast.error('Failed to update account status');
    }
    setBusyId(null);
  };

  return (
    <div className="space-y-4">
      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search tenants by name, email, phone..." value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Account status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Accounts</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="deactivated">Deactivated</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[170px]"><SelectValue placeholder="Sort" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Newest First</SelectItem>
            <SelectItem value="logins">Most Logins</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <Spinner />
          ) : tenants.length === 0 ? (
            <div className="text-center py-16">
              <Users className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No tenants found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Registered</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Logins</TableHead>
                    <TableHead>Views</TableHead>
                    <TableHead>Enquiries</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tenants.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium text-sm">{t.name}</TableCell>
                      <TableCell className="text-sm">{t.email}</TableCell>
                      <TableCell className="text-sm">{t.phone || '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap" title={formatDate(t.createdAt)}>{timeAgo(t.createdAt)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap" title={t.lastLoginAt ? formatDate(t.lastLoginAt) : ''}>
                        {t.lastLoginAt ? timeAgo(t.lastLoginAt) : 'Never'}
                      </TableCell>
                      <TableCell className="text-sm font-semibold">{t.loginCount}</TableCell>
                      <TableCell className="text-sm">{t._count.propertyViews}</TableCell>
                      <TableCell className="text-sm">{t._count.contactQueries}</TableCell>
                      <TableCell><AccountStatusBadge status={t.status} /></TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openDetail(t)} title="View details"><Eye className="w-4 h-4" /></Button>
                          <Button
                            variant="ghost" size="sm"
                            disabled={busyId === t.id}
                            onClick={() => toggleStatus(t)}
                            title={t.status === 'active' ? 'Deactivate account' : 'Activate account'}
                          >
                            {busyId === t.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : t.status === 'active' ? (
                              <ShieldOff className="w-4 h-4 text-red-500" />
                            ) : (
                              <ShieldCheck className="w-4 h-4 text-green-600" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Pagination pagination={pagination} onPage={handlePage} />

      {/* Tenant Detail Dialog */}
      <Dialog open={!!detailTenant} onOpenChange={(open) => { if (!open) { setDetailTenant(null); setDetailData(null); } }}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tenant Details</DialogTitle>
          </DialogHeader>
          {detailLoading || !detailData ? (
            <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <TenantDetailBody
              data={detailData}
              busy={busyId === detailTenant?.id}
              onToggleStatus={() => detailTenant && toggleStatus(detailTenant)}
              onOpenProperty={(pid) => { setDetailTenant(null); setDetailData(null); onOpenProperty?.(pid); }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDetailTenant(null); setDetailData(null); }}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TenantDetailBody({ data, busy, onToggleStatus, onOpenProperty }: { data: any; busy: boolean; onToggleStatus: () => void; onOpenProperty: (id: string) => void }) {
  const t = data.tenant;
  const browsed = data.browsedProperties || [];
  const enquiries = data.enquiries || [];

  return (
    <div className="space-y-4">
      {/* Profile */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div><p className="text-muted-foreground text-xs">Full Name</p><p className="font-medium">{t.name}</p></div>
        <div><p className="text-muted-foreground text-xs">Email</p><p className="font-medium break-all">{t.email}</p></div>
        <div><p className="text-muted-foreground text-xs">Phone</p><p className="font-medium">{t.phone || 'Not provided'}</p></div>
        <div><p className="text-muted-foreground text-xs">Registered</p><p className="font-medium">{formatDate(t.createdAt)}</p></div>
        <div>
          <p className="text-muted-foreground text-xs">Last Login</p>
          <p className="font-medium">{t.lastLoginAt ? formatDate(t.lastLoginAt) : 'Never logged in'}</p>
        </div>
        <div><p className="text-muted-foreground text-xs">Account Status</p><p className="font-medium"><AccountStatusBadge status={t.status} /></p></div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile value={t.loginCount} label="Total Logins" />
        <StatTile value={t._count.propertyViews} label="Property Views" />
        <StatTile value={t._count.contactQueries} label="Enquiries" />
        <StatTile value={t._count.favorites} label="Favorites" />
      </div>

      <Separator />

      {/* Properties browsed */}
      <div>
        <p className="text-sm font-medium mb-2 flex items-center gap-2"><EyeIcon className="w-4 h-4" /> Properties Browsed ({browsed.length})</p>
        {browsed.length === 0 ? (
          <p className="text-sm text-muted-foreground py-3 text-center bg-muted/30 rounded-md">This tenant has not browsed any properties yet.</p>
        ) : (
          <div className="space-y-2">
            {browsed.map((b: any) => (
              <div key={b.propertyId} className="flex items-center justify-between rounded-lg border p-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium truncate">{b.property?.title || 'Deleted property'}</p>
                  <p className="text-xs text-muted-foreground">
                    {b.property ? `${b.property.city} · ₹${formatRent(b.property.rent)}/mo` : ''} · Viewed {b.viewCount} time{b.viewCount === 1 ? '' : 's'}
                    {b.lastViewedAt ? ` · Last: ${timeAgo(b.lastViewedAt)}` : ''}
                  </p>
                </div>
                {b.property && onOpenProperty && (
                  <Button variant="ghost" size="sm" onClick={() => onOpenProperty(b.propertyId)}><Eye className="w-4 h-4" /></Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Separator />

      {/* Enquiries */}
      <div>
        <p className="text-sm font-medium mb-2 flex items-center gap-2"><MessageSquare className="w-4 h-4" /> Enquiries Submitted ({enquiries.length})</p>
        {enquiries.length === 0 ? (
          <p className="text-sm text-muted-foreground py-3 text-center bg-muted/30 rounded-md">No enquiries submitted yet.</p>
        ) : (
          <div className="space-y-2">
            {enquiries.map((q: any) => (
              <div key={q.id} className="rounded-lg border p-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium truncate">{q.subject}</p>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">{timeAgo(q.createdAt)}</span>
                </div>
                {q.property && <p className="text-xs text-muted-foreground mt-0.5">About: {q.property.title}</p>}
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{q.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <Separator />

      {/* Recent logins */}
      {data.recentLogins?.length > 0 && (
        <div>
          <p className="text-sm font-medium mb-2">Recent Logins</p>
          <ul className="space-y-1">
            {data.recentLogins.slice(0, 5).map((l: any) => (
              <li key={l.id} className="text-xs text-muted-foreground flex items-center gap-2">
                <Clock className="w-3 h-3" /> {formatDate(l.createdAt)}{l.ip ? ` · IP ${l.ip}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Account control */}
      <div className="flex items-center justify-between rounded-lg border p-3">
        <div>
          <p className="text-sm font-medium">Account Control</p>
          <p className="text-xs text-muted-foreground">
            {t.status === 'active' ? 'Deactivating prevents this tenant from logging in.' : 'Re-activating allows the tenant to log in again.'}
          </p>
        </div>
        <Button
          variant={t.status === 'active' ? 'destructive' : 'default'}
          size="sm"
          disabled={busy}
          onClick={onToggleStatus}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : t.status === 'active' ? <ShieldOff className="w-4 h-4 mr-1" /> : <ShieldCheck className="w-4 h-4 mr-1" />}
          {t.status === 'active' ? 'Deactivate' : 'Activate'}
        </Button>
      </div>
    </div>
  );
}

function StatTile({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-lg bg-muted/50 p-3 text-center">
      <p className="text-lg font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
