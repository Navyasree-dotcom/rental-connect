'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUIStore } from '@/store';
import { timeAgo, formatDate } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Search, Eye, MessageSquare, MailOpen, Mail, ExternalLink, Loader2, Trash2, Building2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Pagination, Spinner, QueryStatusBadge } from '../helpers';

export function AdminContactQueries() {
  const { navigate } = useUIStore();
  const [queries, setQueries] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [readFilter, setReadFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [selectedQuery, setSelectedQuery] = useState<any | null>(null);
  const [editStatus, setEditStatus] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [adminReply, setAdminReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchQueries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '20');
      if (search) params.set('search', search);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (readFilter !== 'all') params.set('read', readFilter);
      params.set('sort', sort);
      const res = await fetch(`/api/admin/contact-queries?${params}`);
      if (res.ok) {
        const data = await res.json();
        setQueries(data.queries || []);
        setUnreadTotal(data.unreadTotal ?? 0);
        setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
      }
    } catch { /* silent */ }
    setLoading(false);
  }, [pagination.page, search, statusFilter, readFilter, sort]);

  useEffect(() => { fetchQueries(); }, [fetchQueries]);

  const openDetail = (q: any) => {
    setSelectedQuery(q);
    setEditStatus(q.status);
    setAdminNote(q.adminNote || '');
    setAdminReply(q.adminReply || '');
    // Mark as read when the admin views the message
    if (!q.isRead) {
      setQueries(prev => prev.map(x => (x.id === q.id ? { ...x, isRead: true } : x)));
      setUnreadTotal(n => Math.max(0, n - 1));
      fetch(`/api/admin/contact-queries/${q.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: true }),
      }).catch(() => {});
    }
  };

  const toggleRead = async (q: any) => {
    const newRead = !q.isRead;
    setBusyId(q.id);
    setQueries(prev => prev.map(x => (x.id === q.id ? { ...x, isRead: newRead } : x)));
    setUnreadTotal(n => Math.max(0, n + (newRead ? -1 : 1)));
    try {
      const res = await fetch(`/api/admin/contact-queries/${q.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: newRead }),
      });
      if (!res.ok) throw new Error();
    } catch {
      toast.error('Failed to update read status');
      fetchQueries();
    }
    setBusyId(null);
  };

  const saveDetail = async () => {
    if (!selectedQuery) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/contact-queries/${selectedQuery.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: editStatus, adminNote, adminReply }),
      });
      if (res.ok) {
        toast.success('Enquiry updated');
        setSelectedQuery(null);
        fetchQueries();
      } else {
        toast.error('Failed to update enquiry');
      }
    } catch {
      toast.error('Failed to update enquiry');
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/contact-queries/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true }),
      });
      if (res.ok) {
        setQueries(prev => prev.filter(q => q.id !== id));
        toast.success('Enquiry deleted');
      } else {
        toast.error('Failed to delete enquiry');
      }
    } catch {
      toast.error('Failed to delete enquiry');
    }
    setBusyId(null);
  };

  const handlePage = (dir: 'prev' | 'next') => {
    setPagination(prev => ({
      ...prev,
      page: dir === 'prev' ? Math.max(1, prev.page - 1) : Math.min(prev.totalPages, prev.page + 1),
    }));
  };

  const newCount = queries.filter(q => q.status === 'new').length;

  return (
    <div className="space-y-4">
      {/* Summary bar */}
      <div className="flex flex-wrap gap-3 text-sm">
        <Badge variant="outline">Total: {pagination.total}</Badge>
        <Badge variant="outline" className="bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">New (this page): {newCount}</Badge>
        <Badge variant="outline" className="bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">Unread: {unreadTotal}</Badge>
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search name, email, subject, message..." value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="new">New</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={readFilter} onValueChange={v => { setReadFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Read status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Messages</SelectItem>
            <SelectItem value="unread">Unread Only</SelectItem>
            <SelectItem value="read">Read Only</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Sort" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="oldest">Oldest</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <Spinner />
          ) : queries.length === 0 ? (
            <div className="text-center py-16">
              <MessageSquare className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No enquiries found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Property</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Read</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queries.map((q: any) => (
                    <TableRow key={q.id} className={q.isRead ? '' : 'bg-purple-50/40 dark:bg-purple-900/10'}>
                      <TableCell className="font-medium text-sm">{q.name}</TableCell>
                      <TableCell className="text-sm">{q.email}</TableCell>
                      <TableCell className="text-sm">{q.phone || '—'}</TableCell>
                      <TableCell className="text-sm max-w-[150px]">
                        {q.property ? (
                          <button className="hover:text-primary hover:underline text-left line-clamp-1" onClick={() => navigate('property', q.property.id)}>
                            {q.property.title}
                          </button>
                        ) : (
                          <span className="text-muted-foreground">General</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm max-w-[180px] truncate">{q.subject}</TableCell>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap" title={formatDate(q.createdAt)}>{timeAgo(q.createdAt)}</TableCell>
                      <TableCell><QueryStatusBadge status={q.status} /></TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" disabled={busyId === q.id} onClick={() => toggleRead(q)} title={q.isRead ? 'Mark as unread' : 'Mark as read'}>
                          {busyId === q.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : q.isRead ? (
                            <MailOpen className="w-4 h-4 text-muted-foreground" />
                          ) : (
                            <Mail className="w-4 h-4 text-purple-600" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openDetail(q)} title="View full message"><Eye className="w-4 h-4" /></Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="sm" disabled={busyId === q.id} title="Delete"><Trash2 className="w-4 h-4 text-destructive" /></Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Enquiry</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to permanently delete this message from {q.name}? This cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDelete(q.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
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

      {/* Query Detail Dialog */}
      <Dialog open={!!selectedQuery} onOpenChange={(open) => { if (!open) setSelectedQuery(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Enquiry Details</DialogTitle>
          </DialogHeader>
          {selectedQuery && (
            <div className="space-y-4 py-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">Message</p>
                <p className="text-sm bg-muted/50 rounded-md p-3 whitespace-pre-wrap">{selectedQuery.message}</p>
              </div>
              <Separator />
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">Name:</span> <span className="font-medium">{selectedQuery.name}</span></div>
                <div><span className="text-muted-foreground">Email:</span> <span className="font-medium break-all">{selectedQuery.email}</span></div>
                <div><span className="text-muted-foreground">Phone:</span> <span className="font-medium">{selectedQuery.phone || '—'}</span></div>
                <div><span className="text-muted-foreground">Date:</span> <span className="font-medium">{formatDate(selectedQuery.createdAt)}</span></div>
              </div>
              {selectedQuery.property && (
                <>
                  <Separator />
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-primary shrink-0" />
                    <span className="text-sm font-medium">{selectedQuery.property.title}</span>
                    <span className="text-xs text-muted-foreground">({selectedQuery.property.city})</span>
                    <Button variant="ghost" size="sm" className="ml-auto" onClick={() => { setSelectedQuery(null); navigate('property', selectedQuery.property.id); }}>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </>
              )}
              <Separator />
              <div>
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">New</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Admin Note (internal)</label>
                <Textarea value={adminNote} onChange={e => setAdminNote(e.target.value)} placeholder="Internal note..." className="mt-1" rows={2} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Admin Reply</label>
                <Textarea value={adminReply} onChange={e => setAdminReply(e.target.value)} placeholder="Reply to the user..." className="mt-1" rows={3} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedQuery(null)}>Cancel</Button>
            <Button onClick={saveDetail} disabled={saving} className="bg-primary hover:bg-primary/90">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
