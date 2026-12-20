'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  MapPin,
  Shield,
  Users,
  Zap,
  Star,
  Building2,
  ArrowRight,
  Search,
  IndianRupee,
  Key,
  TrendingUp,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useUIStore, useAuthStore } from '@/store';

import { HeroCarousel } from '@/components/animations/HeroCarousel';
import { TestimonialCarousel } from '@/components/animations/TestimonialCarousel';
import { AnimatedCityGrid } from '@/components/animations/AnimatedCityGrid';
import { AnimatedCounter } from '@/components/animations/AnimatedCounter';
import { ScrollReveal, StaggerContainer, StaggerItem } from '@/components/animations/ScrollReveal';

interface CityInfo {
  name: string;
  count: number;
}

const WHY_US_FEATURES = [
  {
    icon: IndianRupee,
    title: 'No Brokerage',
    description: 'Connect directly with property owners. Save thousands in brokerage fees on every rental.',
    gradient: 'from-emerald-500/15 to-emerald-500/5',
    iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  },
  {
    icon: Shield,
    title: 'Verified Listings',
    description: 'Every property is listed directly by verified owners so you can browse and book with confidence.',
    gradient: 'from-blue-500/15 to-blue-500/5',
    iconBg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  },
  {
    icon: Users,
    title: 'Direct Contact',
    description: 'Get in touch with owners instantly via phone or WhatsApp. No middlemen, no delays.',
    gradient: 'from-violet-500/15 to-violet-500/5',
    iconBg: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
  },
  {
    icon: Zap,
    title: 'Instant Search',
    description: 'Powerful filters let you find the perfect home by city, budget, BHK type, and more in seconds.',
    gradient: 'from-amber-500/15 to-amber-500/5',
    iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: Search,
    title: 'Search & Explore',
    description: 'Browse properties by city, budget, BHK, furnishing, and more with powerful filters.',
  },
  {
    step: '02',
    icon: Key,
    title: 'Connect with Owner',
    description: 'Contact property owners directly via phone or WhatsApp. No broker involved.',
  },
  {
    step: '03',
    icon: TrendingUp,
    title: 'Visit & Negotiate',
    description: 'Schedule visits, negotiate terms, and finalize the deal on your own terms.',
  },
  {
    step: '04',
    icon: Clock,
    title: 'Move In',
    description: 'Sign the agreement and move into your new home. It\'s that simple!',
  },
];



export default function HomePage() {
  const { navigate } = useUIStore();
  const { isAuthenticated, user } = useAuthStore();
  const [cities, setCities] = useState<CityInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ properties: 0, cities: 0, tenants: 0, rating: 0 });

  useEffect(() => {
    async function fetchData() {
      try {
        const cityRes = await fetch('/api/cities');
        let cityData: CityInfo[] = [];
        if (cityRes.ok) {
          const cd = await cityRes.json();
          cityData = Array.isArray(cd) ? cd : [];
          setCities(cityData);
        }

        const propCount = 50; // default stat value
        setStats({
          properties: propCount,
          cities: cityData.length || 1,
          tenants: Math.max(0, Math.floor(propCount * 0.7)),
          rating: 4.8,
        });
      } catch {
        // silent
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  return (
    <div className="overflow-x-hidden">
      {/* ===== HERO CAROUSEL ===== */}
      <HeroCarousel />

      {/* ===== ANIMATED STATS BAR ===== */}
      <section className="relative -mt-1">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            className="bg-card border border-border rounded-2xl shadow-xl p-6 sm:p-8 -mt-10 relative z-20"
            initial={{ opacity: 0, y: 40 }}
            animate={loading ? {} : { opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: 'easeOut' }}
          >
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
              {[
                { label: 'Properties Listed', value: stats.properties, icon: Building2, suffix: '+' },
                { label: 'Cities', value: stats.cities, icon: MapPin, suffix: '+' },
                { label: 'Active Renters', value: stats.tenants, icon: Users, suffix: '+' },
                { label: 'Avg Rating', value: stats.rating, icon: Star, suffix: '/5', prefix: '' },
              ].map((stat, i) => (
                <motion.div
                  key={stat.label}
                  className="flex items-center gap-3"
                  initial={{ opacity: 0, y: 20 }}
                  animate={loading ? {} : { opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 + i * 0.1 }}
                >
                  <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <stat.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xl sm:text-2xl font-bold">
                      {stat.label === 'Avg Rating' ? (
                        <AnimatedCounter target={stat.value} duration={1.5} suffix={stat.suffix} className="text-xl sm:text-2xl font-bold" />
                      ) : (
                        <AnimatedCounter target={stat.value} duration={2} suffix={stat.suffix} className="text-xl sm:text-2xl font-bold" />
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ===== HOW IT WORKS ===== */}
      <section className="py-16 sm:py-20 bg-muted/30 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 pointer-events-none">
          <motion.div
            className="absolute top-10 right-10 w-64 h-64 bg-primary/5 rounded-full blur-3xl"
            animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute bottom-10 left-10 w-48 h-48 bg-primary/5 rounded-full blur-3xl"
            animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.5, 0.2] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          />
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <ScrollReveal variant="fadeUp" className="text-center mb-14">
            <Badge variant="secondary" className="mb-2">
              <Zap className="w-3.5 h-3.5 mr-1" />
              How It Works
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold">Rent Your Dream Home in 4 Steps</h2>
            <p className="text-muted-foreground mt-1 max-w-xl mx-auto">
              Our simple process gets you from search to move-in faster than any broker ever could
            </p>
          </ScrollReveal>

          <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" staggerDelay={0.12}>
            {HOW_IT_WORKS.map((step, i) => (
              <StaggerItem key={step.step}>
                <motion.div
                  whileHover={{ y: -6 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                >
                  <Card className="relative overflow-hidden border-border/50 hover:shadow-lg transition-shadow duration-300 group h-full">
                    {/* Step number */}
                    <div className="absolute top-4 right-4 text-5xl font-black text-primary/[0.06] leading-none select-none">
                      {step.step}
                    </div>
                    <CardContent className="p-6 relative">
                      {/* Animated icon container */}
                      <motion.div
                        className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 transition-colors"
                        whileHover={{ rotate: [0, -10, 10, 0] }}
                        transition={{ duration: 0.5 }}
                      >
                        <step.icon className="w-6 h-6 text-primary" />
                      </motion.div>
                      <h3 className="font-semibold text-base mb-1.5">{step.title}</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{step.description}</p>
                      {/* Connector line (not on last item) */}
                      {i < HOW_IT_WORKS.length - 1 && (
                        <div className="hidden lg:block absolute top-1/2 -right-3 w-6 h-px bg-border" />
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ===== POPULAR CITIES ===== */}
      <section className="py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal variant="fadeUp" className="text-center mb-10">
            <Badge variant="secondary" className="mb-2">
              <MapPin className="w-3.5 h-3.5 mr-1" />
              Locations
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold">Popular Cities</h2>
            <p className="text-muted-foreground mt-1">
              Explore rental properties across cities with active listings
            </p>
          </ScrollReveal>

          <AnimatedCityGrid cities={cities} />
        </div>
      </section>

      {/* ===== WHY CHOOSE US ===== */}
      <section className="py-16 sm:py-20 bg-muted/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal variant="fadeUp" className="text-center mb-12">
            <Badge variant="secondary" className="mb-2">
              <Star className="w-3.5 h-3.5 mr-1" />
              Why Rental Connect
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold">Why Choose Us</h2>
            <p className="text-muted-foreground mt-1 max-w-xl mx-auto">
              Everything you need for a seamless rental experience
            </p>
          </ScrollReveal>

          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" staggerDelay={0.1}>
            {WHY_US_FEATURES.map((feature) => (
              <StaggerItem key={feature.title}>
                <motion.div
                  whileHover={{ y: -5, scale: 1.01 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                >
                  <Card className={`bg-gradient-to-br ${feature.gradient} border-border/50 hover:shadow-lg transition-shadow duration-300 h-full overflow-hidden group relative`}>
                    {/* Shine effect on hover */}
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none">
                      <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-white/15 to-transparent rotate-12 group-hover:translate-x-[100%] transition-transform duration-1000" />
                    </div>
                    <CardContent className="p-6 flex flex-col items-center text-center gap-4 relative">
                      <motion.div
                        className={`w-14 h-14 rounded-2xl ${feature.iconBg} flex items-center justify-center`}
                        whileHover={{ rotate: [0, -10, 10, 0] }}
                        transition={{ duration: 0.5 }}
                      >
                        <feature.icon className="w-7 h-7" />
                      </motion.div>
                      <div>
                        <h3 className="font-semibold text-base mb-1">{feature.title}</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {feature.description}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* ===== TESTIMONIAL CAROUSEL ===== */}
      <TestimonialCarousel />

      {/* ===== CTA SECTION ===== */}
      <section className="py-16 sm:py-20 relative overflow-hidden">
        <div className="absolute inset-0 hero-gradient opacity-60" />
        <div className="absolute inset-0">
          <motion.div
            className="absolute top-0 right-0 w-80 h-80 bg-emerald-300/20 rounded-full blur-3xl"
            animate={{ scale: [1, 1.2, 1], x: [0, 30, 0] }}
            transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute bottom-0 left-0 w-64 h-64 bg-teal-300/20 rounded-full blur-3xl"
            animate={{ scale: [1, 1.15, 1], x: [0, -20, 0] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          />
        </div>

        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <ScrollReveal variant="blurIn" duration={0.7}>
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Ready to Find Your Next Home?
            </h2>
            <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto">
              Join thousands of happy tenants and property owners. Start your rental journey today — no brokerage, no hassle.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Button size="lg" className="h-13 px-10 rounded-xl text-base shadow-lg" onClick={() => navigate('properties')}>
                  Browse Properties
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </motion.div>
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Button
                  variant="outline"
                  size="lg"
                  className="h-13 px-10 rounded-xl text-base bg-white/60 backdrop-blur-sm border-emerald-200 dark:border-emerald-800 hover:bg-white/80"
                  onClick={() => navigate(isAuthenticated && user?.role === 'owner' ? 'post-property' : 'register')}
                >
                  <Building2 className="w-4 h-4 mr-1.5" />
                  List Property Free
                </Button>
              </motion.div>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}