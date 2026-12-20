'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUIStore } from '@/store';
import { formatRent, timeAgo, formatDate, parseImages } from '@/lib/utils';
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
  Search, Eye, Edit, Trash2, Building2, MapPin, IndianRupee, Bed, Bath,
  Phone, Mail, User as UserIcon, Check, X, ToggleLeft, ToggleRight,
  CheckCircle2, XCircle, ExternalLink, Loader2, Car, Sofa, CalendarDays, Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { Pagination, Spinner, ListingStatusBadge } from '../helpers';

export function AdminProperties({ onOpenOwner }: { onOpenOwner?: (ownerId: string) => void }) {
  const { navigate } = useUIStore();
  const [properties, setProperties] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [listingFilter, setListingFilter] = useState('all');
  const [sort, setSort] = useState('newest');

  // Detail dialog
  const [detailProp, setDetailProp] = useState<any | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Edit dialog
  const [editProp, setEditProp] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<any>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Reject dialog
  const [rejectProp, setRejectProp] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchProperties = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', '20');
      if (search) params.set('search', search);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (listingFilter !== 'all') params.set('listingStatus', listingFilter);
      params.set('sort', sort);
      const res = await fetch(`/api/admin/properties?${params}`);
      if (res.ok) {
        const data = await res.json();
        setProperties(data.properties || []);
        setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
      }
    } catch { /* silent */ }
    setLoading(false);
  }, [pagination.page, search, typeFilter, statusFilter, listingFilter, sort]);

  useEffect(() => { fetchProperties(); }, [fetchProperties]);

  const handlePage = (dir: 'prev' | 'next') => {
    setPagination(prev => ({
      ...prev,
      page: dir === 'prev' ? Math.max(1, prev.page - 1) : Math.min(prev.totalPages, prev.page + 1),
    }));
  };

  const openDetail = async (p: any) => {
    setDetailProp(p);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/properties/${p.id}`);
      if (res.ok) setDetailData(await res.json());
      else setDetailData(p);
    } catch {
      setDetailData(p);
    }
    setDetailLoading(false);
  };

  const openEdit = (p: any) => {
    setEditProp(p);
    setEditForm({
      title: p.title,
      description: p.description || '',
      rent: p.rent,
      deposit: p.deposit ?? '',
      city: p.city,
      area: p.area,
      address: p.address,
      propertyType: p.propertyType,
      bhkType: p.bhkType || '',
      bathrooms: p.bathrooms,
      furnishing: p.furnishing,
      parking: p.parking,
      availableFrom: p.availableFrom || '',
      phone: p.phone,
      email: p.email,
    });
  };

  const saveEdit = async () => {
    if (!editProp || !editForm) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/properties/${editProp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        toast.success('Property updated');
        setEditProp(null);
        fetchProperties();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'Failed to update property');
      }
    } catch {
      toast.error('Failed to update property');
    }
    setSavingEdit(false);
  };

  const handleListingStatus = async (id: string, listingStatus: 'approved' | 'rejected' | 'pending', reason?: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/properties/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingStatus, rejectionReason: reason }),
      });
      if (res.ok) {
        toast.success(listingStatus === 'approved' ? 'Listing approved' : listingStatus === 'rejected' ? 'Listing rejected and hidden from public' : 'Listing set to pending');
        if (rejectProp) setRejectProp(null);
        fetchProperties();
      } else {
        toast.error('Failed to update listing status');
      }
    } catch {
      toast.error('Failed to update listing status');
    }
    setBusyId(null);
  };

  const handleAvailability = async (id: string, current: string) => {
    const newStatus = current === 'available' ? 'rented' : 'available';
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/properties/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(`Marked as ${newStatus}`);
        fetchProperties();
      } else {
        toast.error('Failed to change availability');
      }
    } catch {
      toast.error('Failed to change availability');
    }
    setBusyId(null);
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/properties/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Property removed');
        fetchProperties();
      } else {
        toast.error('Failed to delete property');
      }
    } catch {
      toast.error('Failed to delete property');
    }
    setBusyId(null);
  };

  return (
    <div className="space-y-4">
      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search title, owner, city..." value={search} onChange={e => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} className="pl-9" />
        </div>
        <Select value={typeFilter} onValueChange={v => { setTypeFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="apartment">Apartment</SelectItem>
            <SelectItem value="house">House</SelectItem>
            <SelectItem value="villa">Villa</SelectItem>
            <SelectItem value="hostel">Hostel</SelectItem>
            <SelectItem value="pg">PG</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Availability" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Availability</SelectItem>
            <SelectItem value="available">Available</SelectItem>
            <SelectItem value="rented">Rented</SelectItem>
          </SelectContent>
        </Select>
        <Select value={listingFilter} onValueChange={v => { setListingFilter(v); setPagination(p => ({ ...p, page: 1 })); }}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Listing" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Listing Status</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[140px]"><SelectValue placeholder="Sort" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="oldest">Oldest</SelectItem>
            <SelectItem value="rent_low">Rent: Low</SelectItem>
            <SelectItem value="rent_high">Rent: High</SelectItem>
            <SelectItem value="views">Most Views</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <Spinner />
          ) : properties.length === 0 ? (
            <div className="text-center py-16">
              <Building2 className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground">No properties found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">Img</TableHead>
                    <TableHead className="min-w-[180px]">Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Rent</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Availability</TableHead>
                    <TableHead>Listing</TableHead>
                    <TableHead>Views</TableHead>
                    <TableHead>Added</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {properties.map((p: any) => {
                    const imgs = parseImages(p.images || '[]');
                    const listing = p.listingStatus || 'approved';
                    return (
                      <TableRow key={p.id}>
                        <TableCell>
                          <img src={imgs[0] || '/placeholder-property.svg'} alt="" className="w-10 h-10 rounded object-cover" />
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-sm line-clamp-1">{p.title}</p>
                          <p className="text-xs text-muted-foreground line-clamp-1">{p.area}</p>
                        </TableCell>
                        <TableCell className="text-sm capitalize">{p.propertyType}</TableCell>
                        <TableCell className="text-sm">{p.city}</TableCell>
                        <TableCell className="text-sm font-semibold whitespace-nowrap">₹{formatRent(p.rent)}</TableCell>
                        <TableCell className="text-sm">
                          <p className="line-clamp-1">{p.owner?.name || p.ownerName}</p>
                          <p className="text-xs text-muted-foreground line-clamp-1">{p.owner?.email}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant={p.status === 'available' ? 'default' : 'secondary'} className="text-xs capitalize">
                            {p.status}
                          </Badge>
                        </TableCell>
                        <TableCell><ListingStatusBadge listingStatus={listing} reason={p.rejectionReason} /></TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.views}</TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap" title={formatDate(p.createdAt)}>{timeAgo(p.createdAt)}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => openDetail(p)} title="View details"><Eye className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(p)} title="Edit property"><Edit className="w-4 h-4" /></Button>
                            {listing === 'rejected' ? (
                              <Button variant="ghost" size="sm" disabled={busyId === p.id} onClick={() => handleListingStatus(p.id, 'approved')} title="Approve listing">
                                {busyId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4 text-green-600" />}
                              </Button>
                            ) : (
                              <Button variant="ghost" size="sm" disabled={busyId === p.id} onClick={() => { setRejectProp(p); setRejectReason(''); }} title="Reject listing">
                                {busyId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4 text-red-500" />}
                              </Button>
                            )}
                            <Button variant="ghost" size="sm" disabled={busyId === p.id} onClick={() => handleAvailability(p.id, p.status)} title={p.status === 'available' ? 'Mark as rented' : 'Mark as available'}>
                              {busyId === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : p.status === 'available' ? <ToggleRight className="w-4 h-4 text-green-600" /> : <ToggleLeft className="w-4 h-4 text-amber-600" />}
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm" disabled={busyId === p.id} title="Delete property"><Trash2 className="w-4 h-4 text-destructive" /></Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Property</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to permanently delete &ldquo;{p.title}&rdquo;? This removes the listing, its views and favorites. This cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDelete(p.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Pagination pagination={pagination} onPage={handlePage} />

      {/* Property Detail Dialog */}
      <Dialog open={!!detailProp} onOpenChange={(open) => { if (!open) { setDetailProp(null); setDetailData(null); } }}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Property Details</DialogTitle>
          </DialogHeader>
          {detailLoading || !detailData ? (
            <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <PropertyDetailBody
              p={detailData}
              onViewPublic={() => { setDetailProp(null); navigate('property', detailData.id); }}
              onOpenOwner={() => {
                const ownerId = detailData.owner?.id || detailData.ownerId;
                if (ownerId && onOpenOwner) { setDetailProp(null); setDetailData(null); onOpenOwner(ownerId); }
              }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDetailProp(null); setDetailData(null); }}>Close</Button>
            <Button variant="outline" onClick={() => { const p = detailProp; setDetailProp(null); if (p) openEdit(p); }}>
              <Edit className="w-4 h-4 mr-1" /> Edit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editProp} onOpenChange={(open) => { if (!open) { setEditProp(null); setEditForm(null); } }}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Property</DialogTitle>
          </DialogHeader>
          {editForm && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Title</label>
                <Input value={editForm.title} onChange={e => setEditForm({ ...editForm, title: e.target.value })} />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Description</label>
                <Textarea rows={3} value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Monthly Rent (₹)</label>
                <Input type="number" value={editForm.rent} onChange={e => setEditForm({ ...editForm, rent: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Security Deposit (₹)</label>
                <Input type="number" value={editForm.deposit} onChange={e => setEditForm({ ...editForm, deposit: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">City</label>
                <Input value={editForm.city} onChange={e => setEditForm({ ...editForm, city: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Area / Locality</label>
                <Input value={editForm.area} onChange={e => setEditForm({ ...editForm, area: e.target.value })} />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Full Address</label>
                <Input value={editForm.address} onChange={e => setEditForm({ ...editForm, address: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Property Type</label>
                <Select value={editForm.propertyType} onValueChange={v => setEditForm({ ...editForm, propertyType: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="apartment">Apartment</SelectItem>
                    <SelectItem value="house">House</SelectItem>
                    <SelectItem value="villa">Villa</SelectItem>
                    <SelectItem value="hostel">Hostel</SelectItem>
                    <SelectItem value="pg">PG</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Configuration</label>
                <Select value={editForm.bhkType || 'none'} onValueChange={v => setEditForm({ ...editForm, bhkType: v === 'none' ? '' : v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Not specified</SelectItem>
                    {['1 RK', '1 BHK', '2 BHK', '3 BHK', '4 BHK', '5+ BHK'].map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Bathrooms</label>
                <Input type="number" min={1} value={editForm.bathrooms} onChange={e => setEditForm({ ...editForm, bathrooms: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Furnishing</label>
                <Select value={editForm.furnishing} onValueChange={v => setEditForm({ ...editForm, furnishing: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unfurnished">Unfurnished</SelectItem>
                    <SelectItem value="semi-furnished">Semi-Furnished</SelectItem>
                    <SelectItem value="fully-furnished">Fully Furnished</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Parking</label>
                <Select value={editForm.parking} onValueChange={v => setEditForm({ ...editForm, parking: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="car">Car</SelectItem>
                    <SelectItem value="bike">Bike</SelectItem>
                    <SelectItem value="both">Car + Bike</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Available From</label>
                <Input type="date" value={editForm.availableFrom || ''} onChange={e => setEditForm({ ...editForm, availableFrom: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Owner Contact Phone</label>
                <Input value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Owner Contact Email</label>
                <Input type="email" value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setEditProp(null); setEditForm(null); }}>Cancel</Button>
            <Button onClick={saveEdit} disabled={savingEdit} className="bg-primary hover:bg-primary/90">
              {savingEdit ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null} Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={!!rejectProp} onOpenChange={(open) => { if (!open) setRejectProp(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Listing</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            The listing <span className="font-medium text-foreground">&ldquo;{rejectProp?.title}&rdquo;</span> will be hidden from public browsing. Add a reason (shown in the audit log and to the owner):
          </p>
          <Textarea rows={2} placeholder="e.g. Duplicate listing / inaccurate information" value={rejectReason} onChange={e => setRejectReason(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectProp(null)}>Cancel</Button>
            <Button
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={rejecting || !rejectReason.trim()}
              onClick={async () => {
                if (!rejectProp) return;
                setRejecting(true);
                await handleListingStatus(rejectProp.id, 'rejected', rejectReason.trim());
                setRejecting(false);
              }}
            >
              {rejecting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <XCircle className="w-4 h-4 mr-1" />}
              Reject Listing
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Property detail body (shared by detail dialog)                     */
/* ------------------------------------------------------------------ */

function PropertyDetailBody({ p, onViewPublic, onOpenOwner }: { p: any; onViewPublic: () => void; onOpenOwner: () => void }) {
  const imgs = parseImages(p.images || '[]');
  return (
    <div className="space-y-4">
      {/* Images */}
      {imgs.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {imgs.slice(0, 6).map((src: string, i: number) => (
            <img key={i} src={src} alt={`${p.title} image ${i + 1}`} className="w-28 h-24 object-cover rounded-lg border shrink-0" />
          ))}
        </div>
      )}

      <div>
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold">{p.title}</h3>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={p.status === 'available' ? 'default' : 'secondary'} className="capitalize text-xs">{p.status}</Badge>
            <ListingStatusBadge listingStatus={p.listingStatus || 'approved'} reason={p.rejectionReason} />
          </div>
        </div>
        {p.listingStatus === 'rejected' && p.rejectionReason && (
          <p className="text-xs text-destructive mt-1">Rejection reason: {p.rejectionReason}</p>
        )}
        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="w-3.5 h-3.5" />{p.address}, {p.area}, {p.city}</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <InfoTile icon={<IndianRupee className="w-4 h-4" />} label="Monthly Rent" value={`₹${p.rent.toLocaleString('en-IN')}`} />
        <InfoTile icon={<IndianRupee className="w-4 h-4" />} label="Deposit" value={p.deposit ? `₹${p.deposit.toLocaleString('en-IN')}` : 'Not provided'} />
        <InfoTile icon={<Bed className="w-4 h-4" />} label="Bedrooms" value={p.bhkType || `${p.bathrooms} bath`} />
        <InfoTile icon={<Bath className="w-4 h-4" />} label="Bathrooms" value={String(p.bathrooms)} />
        <InfoTile icon={<Sofa className="w-4 h-4" />} label="Furnishing" value={p.furnishing.replace('-', ' ')} />
        <InfoTile icon={<Car className="w-4 h-4" />} label="Parking" value={p.parking} />
        <InfoTile icon={<Building2 className="w-4 h-4" />} label="Type" value={`${p.propertyType}${p.bhkType ? ` · ${p.bhkType}` : ''}`} />
        <InfoTile icon={<Eye className="w-4 h-4" />} label="Views" value={String(p.views)} />
      </div>

      {p.description && (
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">Description</p>
          <p className="text-sm bg-muted/50 rounded-md p-3 whitespace-pre-wrap">{p.description}</p>
        </div>
      )}

      {p.availableFrom && (
        <p className="text-sm flex items-center gap-2 text-muted-foreground"><CalendarDays className="w-4 h-4" /> Available from: {p.availableFrom}</p>
      )}

      <Separator />

      {/* Owner info */}
      <div>
        <p className="text-sm font-medium mb-2">Property Owner</p>
        <div className="rounded-lg border p-3 space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-sm">{p.owner?.name || p.ownerName}</p>
              <p className="text-xs text-muted-foreground">{p.owner?.email || p.email}</p>
            </div>
            {p.owner?.id && (
              <Button variant="outline" size="sm" onClick={onOpenOwner}>Owner Profile</Button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            <span className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-muted-foreground" />{p.phone || (p.owner?.phone) || 'No phone provided'}{p.whatsapp ? ` · WhatsApp: ${p.whatsapp}` : ''}</span>
            <span className="flex items-center gap-2 break-all"><Mail className="w-3.5 h-3.5 text-muted-foreground" />{p.email}</span>
          </div>
          {p.owner?.createdAt && (
            <p className="text-xs text-muted-foreground">Owner registered: {formatDate(p.owner.createdAt)}</p>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground flex items-center gap-2"><Clock className="w-3.5 h-3.5" /> Added: {formatDate(p.createdAt)} · Last updated: {formatDate(p.updatedAt)}</p>

      <Button variant="outline" size="sm" onClick={onViewPublic} className="w-full">
        <ExternalLink className="w-4 h-4 mr-1" /> Open public property page
      </Button>
    </div>
  );
}

function InfoTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/50 p-3">
      <div className="flex items-center gap-1.5 text-muted-foreground text-xs mb-1">{icon} {label}</div>
      <p className="text-sm font-semibold capitalize truncate" title={value}>{value}</p>
    </div>
  );
}
