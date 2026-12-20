'use client';

import { motion } from 'framer-motion';
import { MapPin, Building2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useUIStore } from '@/store';

interface CityInfo {
  name: string;
  count: number;
}

const CITY_GRADIENTS = [
  'from-emerald-500/10 to-teal-500/5',
  'from-cyan-500/10 to-blue-500/5',
  'from-amber-500/10 to-orange-500/5',
  'from-rose-500/10 to-pink-500/5',
  'from-violet-500/10 to-purple-500/5',
  'from-lime-500/10 to-green-500/5',
  'from-sky-500/10 to-indigo-500/5',
  'from-fuchsia-500/10 to-pink-500/5',
];

const CITY_ICON_COLORS = [
  'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
  'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  'bg-violet-500/15 text-violet-600 dark:text-violet-400',
  'bg-lime-500/15 text-lime-600 dark:text-lime-400',
  'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400',
];

export function AnimatedCityGrid({ cities }: { cities: CityInfo[] }) {
  const { navigate } = useUIStore();

  if (cities.length === 0) {
    return (
      <div className="text-center py-12">
        <MapPin className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
        <p className="text-muted-foreground">No cities yet. Add a property to see cities appear here!</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {cities.map((city, index) => {
        const gradientClass = CITY_GRADIENTS[index % CITY_GRADIENTS.length];
        const iconColorClass = CITY_ICON_COLORS[index % CITY_ICON_COLORS.length];

        return (
          <motion.div
            key={city.name}
            initial={{ opacity: 0, y: 25, scale: 0.95 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45, delay: index * 0.06 }}
            whileHover={{ y: -4, scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Card
              className={`cursor-pointer bg-gradient-to-br ${gradientClass} border-border/50 hover:shadow-lg transition-shadow duration-300 group overflow-hidden relative`}
              onClick={() => navigate('city', city.name)}
            >
              {/* Subtle animated shine */}
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-white/20 to-transparent rotate-12 translate-x-[-50%] group-hover:translate-x-[100%] transition-transform duration-700" />
              </div>
              <CardContent className="flex flex-col items-center justify-center py-6 gap-3 relative">
                <motion.div
                  className={`w-12 h-12 rounded-2xl ${iconColorClass} flex items-center justify-center`}
                  whileHover={{ rotate: [0, -10, 10, 0] }}
                  transition={{ duration: 0.5 }}
                >
                  <Building2 className="w-6 h-6" />
                </motion.div>
                <span className="font-medium text-sm text-center">{city.name}</span>
                <Badge variant="secondary" className="text-xs">
                  {city.count} {city.count === 1 ? 'property' : 'properties'}
                </Badge>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}