'use client';

import { useState, useEffect, useCallback } from 'react';
import { timeAgo, formatDate } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Search, Activity, Clock, ShieldCheck, User as UserIcon, Building2 } from 'lucide-react';
import { Pagination, Spinner, ActivityIcon, activityDescription, ACTIVITY_TYPES } from '../helpers';

export function AdminActivityLogs({ onOpenProperty }: { onOpenProperty?: (propertyId: string) => void }) {
  const [events, setEvents] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 30, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const fetchActivity = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '30');
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (search) params.set('search', search);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const res = await fetch(`/api/admin/activity?${params}`);
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
        setPagination(data.pagination || { page: 1, limit: 30, total: 0, totalPages: 0 });
      }
    } catch { /* silent */ }
    setLoading(false);
  }, [pagination.page, typeFilter, search, fromDate, toDate]);

  useEffect(() => { fetchActivity(); }, [fetchActivity]);

  const handlePage = (dir: 'prev' | 'next') => {
    setPagination(prev => ({
      ...prev,
      page: dir === 'prev' ? Math.max(1, prev.page - 1) : Math.min(prev.totalPages, prev.page + 1),
    }));
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <Select value={typeFilter} onValueChange={v => { setTypeFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[210px]"><SelectValue placeholder="Event Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Events</SelectItem>
            {ACTIVITY_TYPES.map(t => (
              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by user name or email..." value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="pl-9" />
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" value={fromDate} onChange={e => { setFromDate(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="w-[140px]" title="From date" />
          <span className="text-muted-foreground text-sm">to</span>
          <Input type="date" value={toDate} onChange={e => { setToDate(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="w-[140px]" title="To date" />
        </div>
      </div>

      {/* Timeline */}
      <Card>
        <CardContent className="p-6">
          {loading ? (
            <Spinner />
          ) : events.length === 0 ? (
            <div className="text-center py-16">
              <Activity className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No activity events found</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {events.map((ev: any) => (
                <li key={ev.id} className="flex items-start gap-3">
                  <div className="mt-1 shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                    <ActivityIcon type={ev.type} />
                  </div>
                  <div className="min-w-0 flex-1 border-b border-border/50 pb-4 last:border-0">
                    <p className="text-sm font-medium line-clamp-2">
                      {activityDescription(ev)}
                      {ev.property && onOpenProperty && (
                        <button
                          className="ml-2 text-xs text-primary hover:underline inline-flex items-center gap-1"
                          onClick={() => onOpenProperty(ev.property.id)}
                        >
                          <Building2 className="w-3 h-3" /> view property
                        </button>
                      )}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{formatDate(ev.createdAt)} ({timeAgo(ev.createdAt)})</span>
                      {ev.user?.name && <span className="flex items-center gap-1"><UserIcon className="w-3 h-3" />{ev.user.name}</span>}
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase bg-muted px-1.5 py-0.5 rounded">{ev.type}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Pagination pagination={pagination} onPage={handlePage} />

      <p className="text-xs text-muted-foreground flex items-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5" />
        Administrative actions (approvals, rejections, deletions, role and status changes, settings updates) are recorded here for audit purposes.
      </p>
    </div>
  );
}
