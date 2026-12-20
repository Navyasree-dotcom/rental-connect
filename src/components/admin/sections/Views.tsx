'use client';

import { useState, useEffect, useCallback } from 'react';
import { formatRent, timeAgo, formatDate, parseImages } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Eye, Search, TrendingUp, Users, UserX, Building2, ShieldCheck, Loader2,
} from 'lucide-react';
import { Pagination, Spinner } from '../helpers';

export function AdminPropertyViews({ onOpenProperty }: { onOpenProperty?: (propertyId: string) => void }) {
  const [mode, setMode] = useState<'properties' | 'recent' | 'tenants'>('properties');
  const [data, setData] = useState<any[]>([]);
  const [summary, setSummary] = useState<{ totalViews: number; uniqueTenants: number; anonymousViews: number } | null>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [propertyId, setPropertyId] = useState('');
  const [tenantSearch, setTenantSearch] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Lookup lists for filters
  const [properties, setProperties] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [owners, setOwners] = useState<any[]>([]);

  // Load filter option lists once
  useEffect(() => {
    fetch('/api/admin/properties?limit=100&sort=newest')
      .then(r => r.json())
      .then(d => { if (d.properties) setProperties(d.properties); })
      .catch(() => {});
    fetch('/api/admin/tenants?limit=100')
      .then(r => r.json())
      .then(d => { if (d.tenants) setTenants(d.tenants); })
      .catch(() => {});
    fetch('/api/admin/owners?limit=100')
      .then(r => r.json())
      .then(d => { if (d.owners) setOwners(d.owners); })
      .catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('mode', mode);
      params.set('page', pagination.page.toString());
      params.set('limit', '20');
      if (propertyId) params.set('propertyId', propertyId);
      if (tenantId) params.set('userId', tenantId);
      if (ownerId) params.set('ownerId', ownerId);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await fetch(`/api/admin/property-views?${params}`);
      if (res.ok) {
        const d = await res.json();
        setData(d.views || d.properties || d.tenants || []);
        setSummary(d.summary || null);
        setPagination(d.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
      } else {
        setError('Failed to load view data');
      }
    } catch {
      setError('Failed to load view data');
    }
    setLoading(false);
  }, [mode, pagination.page, propertyId, tenantId, ownerId, fromDate, toDate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handlePage = (dir: 'prev' | 'next') => {
    setPagination(prev => ({
      ...prev,
      page: dir === 'prev' ? Math.max(1, prev.page - 1) : Math.min(prev.totalPages, prev.page + 1),
    }));
  };

  const resetFilters = () => {
    setPropertyId('');
    setTenantId('');
    setOwnerId('');
    setFromDate('');
    setToDate('');
    setPagination(p => ({ ...p, page: 1 }));
  };

  return (
    <div className="space-y-4">
      {/* Summary */}
      {summary && (
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center shrink-0"><TrendingUp className="w-5 h-5 text-orange-600" /></div>
              <div><p className="text-xl font-bold">{summary.totalViews.toLocaleString('en-IN')}</p><p className="text-xs text-muted-foreground">Tracked Views</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-cyan-500/10 flex items-center justify-center shrink-0"><Users className="w-5 h-5 text-cyan-600" /></div>
              <div><p className="text-xl font-bold">{summary.uniqueTenants.toLocaleString('en-IN')}</p><p className="text-xs text-muted-foreground">Unique Registered Viewers</p></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-500/10 flex items-center justify-center shrink-0"><UserX className="w-5 h-5 text-slate-600" /></div>
              <div><p className="text-xl font-bold">{summary.anonymousViews.toLocaleString('en-IN')}</p><p className="text-xs text-muted-foreground">Anonymous (Guest) Views</p></div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap items-center">
        <Select value={mode} onValueChange={(v: any) => { setMode(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="properties">By Property</SelectItem>
            <SelectItem value="recent">Individual View Events</SelectItem>
            <SelectItem value="tenants">By Tenant</SelectItem>
          </SelectContent>
        </Select>
        <Select value={propertyId || 'any'} onValueChange={v => { setPropertyId(v === 'any' ? '' : v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[220px]"><SelectValue placeholder="Property" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="any">All Properties</SelectItem>
            {properties.map((p: any) => (
              <SelectItem key={p.id} value={p.id}>{p.title} ({p.city})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tenantId || 'any'} onValueChange={v => { setTenantId(v === 'any' ? '' : v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[190px]"><SelectValue placeholder="Tenant" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="any">All Tenants</SelectItem>
            {tenants.map((t: any) => (
              <SelectItem key={t.id} value={t.id}>{t.name} ({t.email})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={ownerId || 'any'} onValueChange={v => { setOwnerId(v === 'any' ? '' : v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[190px]"><SelectValue placeholder="Owner" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="any">All Owners</SelectItem>
            {owners.map((o: any) => (
              <SelectItem key={o.id} value={o.id}>{o.name} ({o.email})</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <Input type="date" value={fromDate} onChange={e => { setFromDate(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="w-[140px]" title="From date" />
          <span className="text-muted-foreground text-sm">to</span>
          <Input type="date" value={toDate} onChange={e => { setToDate(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="w-[140px]" title="To date" />
        </div>
        <Button variant="ghost" size="sm" onClick={resetFilters}>Reset Filters</Button>
      </div>

      {/* Content */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            {mode === 'properties' ? 'View Counts by Property' : mode === 'recent' ? 'Recent Property Views (who viewed what)' : 'View Activity by Tenant'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Spinner />
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={fetchData}>Retry</Button>
            </div>
          ) : data.length === 0 ? (
            <div className="text-center py-16">
              <Eye className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No view records found for the selected filters</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {mode === 'properties' && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[46px]">Img</TableHead>
                      <TableHead>Property</TableHead>
                      <TableHead>City</TableHead>
                      <TableHead>Owner</TableHead>
                      <TableHead>Counter Views</TableHead>
                      <TableHead>Tracked Views</TableHead>
                      <TableHead>Unique Viewers</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((row: any) => {
                      const imgs = parseImages(row.property?.images || '[]');
                      return (
                        <TableRow key={row.property.id}>
                          <TableCell>
                            <img src={imgs[0] || '/placeholder-property.svg'} alt="" className="w-10 h-10 rounded object-cover" />
                          </TableCell>
                          <TableCell className="text-sm">
                            <button className="font-medium hover:text-primary hover:underline text-left line-clamp-1" onClick={() => onOpenProperty?.(row.property.id)}>
                              {row.property.title}
                            </button>
                          </TableCell>
                          <TableCell className="text-sm">{row.property.city}</TableCell>
                          <TableCell className="text-sm">
                            <p>{row.property.owner?.name || '—'}</p>
                            <p className="text-xs text-muted-foreground">{row.property.owner?.email}</p>
                          </TableCell>
                          <TableCell className="text-sm font-semibold">{row.property.views}</TableCell>
                          <TableCell className="text-sm">{row.trackedViews}</TableCell>
                          <TableCell className="text-sm">{row.uniqueViewers}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}

              {mode === 'recent' && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Viewed At</TableHead>
                      <TableHead>Property</TableHead>
                      <TableHead>Owner</TableHead>
                      <TableHead>Viewer</TableHead>
                      <TableHead>Type</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((v: any) => (
                      <TableRow key={v.id}>
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap" title={formatDate(v.createdAt)}>{timeAgo(v.createdAt)}</TableCell>
                        <TableCell className="text-sm">
                          <button className="font-medium hover:text-primary hover:underline text-left line-clamp-1" onClick={() => onOpenProperty?.(v.propertyId)}>
                            {v.property?.title || 'Deleted property'}
                          </button>
                        </TableCell>
                        <TableCell className="text-sm">{v.property?.owner?.name || '—'}</TableCell>
                        <TableCell className="text-sm">{v.user ? <span>{v.user.name} <span className="text-xs text-muted-foreground">({v.user.email})</span></span> : '—'}</TableCell>
                        <TableCell>
                          {v.user ? (
                            <Badge className="text-xs bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300">Registered Tenant</Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs">Anonymous Guest</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {mode === 'tenants' && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tenant</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Total Views</TableHead>
                      <TableHead>Last Viewed</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.map((t: any) => (
                      <TableRow key={t.userId}>
                        <TableCell className="font-medium text-sm">{t.user?.name || 'Unknown'}</TableCell>
                        <TableCell className="text-sm">{t.user?.email || '—'}</TableCell>
                        <TableCell className="text-sm font-semibold">{t.viewCount}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{t.lastViewedAt ? timeAgo(t.lastViewedAt) : '—'}</TableCell>
                        <TableCell className="text-sm capitalize">{t.user?.status || '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Pagination pagination={pagination} onPage={handlePage} />

      {/* Privacy notice */}
      <Card>
        <CardContent className="p-4 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-primary mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium">Privacy & Data Retention</p>
            <p className="text-xs text-muted-foreground mt-1">
              Property views are recorded so owners understand listing interest. For logged-in tenants we store the tenant ID, property and timestamp. Guests are only counted anonymously (session-level aggregate, no personal data). View records older than the configured retention window can be purged from Settings. Retention controls are available in the Settings section.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
