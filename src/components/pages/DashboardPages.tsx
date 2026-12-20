'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUIStore, useAuthStore, useFavoritesStore } from '@/store';
import type { Property } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { PropertyCard } from '@/components/property/PropertyCard';
import { apiFetch } from '@/lib/api';
import {
  Eye, Trash2, Check, Building2, MapPin, PlusCircle, Edit, Loader2,
  ToggleLeft, ToggleRight, Shield, Home, User as UserIcon,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Owner Dashboard                                                    */
/* ------------------------------------------------------------------ */

export function OwnerDashboard() {
  const { navigate } = useUIStore();
  const { user, isAuthenticated, logout } = useAuthStore();

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const [toggleLoading, setToggleLoading] = useState<string | null>(null);

  const fetchProperties = useCallback(async () => {
    if (!user?.id) return;
    try {
      const res = await fetch(`/api/properties?ownerId=${user.id}`);
      if (res.ok) setProperties(await res.json());
    } catch { /* silent */ }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchProperties(); }, [fetchProperties]);

  const handleDelete = async (id: string) => {
    setDeleteLoading(id);
    try {
      const res = await apiFetch(`/api/properties/${id}`, { method: 'DELETE' });
      if (res.ok) setProperties(prev => prev.filter(p => p.id !== id));
    } catch { /* silent */ }
    setDeleteLoading(null);
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'available' ? 'rented' : 'available';
    setToggleLoading(id);
    try {
      const res = await apiFetch(`/api/properties/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setProperties(prev => prev.map(p => p.id === id ? { ...p, status: newStatus as any } : p));
      }
    } catch { /* silent */ }
    setToggleLoading(null);
  };

  const totalProperties = properties.length;
  const availableProperties = properties.filter(p => p.status === 'available').length;
  const rentedProperties = properties.filter(p => p.status === 'rented').length;
  const totalViews = properties.reduce((sum, p) => sum + p.views, 0);

  if (!isAuthenticated || !user || (user.role !== 'owner' && user.role !== 'admin')) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md mx-4 p-8 text-center">
          <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Access Denied</h2>
          <p className="text-muted-foreground mb-4">Only property owners can access the dashboard.</p>
          <Button onClick={() => navigate('login')}>Login as Owner</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">Owner Dashboard</h1>
              <p className="text-muted-foreground mt-1">Manage your property listings</p>
            </div>
            <Button className="bg-primary hover:bg-primary/90" onClick={() => navigate('post-property')}>
              <PlusCircle className="w-4 h-4 mr-2" />Add Property
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 sm:p-6 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalProperties}</p>
                <p className="text-sm text-muted-foreground">Total Properties</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 sm:p-6 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center shrink-0">
                <Check className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{availableProperties}</p>
                <p className="text-sm text-muted-foreground">Available</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 sm:p-6 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                <Home className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{rentedProperties}</p>
                <p className="text-sm text-muted-foreground">Rented</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 sm:p-6 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                <Eye className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalViews}</p>
                <p className="text-sm text-muted-foreground">Total Views</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Properties Table */}
        <Card>
          <CardHeader>
            <CardTitle>My Properties</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : properties.length === 0 ? (
              <div className="text-center py-12">
                <Building2 className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
                <p className="text-muted-foreground font-medium mb-2">No properties listed yet</p>
                <p className="text-sm text-muted-foreground/70 mb-4">Start by adding your first property</p>
                <Button onClick={() => navigate('post-property')}>
                  <PlusCircle className="w-4 h-4 mr-2" />Add Property
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[200px]">Property</TableHead>
                      <TableHead>City / Area</TableHead>
                      <TableHead>Rent</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Views</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {properties.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium text-sm line-clamp-1">{p.title}</p>
                            <p className="text-xs text-muted-foreground capitalize">{p.propertyType} {p.bhkType ? `· ${p.bhkType}` : ''}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>{p.area}, {p.city}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-semibold text-sm">₹{p.rent.toLocaleString('en-IN')}/mo</TableCell>
                        <TableCell>
                          <Badge variant={p.status === 'available' ? 'default' : 'secondary'} className="text-xs">
                            {p.status === 'available' ? 'Available' : 'Rented'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.views}</TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => navigate('property', p.id)} title="View">
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => navigate('edit-property', p.id)} title="Edit">
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleStatus(p.id, p.status)}
                              disabled={!!toggleLoading}
                              title={p.status === 'available' ? 'Mark as Rented' : 'Mark as Available'}
                            >
                              {toggleLoading === p.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : p.status === 'available' ? (
                                <ToggleRight className="w-4 h-4 text-green-600" />
                              ) : (
                                <ToggleLeft className="w-4 h-4 text-amber-600" />
                              )}
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm" disabled={deleteLoading === p.id} title="Delete">
                                  {deleteLoading === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4 text-destructive" />}
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Property</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete &ldquo;{p.title}&rdquo;? This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDelete(p.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                    Delete
                                  </AlertDialogAction>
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
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Favorites Page                                                     */
/* ------------------------------------------------------------------ */

export function FavoritesPage() {
  const { navigate } = useUIStore();
  const { user, isAuthenticated } = useAuthStore();
  const { favorites } = useFavoritesStore();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!user?.id || favorites.length === 0) { setLoading(false); return; }
      try {
        const ids = favorites.join(',');
        const res = await fetch(`/api/properties?ids=${ids}`);
        if (res.ok) {
          const data = await res.json();
          setProperties(Array.isArray(data) ? data : []);
        }
      } catch { /* silent */ }
      setLoading(false);
    }
    load();
  }, [user?.id, favorites]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md mx-4 p-8 text-center">
          <UserIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Login Required</h2>
          <p className="text-muted-foreground mb-4">Please login to view your saved properties.</p>
          <Button onClick={() => navigate('login')}>Login</Button>
        </Card>
      </div>
    );
  }

  // Role guard: the favorites page is the tenant dashboard. Property owners
  // (and any other role) cannot access it, even by triggering navigation
  // manually — matching the tenant-only rule enforced by the backend APIs.
  if (user?.role !== 'tenant') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md mx-4 p-8 text-center">
          <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Access Denied</h2>
          <p className="text-muted-foreground mb-4">
            This area is only available to tenant accounts. Use the Owner Dashboard to manage your listings.
          </p>
          <Button onClick={() => navigate('dashboard')}>Go to Owner Dashboard</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl sm:text-3xl font-bold">My Favorites</h1>
          <p className="text-muted-foreground mt-1">Properties you have saved</p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="overflow-hidden animate-pulse">
                <div className="h-52 bg-muted" />
                <CardContent className="p-4 space-y-3">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="text-center py-20">
            <Building2 className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No favorites yet</h3>
            <p className="text-muted-foreground mb-4">Start browsing and save properties you like!</p>
            <Button onClick={() => navigate('properties')}>Browse Properties</Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {properties.map((p) => <PropertyCard key={p.id} property={p} />)}
          </div>
        )}
      </div>
    </div>
  );
}
