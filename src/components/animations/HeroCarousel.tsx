'use client';

import { motion } from 'framer-motion';
import { Search, ArrowRight, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUIStore, useAuthStore } from '@/store';

export function HeroCarousel() {
  const { navigate, searchQuery, setSearchQuery } = useUIStore();
  const { isAuthenticated, user } = useAuthStore();

  const handleSearch = () => {
    if (searchQuery.trim()) navigate('properties');
  };

  return (
    <section className="hero-gradient relative overflow-hidden min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] flex items-center">
      {/* Animated background decorations */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-10 left-10 w-72 h-72 bg-emerald-400 rounded-full blur-3xl" />
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-emerald-300 rounded-full blur-3xl" />
        <motion.div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full border border-emerald-300/20"
          animate={{ scale: [1, 1.15, 1], opacity: [0.1, 0.25, 0.1] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute top-1/3 left-1/4 w-[300px] h-[300px] rounded-full border border-emerald-400/15"
          animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        />
      </div>

      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-36 text-center">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-900 text-white text-xs font-medium mb-6 dark:bg-white dark:text-neutral-900">
            <motion.span animate={{ rotate: [0, 15, -15, 0] }} transition={{ duration: 2, repeat: Infinity }}>✨</motion.span>
            India&apos;s No-Broker Rental Platform
          </span>
        </motion.div>

        <motion.h1
          className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-tight"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15 }}
        >
          Find Your Perfect
          <span className="block text-primary mt-1">Rental Home</span>
        </motion.h1>

        <motion.p
          className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          No brokerage. No middlemen. Connect directly with property owners
          and find your next home in minutes.
        </motion.p>

        <motion.div
          className="max-w-2xl mx-auto mb-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.45 }}
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="Search by city, area, or property type..."
                className="pl-10 h-12 text-base bg-white/80 backdrop-blur-sm border-emerald-200 dark:border-emerald-800 rounded-lg"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>
            <Button size="lg" className="h-12 px-8 rounded-lg text-base" onClick={handleSearch}>
              <Search className="w-4 h-4 mr-2" /> Search
            </Button>
          </div>
        </motion.div>

        <motion.div
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
        >
          <Button size="lg" className="h-12 px-8 rounded-lg text-base" onClick={() => navigate('properties')}>
            Browse Properties <ArrowRight className="w-4 h-4 ml-1" />
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="h-12 px-8 rounded-lg text-base bg-white/60 backdrop-blur-sm border-emerald-200 dark:border-emerald-800 hover:bg-white/80"
            onClick={() => navigate(isAuthenticated && user?.role === 'owner' ? 'post-property' : 'register')}
          >
            <Building2 className="w-4 h-4 mr-2" /> List Your Property
          </Button>
        </motion.div>
      </div>
    </section>
  );
}