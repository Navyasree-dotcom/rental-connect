'use client';

import { useState, useEffect, useCallback } from 'react';
import { timeAgo, formatDate } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Search, LogIn, Monitor, Globe } from 'lucide-react';
import { Pagination, Spinner, RoleBadge } from '../helpers';

export function AdminLoginHistory() {
  const [logins, setLogins] = useState<any[]>([]);
  const [countsByRole, setCountsByRole] = useState<Record<string, number>>({});
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const fetchLogins = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '25');
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (search) params.set('search', search);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await fetch(`/api/admin/logins?${params}`);
      if (res.ok) {
        const data = await res.json();
        setLogins(data.logins || []);
        setCountsByRole(data.countsByRole || {});
        setPagination(data.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 });
      }
    } catch { /* silent */ }
    setLoading(false);
  }, [pagination.page, roleFilter, search, fromDate, toDate]);

  useEffect(() => { fetchLogins(); }, [fetchLogins]);

  const handlePage = (dir: 'prev' | 'next') => {
    setPagination(prev => ({
      ...prev,
      page: dir === 'prev' ? Math.max(1, prev.page - 1) : Math.min(prev.totalPages, prev.page + 1),
    }));
  };

  return (
    <div className="space-y-4">
      {/* Summary badges */}
      <div className="flex flex-wrap gap-3 text-sm">
        <Badge variant="outline">All Logins: {countsByRole.tenant ? '' : ''}{(countsByRole.tenant || 0) + (countsByRole.owner || 0) + (countsByRole.admin || 0) || pagination.total}</Badge>
        <Badge variant="outline" className="bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300">Tenant logins: {countsByRole.tenant || 0}</Badge>
        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">Owner logins: {countsByRole.owner || 0}</Badge>
        <Badge variant="outline" className="bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">Admin logins: {countsByRole.admin || 0}</Badge>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search user name or email..." value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="pl-9" />
        </div>
        <Select value={roleFilter} onValueChange={v => { setRoleFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Role" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="tenant">Tenants</SelectItem>
            <SelectItem value="owner">Owners</SelectItem>
            <SelectItem value="admin">Admins</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input type="date" value={fromDate} onChange={e => { setFromDate(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="w-[140px]" title="From date" />
          <span className="text-muted-foreground text-sm">to</span>
          <Input type="date" value={toDate} onChange={e => { setToDate(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="w-[140px]" title="To date" />
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <Spinner />
          ) : logins.length === 0 ? (
            <div className="text-center py-16">
              <LogIn className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No login records found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Logged In At</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Device / Browser</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logins.map((l: any) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium text-sm">{l.user?.name || 'Deleted user'}</TableCell>
                      <TableCell className="text-sm">{l.user?.email || '—'}</TableCell>
                      <TableCell><RoleBadge role={l.role} /></TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {formatDate(l.createdAt)}
                        <span className="text-xs text-muted-foreground ml-2">({timeAgo(l.createdAt)})</span>
                      </TableCell>
                      <TableCell className="text-sm font-mono text-xs">{l.ip || '—'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[260px] truncate" title={l.userAgent || ''}>
                        <span className="flex items-center gap-1.5"><Monitor className="w-3 h-3 shrink-0" />{l.userAgent || '—'}</span>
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

      <p className="text-xs text-muted-foreground flex items-center gap-2">
        <Globe className="w-3.5 h-3.5" />
        Login tracking is enabled to secure the platform. Passwords and authentication tokens are never stored or displayed here.
      </p>
    </div>
  );
}
