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
  Search, Eye, Users, Loader2, ShieldOff, ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Pagination, Spinner, AccountStatusBadge, RoleBadge } from '../helpers';

export function AdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [detailUser, setDetailUser] = useState<any | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editRole, setEditRole] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '50');
      if (search) params.set('search', search);
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      const res = await fetch(`/api/admin/users?${params}`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        setPagination(data.pagination || { page: 1, limit: 50, total: 0, totalPages: 0 });
      }
    } catch { /* silent */ }
    setLoading(false);
  }, [pagination.page, search, roleFilter, statusFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handlePage = (dir: 'prev' | 'next') => {
    setPagination(prev => ({
      ...prev,
      page: dir === 'prev' ? Math.max(1, prev.page - 1) : Math.min(prev.totalPages, prev.page + 1),
    }));
  };

  const openUserDetail = async (u: any) => {
    setDetailUser(u);
    setEditRole(u.role);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`);
      if (res.ok) setDetailData(await res.json());
    } catch { /* silent */ }
    setDetailLoading(false);
  };

  const saveRole = async () => {
    if (!detailUser) return;
    setSavingRole(true);
    try {
      const res = await fetch(`/api/admin/users/${detailUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: editRole }),
      });
      if (res.ok) {
        toast.success('Role updated');
        setUsers(prev => prev.map(x => (x.id === detailUser.id ? { ...x, role: editRole } : x)));
        setDetailUser((prev: any) => (prev ? { ...prev, role: editRole } : prev));
        fetchUsers();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'Failed to update role');
      }
    } catch {
      toast.error('Failed to update role');
    }
    setSavingRole(false);
  };

  const toggleStatus = async (u: any) => {
    const newStatus = (u.status || 'active') === 'active' ? 'deactivated' : 'active';
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(newStatus === 'deactivated' ? 'Account deactivated' : 'Account activated');
        if (detailData?.user?.id === u.id) {
          setDetailData({ ...detailData, user: { ...detailData.user, status: newStatus } });
        }
        fetchUsers();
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
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by name, email or phone..." value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="pl-9" />
        </div>
        <Select value={roleFilter} onValueChange={v => { setRoleFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Role" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="admin">Admins</SelectItem>
            <SelectItem value="owner">Property Owners</SelectItem>
            <SelectItem value="tenant">Tenants</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Accounts</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="deactivated">Deactivated</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <Spinner />
          ) : users.length === 0 ? (
            <div className="text-center py-16">
              <Users className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No users found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Registered</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Logins</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u: any) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium text-sm">{u.name}</TableCell>
                      <TableCell className="text-sm">{u.email}</TableCell>
                      <TableCell className="text-sm">{u.phone || '—'}</TableCell>
                      <TableCell><RoleBadge role={u.role} /></TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap" title={formatDate(u.createdAt)}>{timeAgo(u.createdAt)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap" title={u.lastLoginAt ? formatDate(u.lastLoginAt) : ''}>
                        {u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'}
                      </TableCell>
                      <TableCell className="text-sm">{u.loginCount}</TableCell>
                      <TableCell><AccountStatusBadge status={u.status} /></TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openUserDetail(u)} title="View details">
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost" size="sm"
                            disabled={busyId === u.id || u.role === 'admin'}
                            onClick={() => toggleStatus(u)}
                            title={u.role === 'admin' ? 'Admin accounts stay active' : (u.status === 'active' ? 'Deactivate account' : 'Activate account')}
                          >
                            {busyId === u.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : u.status === 'deactivated' ? (
                              <ShieldCheck className="w-4 h-4 text-green-600" />
                            ) : (
                              <ShieldOff className="w-4 h-4 text-red-500" />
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

      {/* User Details Dialog */}
      <Dialog open={!!detailUser} onOpenChange={(open) => { if (!open) { setDetailUser(null); setDetailData(null); } }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-muted-foreground text-xs">Name</p><p className="font-medium">{detailUser?.name}</p></div>
                <div><p className="text-muted-foreground text-xs">Email</p><p className="font-medium break-all">{detailUser?.email}</p></div>
                <div><p className="text-muted-foreground text-xs">Phone</p><p className="font-medium">{detailUser?.phone || '—'}</p></div>
                <div><p className="text-muted-foreground text-xs">Joined</p><p className="font-medium">{detailUser ? formatDate(detailUser.createdAt) : '—'}</p></div>
                <div><p className="text-muted-foreground text-xs">Last Login</p><p className="font-medium">{detailUser?.lastLoginAt ? formatDate(detailUser.lastLoginAt) : 'Never'}</p></div>
                <div><p className="text-muted-foreground text-xs">Status</p><p className="font-medium"><AccountStatusBadge status={detailUser?.status || detailData?.user?.status} /></p></div>
              </div>

              {detailData?.user?._count && (
                <>
                  <Separator />
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Properties', value: detailData.user._count.properties },
                      { label: 'Favorites', value: detailData.user._count.favorites },
                      { label: 'Ratings', value: detailData.user._count.ratings },
                      { label: 'Enquiries', value: detailData.user._count.contactQueries },
                      { label: 'Views', value: detailData.user._count.propertyViews },
                      { label: 'Logins', value: detailData.user._count.loginEvents },
                    ].map((c) => (
                      <div key={c.label} className="rounded-lg bg-muted/50 p-3 text-center">
                        <p className="text-lg font-bold">{c.value}</p>
                        <p className="text-xs text-muted-foreground">{c.label}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {detailData?.recentProperties?.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-2">Their Properties</p>
                  <div className="space-y-2">
                    {detailData.recentProperties.map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between rounded-lg border p-2 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{p.title}</p>
                          <p className="text-xs text-muted-foreground">{p.city} · ₹{formatRent(p.rent)}/mo</p>
                        </div>
                        <span className="text-xs capitalize text-muted-foreground shrink-0">{p.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Separator />

              {/* Authorized user-management operation: change role */}
              <div className="flex items-center gap-3 flex-wrap">
                <p className="text-sm font-medium">User Role</p>
                <Select value={editRole} onValueChange={setEditRole}>
                  <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tenant">Tenant</SelectItem>
                    <SelectItem value="owner">Property Owner</SelectItem>
                    <SelectItem value="admin">Administrator</SelectItem>
                  </SelectContent>
                </Select>
                <Button size="sm" onClick={saveRole} disabled={savingRole || editRole === detailUser?.role}>
                  {savingRole ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update Role'}
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDetailUser(null); setDetailData(null); }}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
