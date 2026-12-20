'use client';

import { useState, useEffect, useCallback } from 'react';
import { formatRent, timeAgo, formatDate } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
  Search, Eye, Building2, Phone, Mail, Clock, ShieldOff, ShieldCheck,
  Loader2, LogIn, Home,
} from 'lucide-react';
import { toast } from 'sonner';
import { Pagination, Spinner, AccountStatusBadge, ListingStatusBadge } from '../helpers';

interface OwnerRow {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  status: string;
  loginCount: number;
  lastLoginAt?: string | null;
  createdAt: string;
  _count: { properties: number; contactQueries: number; favorites: number };
}

export function AdminOwners({ onOpenProperty }: { onOpenProperty?: (propertyId: string) => void }) {
  const [owners, setOwners] = useState<OwnerRow[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('recent');

  const [detailOwner, setDetailOwner] = useState<OwnerRow | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchOwners = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '20');
      if (search) params.set('search', search);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      params.set('sort', sort);
      const res = await fetch(`/api/admin/owners?${params}`);
      if (res.ok) {
        const data = await res.json();
        setOwners(data.owners || []);
        setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
      }
    } catch { /* silent */ }
    setLoading(false);
  }, [pagination.page, search, statusFilter, sort]);

  useEffect(() => { fetchOwners(); }, [fetchOwners]);

  const handlePage = (dir: 'prev' | 'next') => {
    setPagination(prev => ({
      ...prev,
      page: dir === 'prev' ? Math.max(1, prev.page - 1) : Math.min(prev.totalPages, prev.page + 1),
    }));
  };

  const openDetail = async (o: OwnerRow) => {
    setDetailOwner(o);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/owners/${o.id}`);
      if (res.ok) setDetailData(await res.json());
    } catch { /* silent */ }
    setDetailLoading(false);
  };

  const toggleStatus = async (o: OwnerRow) => {
    const newStatus = o.status === 'active' ? 'deactivated' : 'active';
    setBusyId(o.id);
    try {
      const res = await fetch(`/api/admin/users/${o.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(newStatus === 'deactivated' ? 'Owner account deactivated' : 'Owner account activated');
        setDetailOwner(prev => (prev && prev.id === o.id ? { ...prev, status: newStatus } : prev));
        if (detailData?.owner?.id === o.id) {
          setDetailData({ ...detailData, owner: { ...detailData.owner, status: newStatus } });
        }
        fetchOwners();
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
          <Input placeholder="Search owners by name, email, phone..." value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="pl-9" />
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
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Sort" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Newest First</SelectItem>
            <SelectItem value="properties">Most Properties</SelectItem>
            <SelectItem value="logins">Most Logins</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <Spinner />
          ) : owners.length === 0 ? (
            <div className="text-center py-16">
              <Building2 className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No property owners found</p>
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
                    <TableHead>Properties</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Logins</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {owners.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-medium text-sm">{o.name}</TableCell>
                      <TableCell className="text-sm">{o.email}</TableCell>
                      <TableCell className="text-sm">{o.phone || '—'}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap" title={formatDate(o.createdAt)}>{timeAgo(o.createdAt)}</TableCell>
                      <TableCell className="text-sm font-semibold">{o._count.properties}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap" title={o.lastLoginAt ? formatDate(o.lastLoginAt) : ''}>
                        {o.lastLoginAt ? timeAgo(o.lastLoginAt) : 'Never'}
                      </TableCell>
                      <TableCell className="text-sm">{o.loginCount}</TableCell>
                      <TableCell><AccountStatusBadge status={o.status} /></TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openDetail(o)} title="View profile & properties"><Eye className="w-4 h-4" /></Button>
                          <Button
                            variant="ghost" size="sm"
                            disabled={busyId === o.id}
                            onClick={() => toggleStatus(o)}
                            title={o.status === 'active' ? 'Deactivate account' : 'Activate account'}
                          >
                            {busyId === o.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : o.status === 'active' ? (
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

      {/* Owner Detail Dialog */}
      <Dialog open={!!detailOwner} onOpenChange={(open) => { if (!open) { setDetailOwner(null); setDetailData(null); } }}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Owner Profile</DialogTitle>
          </DialogHeader>
          {detailLoading || !detailData ? (
            <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <OwnerDetailBody
              data={detailData}
              busy={busyId === detailOwner?.id}
              onToggleStatus={() => detailOwner && toggleStatus(detailOwner)}
              onOpenProperty={(pid) => { setDetailOwner(null); setDetailData(null); onOpenProperty?.(pid); }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDetailOwner(null); setDetailData(null); }}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OwnerDetailBody({ data, busy, onToggleStatus, onOpenProperty }: { data: any; busy: boolean; onToggleStatus: () => void; onOpenProperty: (id: string) => void }) {
  const o = data.owner;
  const properties = data.properties || [];

  return (
    <div className="space-y-4">
      {/* Profile */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div><p className="text-muted-foreground text-xs">Full Name</p><p className="font-medium">{o.name}</p></div>
        <div><p className="text-muted-foreground text-xs">Email</p><p className="font-medium break-all">{o.email}</p></div>
        <div><p className="text-muted-foreground text-xs">Contact Number</p><p className="font-medium">{o.phone || 'Not provided'}</p></div>
        <div><p className="text-muted-foreground text-xs">Registration Date</p><p className="font-medium">{formatDate(o.createdAt)}</p></div>
        <div>
          <p className="text-muted-foreground text-xs">Last Login</p>
          <p className="font-medium">{o.lastLoginAt ? formatDate(o.lastLoginAt) : 'Never logged in'}</p>
        </div>
        <div><p className="text-muted-foreground text-xs">Account Status</p><p className="font-medium"><AccountStatusBadge status={o.status} /></p></div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-lg bg-muted/50 p-3 text-center">
          <p className="text-lg font-bold">{o._count.properties}</p><p className="text-xs text-muted-foreground">Properties</p>
        </div>
        <div className="rounded-lg bg-muted/50 p-3 text-center">
          <p className="text-lg font-bold">{o.loginCount}</p><p className="text-xs text-muted-foreground">Logins</p>
        </div>
        <div className="rounded-lg bg-muted/50 p-3 text-center">
          <p className="text-lg font-bold">{o._count.contactQueries}</p><p className="text-xs text-muted-foreground">Enquiries Received</p>
        </div>
        <div className="rounded-lg bg-muted/50 p-3 text-center">
          <p className="text-lg font-bold">{o._count.favorites}</p><p className="text-xs text-muted-foreground">Favorites Given</p>
        </div>
      </div>

      <Separator />

      {/* All properties */}
      <div>
        <p className="text-sm font-medium mb-2 flex items-center gap-2"><Home className="w-4 h-4" /> Properties Added by This Owner ({properties.length})</p>
        {properties.length === 0 ? (
          <p className="text-sm text-muted-foreground py-3 text-center bg-muted/30 rounded-md">This owner has not added any properties yet.</p>
        ) : (
          <div className="space-y-2">
            {properties.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border p-2 text-sm gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{p.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.city} · ₹{formatRent(p.rent)}/mo · {p.views} views · Added {timeAgo(p.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={p.status === 'available' ? 'default' : 'secondary'} className="text-xs capitalize">{p.status}</Badge>
                  <ListingStatusBadge listingStatus={p.listingStatus || 'approved'} reason={p.rejectionReason} />
                  <Button variant="ghost" size="sm" onClick={() => onOpenProperty(p.id)} title="Open property"><Eye className="w-4 h-4" /></Button>
                </div>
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
            {o.status === 'active' ? 'Deactivating prevents this owner from logging in or managing listings.' : 'Re-activating allows the owner to log in again.'}
          </p>
        </div>
        <Button
          variant={o.status === 'active' ? 'destructive' : 'default'}
          size="sm"
          disabled={busy}
          onClick={onToggleStatus}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : o.status === 'active' ? <ShieldOff className="w-4 h-4 mr-1" /> : <ShieldCheck className="w-4 h-4 mr-1" />}
          {o.status === 'active' ? 'Deactivate' : 'Activate'}
        </Button>
      </div>
    </div>
  );
}
