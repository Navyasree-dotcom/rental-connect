'use client';

import { useState } from 'react';
import { Heart, MapPin, BedDouble, Car, LogIn, UserPlus, Star } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useUIStore, useAuthStore, useFavoritesStore } from '@/store';
import { formatRent, parseImages, cn, PLACEHOLDER_IMAGES } from '@/lib/utils';
import type { Property } from '@/types';
import { StarRating } from '@/components/ui/star-rating';

interface PropertyCardProps {
  property: Property;
  compact?: boolean;
}

export function PropertyCard({ property, compact = false }: PropertyCardProps) {
  const { navigate } = useUIStore();
  const { isAuthenticated } = useAuthStore();
  const { toggleFavorite, favorites } = useFavoritesStore();
  const [authPopup, setAuthPopup] = useState(false);
  const images = parseImages(property.images);
  const isFav = favorites.includes(property.id);
  const coverImage = images.length > 0 ? images[0] : PLACEHOLDER_IMAGES[Math.abs(property.title.charCodeAt(0)) % PLACEHOLDER_IMAGES.length];

  const handleCardClick = () => {
    if (!isAuthenticated) {
      setAuthPopup(true);
      return;
    }
    navigate('property', property.id);
  };

  return (
    <>
    <Card
      className="overflow-hidden group cursor-pointer border-border/60 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 bg-card relative card-shine"
      onClick={handleCardClick}
    >
      <div className={cn('relative overflow-hidden', compact ? 'h-40' : 'h-52')}>
        <img
          src={coverImage}
          alt={property.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
          <Badge className="bg-primary/90 text-primary-foreground backdrop-blur-sm text-xs">
            {property.propertyType.charAt(0).toUpperCase() + property.propertyType.slice(1)}
          </Badge>
          {property.bhkType && (
            <Badge className="bg-white/90 text-foreground backdrop-blur-sm text-xs">
              {property.bhkType}
            </Badge>
          )}
          <Badge variant={property.status === 'available' ? 'default' : 'secondary'} className="backdrop-blur-sm text-xs">
            {property.status === 'available' ? 'Available' : 'Rented'}
          </Badge>
        </div>
        <div className="absolute top-3 right-3">
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              'rounded-full bg-white/90 backdrop-blur-sm hover:bg-white h-8 w-8',
              isFav && 'text-rose-500'
            )}
            onClick={(e) => {
              e.stopPropagation();
              if (!isAuthenticated) { navigate('login'); return; }
              toggleFavorite(property.id);
            }}
          >
            <Heart className={cn('w-4 h-4', isFav && 'fill-current')} />
          </Button>
        </div>
        <div className="absolute bottom-3 left-3">
          <p className="text-white font-bold text-lg drop-shadow-lg">
            {formatRent(property.rent)}/mo
          </p>
        </div>
      </div>

      <CardContent className="p-4 space-y-2.5">
        <h3 className="font-semibold text-sm line-clamp-1 group-hover:text-primary transition-colors">
          {property.title}
        </h3>
        <div className="flex items-center gap-1 text-muted-foreground">
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs truncate">{property.area}, {property.city}</span>
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {property.bhkType && (
            <span className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" />{property.bhkType}</span>
          )}
          {property.parking !== 'none' && (
            <span className="flex items-center gap-1"><Car className="w-3.5 h-3.5" />{property.parking}</span>
          )}
        </div>

        {!compact && property.deposit && (
          <div className="pt-2 border-t border-border/50">
            <span className="text-xs text-muted-foreground">
              Deposit: {formatRent(property.deposit)}
            </span>
          </div>
        )}
        {(property.avgRating ?? 0) > 0 && (
          <div className="flex items-center gap-1.5">
            <StarRating rating={property.avgRating ?? 0} size="sm" />
            <span className="text-xs text-muted-foreground">{property.avgRating}{(property.ratingCount ?? 0) > 0 ? ` (${property.ratingCount})` : ''}</span>
          </div>
        )}
      </CardContent>
    </Card>

    <Dialog open={authPopup} onOpenChange={setAuthPopup}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registration Required</DialogTitle>
          <DialogDescription>
            Please register or log in to view full property details and contact the owner.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 pt-2">
          <Button className="w-full gap-2" size="lg" onClick={() => { setAuthPopup(false); navigate('login'); }}>
            <LogIn className="size-4" />Login
          </Button>
          <Button variant="outline" className="w-full gap-2" size="lg" onClick={() => { setAuthPopup(false); navigate('register'); }}>
            <UserPlus className="size-4" />Create Account
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}