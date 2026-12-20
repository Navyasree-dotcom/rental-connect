'use client';

import { useState, useEffect } from 'react';
import { useUIStore } from '@/store';
import { PROPERTY_TYPES, type Property } from '@/types';
import { PropertyCard } from '@/components/property/PropertyCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  MapPin, Mail, Send, ArrowLeft, Check,
  Building2, Shield, Users, Target, Heart,
} from 'lucide-react';
import { useAuthStore } from '@/store';
import { toast } from 'sonner';

/* ============================================================
   CityPage
   ============================================================ */
export function CityPage({ cityName }: { cityName: string }) {
  const { navigate } = useUIStore();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>('_all');

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams({ city: cityName, status: 'available' });
        if (filterType !== '_all') params.set('propertyType', filterType);
        const res = await fetch(`/api/properties?${params.toString()}`);
        if (res.ok) setProperties(await res.json());
      } catch { /* silent */ }
      setLoading(false);
    }
    load();
  }, [cityName, filterType]);

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <button onClick={() => navigate('cities')} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="w-4 h-4" /> All Cities
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold">Properties in {cityName}</h1>
          <p className="text-muted-foreground mt-1">{properties.length} available properties</p>
          <div className="flex gap-2 mt-4 flex-wrap">
            <Badge variant={filterType === '_all' ? 'default' : 'outline'} className="cursor-pointer" onClick={() => setFilterType('_all')}>All</Badge>
            {PROPERTY_TYPES.map(t => (
              <Badge key={t.value} variant={filterType === t.value ? 'default' : 'outline'} className="cursor-pointer capitalize" onClick={() => setFilterType(t.value)}>
                {t.label}
              </Badge>
            ))}
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="overflow-hidden animate-pulse"><div className="h-52 bg-muted" /></Card>
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="text-center py-20">
            <MapPin className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No properties in {cityName}</h3>
            <p className="text-muted-foreground">Check back later for new listings</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {properties.map(p => <PropertyCard key={p.id} property={p} />)}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   CitiesListPage - Dynamic from properties
   ============================================================ */
export function CitiesListPage() {
  const { navigate } = useUIStore();
  const [cities, setCities] = useState<{ name: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/cities')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setCities(data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-8 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-2xl sm:text-3xl font-bold">Explore Cities</h1>
          <p className="text-muted-foreground mt-1">Browse properties in cities with active listings</p>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Card key={i} className="animate-pulse"><CardContent className="p-6"><div className="h-20 bg-muted rounded" /></CardContent></Card>
            ))}
          </div>
        ) : cities.length === 0 ? (
          <div className="text-center py-20">
            <MapPin className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No cities yet</h3>
            <p className="text-muted-foreground">Cities will appear here once owners add properties.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {cities.map((city) => (
              <Card key={city.name} className="cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group" onClick={() => navigate('city', city.name)}>
                <CardContent className="flex flex-col items-center justify-center py-8 gap-3">
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                    <Building2 className="w-7 h-7 text-primary" />
                  </div>
                  <span className="font-semibold">{city.name}</span>
                  <Badge variant="secondary">{city.count} {city.count === 1 ? 'property' : 'properties'}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   AboutPage
   ============================================================ */
export function AboutPage() {
  const { navigate } = useUIStore();
  const [propertyCount, setPropertyCount] = useState(0);
  const [cityCount, setCityCount] = useState(0);

  useEffect(() => {
    fetch('/api/cities').then(r => r.json()).then(d => { if (Array.isArray(d)) setCityCount(d.length); }).catch(() => {});
    fetch('/api/properties?status=available').then(r => r.json()).then(d => { if (Array.isArray(d)) setPropertyCount(d.length); }).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-3xl sm:text-4xl font-bold">About Rental Connect</h1>
          <p className="text-lg text-muted-foreground mt-4 max-w-2xl mx-auto">
            India&apos;s trusted platform for direct owner-to-tenant rental connections. No brokers, no hidden fees.
          </p>
        </div>
      </div>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div>
          <h2 className="text-xl font-bold mb-4">Our Mission</h2>
          <p className="text-muted-foreground leading-relaxed">
            Rental Connect was built with a simple mission: to eliminate brokerage from the rental process. We connect property owners directly with tenants, making the entire experience transparent, fast, and cost-effective. Every listing on our platform is posted by verified owners, ensuring authentic and reliable information for tenants seeking their next home.
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { value: propertyCount, label: 'Properties Listed' },
            { value: cityCount, label: 'Cities' },
            { value: '0%', label: 'Brokerage' },
            { value: '24/7', label: 'Support' },
          ].map((s) => (
            <Card key={s.label} className="text-center">
              <CardContent className="p-4">
                <p className="text-2xl font-bold text-primary">{s.value}</p>
                <p className="text-sm text-muted-foreground mt-1">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div>
          <h2 className="text-xl font-bold mb-4">Our Values</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { icon: Shield, title: 'Transparency', desc: 'No hidden charges. What you see is what you get.' },
              { icon: Target, title: 'Efficiency', desc: 'Find your home in minutes, not weeks.' },
              { icon: Users, title: 'Community', desc: 'Building trust between owners and tenants.' },
              { icon: Heart, title: 'Support', desc: 'We are here to help every step of the way.' },
            ].map((v) => (
              <Card key={v.title}>
                <CardContent className="p-4 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <v.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{v.title}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{v.desc}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   ContactPage
   ============================================================ */
export function ContactPage() {
  const { navigate } = useUIStore();
  const { user, isAuthenticated } = useAuthStore();
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const u = (field: string, value: string) => { setError(''); setForm(f => ({ ...f, [field]: value })); };

  // Pre-fill form when user is logged in
  useEffect(() => {
    if (isAuthenticated && user) {
      setForm(f => ({
        ...f,
        name: f.name || user.name,
        email: f.email || user.email,
        phone: f.phone || user.phone || '',
      }));
    }
  }, [isAuthenticated, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError('');
    try {
      const payload: Record<string, string> = {
        name: form.name,
        email: form.email,
        subject: form.subject,
        message: form.message,
      };
      if (form.phone) payload.phone = form.phone;
      if (isAuthenticated && user?.id) payload.userId = user.id;

      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        setSent(true);
        toast.success('Message sent successfully!');
        setTimeout(() => {
          setSent(false);
          setForm({ name: '', email: '', phone: '', subject: '', message: '' });
        }, 3000);
      } else {
        setError(data.error || 'Failed to send message. Please try again.');
        toast.error(data.error || 'Failed to send message.');
      }
    } catch {
      setError('Network error. Please check your connection and try again.');
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-8 sm:py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl sm:text-3xl font-bold">Contact Us</h1>
          <p className="text-muted-foreground mt-1">We would love to hear from you</p>
        </div>
      </div>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="space-y-4">
            {[
              { icon: Mail, title: 'Email', value: 'Use the contact form' },
              { icon: MapPin, title: 'Location', value: 'India' },
            ].map((item) => (
              <Card key={item.title}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <item.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{item.title}</p>
                    <p className="text-sm text-muted-foreground">{item.value}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className="md:col-span-2 p-6">
            {sent ? (
              <div className="text-center py-10">
                <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-4">
                  <Check className="w-7 h-7 text-green-600" />
                </div>
                <h3 className="text-lg font-bold">Message Sent!</h3>
                <p className="text-muted-foreground mt-1">We will get back to you soon.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div><Label>Your Name</Label><Input required value={form.name} onChange={e => u('name', e.target.value)} className="mt-1.5" /></div>
                  <div><Label>Email</Label><Input type="email" required value={form.email} onChange={e => u('email', e.target.value)} className="mt-1.5" /></div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div><Label>Phone (optional)</Label><Input type="tel" value={form.phone} onChange={e => u('phone', e.target.value)} placeholder="+91..." className="mt-1.5" /></div>
                  <div><Label>Subject</Label><Input required value={form.subject} onChange={e => u('subject', e.target.value)} className="mt-1.5" /></div>
                </div>
                <div><Label>Message</Label><Textarea required rows={4} value={form.message} onChange={e => u('message', e.target.value)} className="mt-1.5" /></div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" disabled={loading} className="w-full bg-primary hover:bg-primary/90">
                  {loading ? 'Sending...' : <><Send className="w-4 h-4 mr-2" />Send Message</>}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   PostPropertyPage - re-export from dedicated file
   ============================================================ */
export { PostPropertyPage } from './PostPropertyPage';