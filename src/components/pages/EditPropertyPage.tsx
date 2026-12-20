'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUIStore, useAuthStore } from '@/store';
import { PROPERTY_TYPES, BHK_TYPES, FURNISHING_OPTIONS, PARKING_OPTIONS, type PropertyType, type FurnishingStatus, type ParkingType } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { ArrowLeft, Upload, Loader2, X } from 'lucide-react';
import { PropertyImageUploader, type PropertyImageItem } from '@/components/property/PropertyImageUploader';
import { apiFetch } from '@/lib/api';

export default function EditPropertyPage({ propertyId }: { propertyId: string }) {
  const { navigate } = useUIStore();
  const { isAuthenticated } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [images, setImages] = useState<PropertyImageItem[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', ownerName: '', phone: '', whatsapp: '', email: '',
    city: '', area: '', address: '',
    rent: '', deposit: '', propertyType: '' as PropertyType | '', bhkType: '',
    bathrooms: '1', furnishing: '' as FurnishingStatus | '', parking: '' as ParkingType | '',
    description: '', availableFrom: '',
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/properties/${propertyId}`);
        if (res.ok) {
          const p = await res.json();
          if (cancelled) return;
          // Previously uploaded images (permanent /api/images/{id} refs or
          // legacy URLs) load into the uploader with their stored filename.
          const list: string[] = typeof p.images === 'string'
            ? JSON.parse(p.images)
            : Array.isArray(p.images) ? p.images : [];
          setImages(list.map((url, i) => ({
            url,
            name: `Existing photo ${i + 1}`,
            isNew: false,
          })));
          setForm({
            title: p.title, ownerName: p.ownerName, phone: p.phone, whatsapp: p.whatsapp || '',
            email: p.email, city: p.city, area: p.area, address: p.address,
            rent: String(p.rent), deposit: p.deposit ? String(p.deposit) : '', propertyType: p.propertyType,
            bhkType: p.bhkType || '', bathrooms: String(p.bathrooms), furnishing: p.furnishing,
            parking: p.parking, description: p.description || '', availableFrom: p.availableFrom || '',
          });
        } else { navigate('dashboard'); }
      } catch { navigate('dashboard'); }
      setFetching(false);
    }
    load();
    return () => { cancelled = true; };
  }, [propertyId, navigate]);

  const u = (field: string, value: string) => setForm(f => ({ ...f, [field]: value }));

  const handleAddImage = useCallback((item: PropertyImageItem) => {
    setImages(prev => [...prev, item]);
    setImageError(null);
  }, []);

  const handleRemoveImage = useCallback((item: PropertyImageItem) => {
    setImages(prev => prev.filter(p => p !== item));
  }, []);

  const handleSetPrimary = useCallback((item: PropertyImageItem) => {
    setImages(prev => {
      const index = prev.indexOf(item);
      if (index <= 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      return [moved, ...next];
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // The image list must be valid before saving
    if (images.length === 0) {
      setImageError('Please upload at least one property image from your device.');
      setLoading(false);
      const el = document.getElementById('field-images');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    try {
      // apiFetch sends the persisted Bearer token when cookies are unavailable
      const res = await apiFetch(`/api/properties/${propertyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          ownerName: form.ownerName,
          phone: form.phone,
          whatsapp: form.whatsapp || null,
          email: form.email,
          city: form.city,
          area: form.area,
          address: form.address,
          rent: Number(form.rent),
          deposit: form.deposit ? Number(form.deposit) : null,
          propertyType: form.propertyType,
          bhkType: form.bhkType || null,
          bathrooms: Number(form.bathrooms),
          furnishing: form.furnishing,
          parking: form.parking,
          description: form.description || null,
          availableFrom: form.availableFrom || null,
          // Permanent /api/images/{id} references only — removed images are
          // cleaned from storage by the server when no property uses them.
          images: JSON.stringify(images.map(i => i.url)),
        }),
      });
      if (res.ok) { navigate('dashboard'); }
      else {
        const d = await res.json();
        setError(d.error || 'Update failed');
        setLoading(false);
      }
    } catch { setError('Something went wrong'); setLoading(false); }
  };

  if (fetching) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const ic = "mt-1.5";

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-8 sm:py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <button onClick={() => navigate('dashboard')} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"><ArrowLeft className="w-4 h-4" /> Back to Dashboard</button>
          <h1 className="text-2xl sm:text-3xl font-bold">Edit Property</h1>
          <p className="text-muted-foreground mt-1">Update your listing details and manage property photos.</p>
        </div>
      </div>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSubmit}>
          <Card className="p-6 sm:p-8 space-y-6">
            {error && <div className="bg-destructive/10 text-destructive px-4 py-3 rounded-lg text-sm"><X className="w-4 h-4 inline mr-1" />{error}</div>}

            <div>
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">Basic Details</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2"><Label className="text-sm font-medium">Property Title *</Label><Input required value={form.title} onChange={e => u('title', e.target.value)} className={ic} /></div>
                <div><Label className="text-sm font-medium">Property Type *</Label><Select value={form.propertyType} onValueChange={v => u('propertyType', v)} required><SelectTrigger className={ic}><SelectValue /></SelectTrigger><SelectContent>{PROPERTY_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent></Select></div>
                <div><Label className="text-sm font-medium">BHK Type</Label><Select value={form.bhkType} onValueChange={v => u('bhkType', v)}><SelectTrigger className={ic}><SelectValue placeholder="Select" /></SelectTrigger><SelectContent>{BHK_TYPES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent></Select></div>
                <div><Label className="text-sm font-medium">Monthly Rent (₹) *</Label><Input type="number" required value={form.rent} onChange={e => u('rent', e.target.value)} className={ic} /></div>
                <div><Label className="text-sm font-medium">Security Deposit (₹)</Label><Input type="number" value={form.deposit} onChange={e => u('deposit', e.target.value)} className={ic} /></div>
                <div><Label className="text-sm font-medium">Furnishing</Label><Select value={form.furnishing} onValueChange={v => u('furnishing', v)}><SelectTrigger className={ic}><SelectValue placeholder="Select" /></SelectTrigger><SelectContent>{FURNISHING_OPTIONS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}</SelectContent></Select></div>
                <div><Label className="text-sm font-medium">Parking</Label><Select value={form.parking} onValueChange={v => u('parking', v)}><SelectTrigger className={ic}><SelectValue placeholder="Select" /></SelectTrigger><SelectContent>{PARKING_OPTIONS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent></Select></div>
                <div><Label className="text-sm font-medium">Available From</Label><Input type="date" value={form.availableFrom} onChange={e => u('availableFrom', e.target.value)} className={ic} /></div>
                <div className="sm:col-span-2"><Label className="text-sm font-medium">Description</Label><Textarea value={form.description} onChange={e => u('description', e.target.value)} className={ic} rows={3} /></div>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">Location</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label className="text-sm font-medium">City *</Label><Input required value={form.city} onChange={e => u('city', e.target.value)} className={ic} /></div>
                <div><Label className="text-sm font-medium">Area *</Label><Input required value={form.area} onChange={e => u('area', e.target.value)} className={ic} /></div>
                <div className="sm:col-span-2"><Label className="text-sm font-medium">Address *</Label><Textarea required value={form.address} onChange={e => u('address', e.target.value)} className={ic} rows={2} /></div>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">Contact Information</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label className="text-sm font-medium">Contact Name *</Label><Input required value={form.ownerName} onChange={e => u('ownerName', e.target.value)} className={ic} /></div>
                <div><Label className="text-sm font-medium">Phone *</Label><Input required value={form.phone} onChange={e => u('phone', e.target.value)} className={ic} /></div>
                <div><Label className="text-sm font-medium">WhatsApp</Label><Input value={form.whatsapp} onChange={e => u('whatsapp', e.target.value)} className={ic} /></div>
                <div><Label className="text-sm font-medium">Email *</Label><Input type="email" required value={form.email} onChange={e => u('email', e.target.value)} className={ic} /></div>
              </div>
            </div>

            <div id="field-images">
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">Property Images <span className="text-destructive normal-case tracking-normal">*</span></h3>
              <PropertyImageUploader
                images={images}
                onAdd={handleAddImage}
                onRemove={handleRemoveImage}
                onSetPrimary={handleSetPrimary}
                disabled={loading}
                error={imageError}
              />
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={loading} className="bg-primary hover:bg-primary/90 min-w-[180px]">{loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Upload className="w-4 h-4 mr-2" />}Save Changes</Button>
              <Button type="button" variant="outline" onClick={() => navigate('dashboard')} disabled={loading}>Cancel</Button>
            </div>
          </Card>
        </form>
      </div>
    </div>
  );
}
