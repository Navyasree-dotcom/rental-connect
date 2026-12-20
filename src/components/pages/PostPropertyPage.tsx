'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useUIStore, useAuthStore } from '@/store';
import { PROPERTY_TYPES, BHK_TYPES, FURNISHING_OPTIONS, PARKING_OPTIONS } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { ArrowLeft, Upload, Loader2, Check } from 'lucide-react';
import { toast } from 'sonner';
import { PropertyImageUploader, type PropertyImageItem } from '@/components/property/PropertyImageUploader';
import { apiFetch } from '@/lib/api';

const STORAGE_KEY = 'rc-property-draft';

interface FormState {
  title: string;
  ownerName: string;
  phone: string;
  whatsapp: string;
  email: string;
  city: string;
  area: string;
  address: string;
  rent: string;
  deposit: string;
  propertyType: string;
  bhkType: string;
  bathrooms: string;
  furnishing: string;
  parking: string;
  description: string;
  availableFrom: string;
}

interface FieldErrors {
  [key: string]: string;
}

const defaultForm: FormState = {
  title: '', ownerName: '', phone: '', whatsapp: '', email: '',
  city: '', area: '', address: '', rent: '', deposit: '',
  propertyType: '', bhkType: '', bathrooms: '1', furnishing: '', parking: '',
  description: '', availableFrom: '',
};

function loadDraft(): { form: FormState; images: PropertyImageItem[] } {
  if (typeof window === 'undefined') return { form: defaultForm, images: [] };
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Uploaded image references are persisted too so they survive navigation
      const images: PropertyImageItem[] = Array.isArray(parsed.uploadedImages)
        ? parsed.uploadedImages.filter((i: any) => i && typeof i.url === 'string' && i.url.startsWith('/api/images/'))
        : [];
      return { form: { ...defaultForm, ...(parsed.form || parsed) }, images };
    }
  } catch { /* ignore */ }
  return { form: defaultForm, images: [] };
}

function saveDraft(form: FormState, images: PropertyImageItem[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ form, uploadedImages: images }));
  } catch { /* ignore */ }
}

function clearDraft() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}

// Validation rules
function validateField(field: string, value: string, form: FormState): string {
  switch (field) {
    case 'title':
      if (!value.trim()) return 'Property title is required.';
      if (value.trim().length < 5) return 'Title must be at least 5 characters.';
      return '';
    case 'city':
      if (!value.trim()) return 'Please enter a city.';
      return '';
    case 'area':
      if (!value.trim()) return 'Please enter an area / locality.';
      return '';
    case 'address':
      if (!value.trim()) return 'Complete address is required.';
      if (value.trim().length < 10) return 'Please enter a more detailed address.';
      return '';
    case 'rent': {
      const r = Number(value);
      if (!value || isNaN(r) || r <= 0) return 'Monthly rent is required and must be greater than 0.';
      return '';
    }
    case 'deposit': {
      if (value) {
        const d = Number(value);
        if (isNaN(d) || d < 0) return 'Deposit cannot be negative.';
      }
      return '';
    }
    case 'propertyType':
      if (!value) return 'Please select a property type.';
      return '';
    case 'bhkType':
      if (!value) return 'Please select a BHK type.';
      return '';
    case 'ownerName':
      if (!value.trim()) return 'Contact name is required.';
      return '';
    case 'phone': {
      const digits = value.replace(/\D/g, '');
      if (!value.trim()) return 'Phone number is required.';
      if (digits.length < 10) return 'Please enter a valid phone number (min 10 digits).';
      return '';
    }
    case 'email': {
      if (!value.trim()) return 'Email is required.';
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) return 'Please enter a valid email address.';
      return '';
    }
    default:
      return '';
  }
}

export function PostPropertyPage() {
  const { navigate } = useUIStore();
  const { user, isAuthenticated, logout } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [mounted, setMounted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [images, setImages] = useState<PropertyImageItem[]>([]); // uploaded property images
  const formRef = useRef<HTMLFormElement>(null);

  // Restore draft on mount
  useEffect(() => {
    const draft = loadDraft();
    setForm(draft.form);
    setImages(draft.images);
    setMounted(true);
  }, []);

  // Pre-fill owner info from logged-in user
  useEffect(() => {
    if (user && mounted) {
      setForm(prev => ({
        ...prev,
        ownerName: prev.ownerName || user.name || '',
        phone: prev.phone || user.phone || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user, mounted]);

  // Save draft on every change (uploaded image references included)
  useEffect(() => {
    if (mounted) saveDraft(form, images);
  }, [form, images, mounted]);

  // Redirect non-owners
  useEffect(() => {
    if (mounted && (!isAuthenticated || !user)) {
      navigate('login');
    } else if (mounted && user && user.role !== 'owner') {
      navigate('home');
    }
  }, [mounted, isAuthenticated, user, navigate]);

  const u = useCallback((field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
    // Real-time validation: clear error when user starts fixing
    if (submitted && fieldErrors[field]) {
      const err = validateField(field, value, { ...form, [field]: value });
      setFieldErrors(prev => {
        const next = { ...prev };
        if (!err) delete next[field];
        else next[field] = err;
        return next;
      });
    }
  }, [form, fieldErrors, submitted]);

  const validateAll = (): FieldErrors => {
    const errors: FieldErrors = {};
    const requiredFields = ['title', 'city', 'area', 'address', 'rent', 'propertyType', 'bhkType', 'ownerName', 'phone', 'email'];
    for (const field of requiredFields) {
      const err = validateField(field, form[field], form);
      if (err) errors[field] = err;
    }
    // Also validate deposit if provided
    if (form.deposit) {
      const err = validateField('deposit', form.deposit, form);
      if (err) errors.deposit = err;
    }
    setFieldErrors(errors);
    setSubmitted(true);
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || submitting) return;

    // Uploaded images only — permanent /api/images/{id} references from the
    // upload API. There is no manual URL entry.
    const allImages = images.map(i => i.url);

    // Custom image validation
    if (allImages.length === 0) {
      setFieldErrors({ images: 'Please upload at least one property image from your device.' });
      setSubmitted(true);
      const el = document.getElementById('field-images');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // Validate all other fields
    const errors = validateAll();
    if (Object.keys(errors).length > 0) {
      const firstErrorKey = Object.keys(errors)[0];
      const el = document.getElementById(`field-${firstErrorKey}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    setLoading(true);

    try {
      // apiFetch sends the persisted Bearer token when cookies are unavailable
      const res = await apiFetch('/api/properties', {
        method: 'POST',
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
          bathrooms: Number(form.bathrooms) || 1,
          furnishing: form.furnishing,
          parking: form.parking,
          description: form.description || null,
          availableFrom: form.availableFrom || null,
          images: JSON.stringify(allImages),
          ownerId: user.id,
        }),
      });

      if (res.ok) {
        // Reset everything: the save-draft effect re-persists on state
        // changes, so the form itself must be cleared too or the submitted
        // values would come back as a "draft" on the next visit.
        setForm(defaultForm);
        clearDraft();
        setFieldErrors({});
        setSubmitted(false);
        setImages([]);
        toast.success('Property added successfully!');
        setTimeout(() => navigate('dashboard'), 800);
      } else {
        const data = await res.json();
        const msg = data.error || 'Failed to add property. Please try again.';
        // If it's an owner-not-found error, suggest re-login
        if (msg.includes('login') || msg.includes('account')) {
          toast.error(msg);
          setTimeout(() => {
            logout();
            navigate('login');
          }, 1500);
        } else {
          toast.error(msg);
        }
      }
    } catch {
      toast.error('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
      setSubmitting(false);
    }
  };

  const inputClass = (field: string) =>
    `mt-1.5 ${fieldErrors[field] ? 'border-destructive focus-visible:ring-destructive' : ''}`;

  const errorText = (field: string) =>
    fieldErrors[field] ? <p className="text-xs text-destructive mt-1">{fieldErrors[field]}</p> : null;

  if (!mounted || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-8 sm:py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <button onClick={() => navigate('dashboard')} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold">Add New Property</h1>
          <p className="text-muted-foreground mt-1">Fill in the details below. Your data is saved automatically as you type.</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          <Card className="p-6 sm:p-8 space-y-6">
            {/* Basic Details */}
            <div>
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">Basic Details</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2" id="field-title">
                  <Label className="text-sm font-medium">Property Title <span className="text-destructive">*</span></Label>
                  <Input
                    value={form.title}
                    onChange={e => u('title', e.target.value)}
                    placeholder="e.g. Spacious 2BHK in Gachibowli"
                    className={inputClass('title')}
                  />
                  {errorText('title')}
                </div>
                <div id="field-propertyType">
                  <Label className="text-sm font-medium">Property Type <span className="text-destructive">*</span></Label>
                  <Select value={form.propertyType} onValueChange={v => u('propertyType', v)}>
                    <SelectTrigger className={inputClass('propertyType')}><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      {PROPERTY_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {errorText('propertyType')}
                </div>
                <div id="field-bhkType">
                  <Label className="text-sm font-medium">BHK Type <span className="text-destructive">*</span></Label>
                  <Select value={form.bhkType} onValueChange={v => u('bhkType', v)}>
                    <SelectTrigger className={inputClass('bhkType')}><SelectValue placeholder="Select BHK" /></SelectTrigger>
                    <SelectContent>
                      {BHK_TYPES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {errorText('bhkType')}
                </div>
                <div id="field-rent">
                  <Label className="text-sm font-medium">Monthly Rent (₹) <span className="text-destructive">*</span></Label>
                  <Input
                    type="number"
                    min="1"
                    value={form.rent}
                    onChange={e => u('rent', e.target.value)}
                    placeholder="e.g. 15000"
                    className={inputClass('rent')}
                  />
                  {errorText('rent')}
                </div>
                <div id="field-deposit">
                  <Label className="text-sm font-medium">Security Deposit (₹)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={form.deposit}
                    onChange={e => u('deposit', e.target.value)}
                    placeholder="e.g. 30000"
                    className={inputClass('deposit')}
                  />
                  {errorText('deposit')}
                </div>
                <div>
                  <Label className="text-sm font-medium">Furnishing</Label>
                  <Select value={form.furnishing} onValueChange={v => u('furnishing', v)}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {FURNISHING_OPTIONS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm font-medium">Parking</Label>
                  <Select value={form.parking} onValueChange={v => u('parking', v)}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {PARKING_OPTIONS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm font-medium">Available From</Label>
                  <Input type="date" value={form.availableFrom} onChange={e => u('availableFrom', e.target.value)} className="mt-1.5" />
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-sm font-medium">Description</Label>
                  <Textarea value={form.description} onChange={e => u('description', e.target.value)} className="mt-1.5" rows={3} placeholder="Describe your property, amenities, nearby landmarks..." />
                </div>
              </div>
            </div>

            {/* Location */}
            <div>
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">Location</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div id="field-city">
                  <Label className="text-sm font-medium">City <span className="text-destructive">*</span></Label>
                  <Input
                    value={form.city}
                    onChange={e => u('city', e.target.value)}
                    placeholder="e.g. Hyderabad"
                    className={inputClass('city')}
                  />
                  {errorText('city')}
                </div>
                <div id="field-area">
                  <Label className="text-sm font-medium">Area / Locality <span className="text-destructive">*</span></Label>
                  <Input
                    value={form.area}
                    onChange={e => u('area', e.target.value)}
                    placeholder="e.g. Gachibowli"
                    className={inputClass('area')}
                  />
                  {errorText('area')}
                </div>
                <div className="sm:col-span-2" id="field-address">
                  <Label className="text-sm font-medium">Complete Address <span className="text-destructive">*</span></Label>
                  <Textarea
                    value={form.address}
                    onChange={e => u('address', e.target.value)}
                    className={inputClass('address')}
                    rows={2}
                    placeholder="Full address with pin code"
                  />
                  {errorText('address')}
                </div>
              </div>
            </div>

            {/* Contact */}
            <div>
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">Contact Information</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div id="field-ownerName">
                  <Label className="text-sm font-medium">Contact Name <span className="text-destructive">*</span></Label>
                  <Input
                    value={form.ownerName}
                    onChange={e => u('ownerName', e.target.value)}
                    className={inputClass('ownerName')}
                  />
                  {errorText('ownerName')}
                </div>
                <div id="field-phone">
                  <Label className="text-sm font-medium">Phone Number <span className="text-destructive">*</span></Label>
                  <Input
                    value={form.phone}
                    onChange={e => u('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    className={inputClass('phone')}
                  />
                  {errorText('phone')}
                </div>
                <div>
                  <Label className="text-sm font-medium">WhatsApp Number</Label>
                  <Input
                    value={form.whatsapp}
                    onChange={e => u('whatsapp', e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5"
                  />
                </div>
                <div id="field-email">
                  <Label className="text-sm font-medium">Email <span className="text-destructive">*</span></Label>
                  <Input
                    type="email"
                    value={form.email}
                    onChange={e => u('email', e.target.value)}
                    className={inputClass('email')}
                  />
                  {errorText('email')}
                </div>
              </div>
            </div>

            {/* Images */}
            <div id="field-images">
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-4">Property Images <span className="text-destructive normal-case tracking-normal">*</span></h3>
              <PropertyImageUploader
                images={images}
                onAdd={item => {
                  // Functional update — uploaded images can never be lost to
                  // a stale state overwrite while other fields change.
                  setImages(prev => [...prev, item]);
                  setFieldErrors(prev => {
                    if (prev.images) {
                      const next = { ...prev };
                      delete next.images;
                      return next;
                    }
                    return prev;
                  });
                }}
                onRemove={item => setImages(prev => prev.filter(p => p !== item))}
                onSetPrimary={item => setImages(prev => {
                  const index = prev.indexOf(item);
                  if (index <= 0) return prev;
                  const next = [...prev];
                  const [moved] = next.splice(index, 1);
                  return [moved, ...next];
                })}
                disabled={submitting}
                error={submitted ? fieldErrors.images || null : null}
              />
            </div>

            {/* Submit */}
            <div className="flex gap-3 pt-2">
              <Button
                type="submit"
                disabled={loading || submitting}
                className="bg-primary hover:bg-primary/90 min-w-[180px]"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
                {loading ? 'Saving...' : 'Add Property'}
              </Button>
              <Button type="button" variant="outline" onClick={() => navigate('dashboard')} disabled={loading}>
                Cancel
              </Button>
            </div>
          </Card>
        </form>
      </div>
    </div>
  );
}