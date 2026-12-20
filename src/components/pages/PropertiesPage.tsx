'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore } from '@/store';
import { PROPERTY_TYPES, BHK_TYPES, FURNISHING_OPTIONS, type Property, type PropertyFilters } from '@/types';
import { PropertyCard } from '@/components/property/PropertyCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ScrollReveal, StaggerContainer, StaggerItem } from '@/components/animations/ScrollReveal';

export default function PropertiesPage() {
  const { navigate, searchQuery, setSearchQuery } = useUIStore();
  const [properties, setProperties] = useState<Property[]>([]);
  const [cities, setCities] = useState<{ name: string; count: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<PropertyFilters>({});
  const [localSearch, setLocalSearch] = useState(searchQuery);

  // Fetch dynamic cities
  useEffect(() => {
    fetch('/api/cities')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setCities(data); })
      .catch(() => {});
  }, [properties]);

  useEffect(() => { setLocalSearch(searchQuery); }, [searchQuery]);

  const fetchProperties = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.city) params.set('city', filters.city);
      if (filters.area) params.set('area', filters.area);
      if (filters.minRent !== undefined && filters.minRent > 0) params.set('minRent', filters.minRent.toString());
      if (filters.maxRent !== undefined && filters.maxRent > 0) params.set('maxRent', filters.maxRent.toString());
      if (filters.propertyType) params.set('propertyType', filters.propertyType);
      if (filters.bhkType) params.set('bhkType', filters.bhkType);
      if (filters.furnishing) params.set('furnishing', filters.furnishing);
      if (searchQuery) params.set('search', searchQuery);
      params.set('status', 'available');

      const res = await fetch(`/api/properties?${params.toString()}`);
      if (res.ok) setProperties(await res.json());
    } catch { /* silent */ }
    setLoading(false);
  }, [filters, searchQuery]);

  useEffect(() => { fetchProperties(); }, [fetchProperties]);

  const handleSearch = () => { setSearchQuery(localSearch); };
  const clearFilters = () => {
    setFilters({});
    setSearchQuery('');
    setLocalSearch('');
  };

  const hasFilters = filters.city || filters.propertyType || filters.bhkType || filters.furnishing || filters.minRent || filters.maxRent;

  return (
    <div className="min-h-screen">
      <div className="hero-gradient py-8 sm:py-12 relative overflow-hidden">
        {/* Animated background blobs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <motion.div
            className="absolute -top-20 -right-20 w-64 h-64 bg-emerald-300/30 rounded-full blur-3xl"
            animate={{ scale: [1, 1.2, 1], x: [0, 20, 0] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute -bottom-10 -left-10 w-48 h-48 bg-teal-300/30 rounded-full blur-3xl"
            animate={{ scale: [1, 1.15, 1] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <motion.h1
            className="text-2xl sm:text-3xl font-bold text-foreground mb-1"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            Browse Properties
          </motion.h1>
          <motion.p
            className="text-muted-foreground mb-6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            Find your perfect rental home from verified owner listings
          </motion.p>

          <motion.div
            className="flex gap-2"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by title, area, city..."
                className="pl-10 bg-white/80 dark:bg-black/30 backdrop-blur-sm border-border/50"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>
            <Button
              variant="outline"
              onClick={() => setShowFilters(!showFilters)}
              className="bg-white/80 dark:bg-black/30 backdrop-blur-sm"
            >
              <SlidersHorizontal className="w-4 h-4 mr-2" />
              <span className="hidden sm:inline">Filters</span>
              {hasFilters && <Badge className="ml-2 bg-primary text-primary-foreground h-5 w-5 p-0 flex items-center justify-center text-xs">!</Badge>}
            </Button>
          </motion.div>

          <AnimatePresence>
            {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="mt-4 glass-card">
                <CardContent className="p-4 sm:p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">City</label>
                      <Select value={filters.city || '_all'} onValueChange={(v) => setFilters(f => ({ ...f, city: v === '_all' ? undefined : v }))}>
                        <SelectTrigger><SelectValue placeholder="All Cities" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_all">All Cities</SelectItem>
                          {cities.map(c => <SelectItem key={c.name} value={c.name}>{c.name} ({c.count})</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Property Type</label>
                      <Select value={filters.propertyType || '_all'} onValueChange={(v) => setFilters(f => ({ ...f, propertyType: v === '_all' ? undefined : v as any }))}>
                        <SelectTrigger><SelectValue placeholder="All Types" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_all">All Types</SelectItem>
                          {PROPERTY_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">BHK</label>
                      <Select value={filters.bhkType || '_all'} onValueChange={(v) => setFilters(f => ({ ...f, bhkType: v === '_all' ? undefined : v }))}>
                        <SelectTrigger><SelectValue placeholder="Any BHK" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_all">Any BHK</SelectItem>
                          {BHK_TYPES.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Furnishing</label>
                      <Select value={filters.furnishing || '_all'} onValueChange={(v) => setFilters(f => ({ ...f, furnishing: v === '_all' ? undefined : v as any }))}>
                        <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_all">Any</SelectItem>
                          {FURNISHING_OPTIONS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Min Rent (₹)</label>
                      <Input type="number" placeholder="e.g. 5000" value={filters.minRent || ''} onChange={(e) => setFilters(f => ({ ...f, minRent: e.target.value ? Number(e.target.value) : undefined }))} />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Max Rent (₹)</label>
                      <Input type="number" placeholder="e.g. 50000" value={filters.maxRent || ''} onChange={(e) => setFilters(f => ({ ...f, maxRent: e.target.value ? Number(e.target.value) : undefined }))} />
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button size="sm" onClick={clearFilters} variant="outline"><X className="w-3 h-3 mr-1" />Clear Filters</Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!loading && (
          <motion.div
            className="flex items-center justify-between mb-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{properties.length}</span> properties found
            </p>
          </motion.div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <div className="h-52 skeleton-shimmer" />
                <CardContent className="p-4 space-y-3">
                  <div className="h-4 skeleton-shimmer rounded w-3/4" />
                  <div className="h-3 skeleton-shimmer rounded w-1/2" />
                  <div className="h-3 skeleton-shimmer rounded w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : properties.length === 0 ? (
          <motion.div
            className="text-center py-20"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
          >
            <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <motion.div animate={{ y: [0, -5, 0] }} transition={{ duration: 2, repeat: Infinity }}>
                <Search className="w-8 h-8 text-muted-foreground" />
              </motion.div>
            </div>
            <h3 className="text-lg font-semibold mb-2">No properties found</h3>
            <p className="text-muted-foreground mb-4">Try adjusting your filters or search query</p>
            <Button variant="outline" onClick={clearFilters}>Clear All Filters</Button>
          </motion.div>
        ) : (
          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" staggerDelay={0.07}>
            {properties.map((p) => (
              <StaggerItem key={p.id}>
                <PropertyCard property={p} />
              </StaggerItem>
            ))}
          </StaggerContainer>
        )}
      </div>
    </div>
  );
}