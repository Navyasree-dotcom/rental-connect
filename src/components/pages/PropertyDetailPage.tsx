'use client';

import { useState, useEffect, useCallback, useTransition } from 'react';
import { useUIStore, useAuthStore, useFavoritesStore } from '@/store';
import type { Property, Rating } from '@/types';
import { formatCurrency, formatDate, parseImages, PLACEHOLDER_IMAGES, cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { StarRating, StarDisplay } from '@/components/ui/star-rating';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import {
  ArrowLeft,
  LogIn,
  MapPin,
  Phone,
  Mail,
  Heart,
  Share2,
  Copy,
  BedDouble,
  Car,
  Calendar,
  IndianRupee,
  Home,
  Building2,
  Check,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export default function PropertyDetailPage() {
  const { selectedPropertyId, navigate } = useUIStore();
  const { isAuthenticated, user } = useAuthStore();
  const { toggleFavorite, isFavorite } = useFavoritesStore();

  const [property, setProperty] = useState<Property | null>(null);
  const [fetchError, setFetchError] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [, startTransition] = useTransition();
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [avgRating, setAvgRating] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [userRating, setUserRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  const hasId = !!selectedPropertyId;
  const loading = hasId && !property && !fetchError;
  const error = !hasId || fetchError;

  // Helper to record property views with session tracking and deduplication
  const recordPropertyView = useCallback(async (propertyId: string) => {
    try {
      // Check if already viewed in this session
      const viewedKey = 'rc-viewed-props';
      const viewedStr = sessionStorage.getItem(viewedKey);
      const viewedSet: Set<string> = viewedStr ? new Set(JSON.parse(viewedStr)) : new Set();
      if (viewedSet.has(propertyId)) return; // Already viewed this session

      // Get or create sessionId
      let sessionId = sessionStorage.getItem('rc-session-id');
      if (!sessionId) {
        sessionId = `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem('rc-session-id', sessionId);
      }

      const payload: Record<string, string> = { propertyId, sessionId };
      if (user?.id) payload.userId = user.id;

      const res = await fetch('/api/property-views', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        viewedSet.add(propertyId);
        sessionStorage.setItem(viewedKey, JSON.stringify([...viewedSet]));
      }
    } catch {
      // Silently fail - view tracking is not critical
    }
  }, [user?.id]);

  useEffect(() => {
    if (!selectedPropertyId) return;
    let cancelled = false;
    startTransition(() => {
      setFetchError(false);
      setProperty(null);
      setActiveImageIndex(0);
    });
    fetch(`/api/properties/${selectedPropertyId}`)
      .then((res) => { if (!res.ok) throw new Error('Not found'); return res.json(); })
      .then((data: Property) => {
        if (!cancelled) setProperty(data);
        // Record property view
        recordPropertyView(selectedPropertyId);
      })
      .catch(() => { if (!cancelled) setFetchError(true); });
    return () => { cancelled = true; };
  }, [selectedPropertyId]);

  // Fetch ratings when property loads
  useEffect(() => {
    if (!selectedPropertyId) return;
    let cancelled = false;
    fetch(`/api/ratings?propertyId=${selectedPropertyId}`)
      .then(r => r.json())
      .then((data: { ratings: Rating[]; avgRating: number; ratingCount: number }) => {
        if (!cancelled) {
          setRatings(data.ratings);
          setAvgRating(data.avgRating);
          setRatingCount(data.ratingCount);
          // Find user's existing rating
          if (user?.id) {
            const existing = data.ratings.find(r => r.userId === user.id);
            if (existing) setUserRating(existing.stars);
          }
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [selectedPropertyId, user?.id]);

  const images = property ? parseImages(property.images) : [];
  const displayImages = images.length > 0 ? images : PLACEHOLDER_IMAGES;

  const handlePrevImage = useCallback(() => {
    setActiveImageIndex((prev) => prev === 0 ? displayImages.length - 1 : prev - 1);
  }, [displayImages.length]);

  const handleNextImage = useCallback(() => {
    setActiveImageIndex((prev) => prev === displayImages.length - 1 ? 0 : prev + 1);
  }, [displayImages.length]);

  const handleCopyAddress = useCallback(async () => {
    if (!property) return;
    try { await navigator.clipboard.writeText(property.address); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  }, [property]);

  const handleShare = useCallback(async () => {
    if (!property) return;
    const shareData = { title: property.title, text: `${property.title} - ${formatCurrency(property.rent)}/mo in ${property.area}, ${property.city}`, url: window.location.href };
    if (navigator.share) {
      try { await navigator.share(shareData); } catch { /* cancelled */ }
    } else {
      try { await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
    }
  }, [property]);

  const favorited = property ? isFavorite(property.id) : false;

  const parkingLabel = (type: string) => ({ none: 'None', car: 'Car', bike: 'Bike', both: 'Car & Bike' }[type] || type);
  const furnishingLabel = (status: string) => ({ 'unfurnished': 'Unfurnished', 'semi-furnished': 'Semi-Furnished', 'fully-furnished': 'Fully Furnished' }[status] || status);

  const canRate = isAuthenticated && user?.role === 'tenant' && property?.ownerId !== user?.id;
  const isOwner = isAuthenticated && user?.id === property?.ownerId;

  const handleRate = useCallback(async (stars: number) => {
    if (!user?.id || !selectedPropertyId || submittingRating) return;
    setUserRating(stars);
    setSubmittingRating(true);
    try {
      const res = await fetch('/api/ratings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, propertyId: selectedPropertyId, stars, comment: ratingComment || undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        setAvgRating(data.avgRating);
        setRatingCount(data.ratingCount);
        setRatings(prev => {
          const filtered = prev.filter(r => r.userId !== user.id);
          return [{ id: data.id, userId: user.id, propertyId: selectedPropertyId, stars, comment: ratingComment || undefined, createdAt: data.createdAt, userName: user.name }, ...filtered];
        });
        toast.success('Rating submitted!');
      } else {
        toast.error(data.error || 'Failed to submit rating.');
      }
    } catch {
      toast.error('Network error. Please try again.');
    } finally {
      setSubmittingRating(false);
    }
  }, [user?.id, selectedPropertyId, submittingRating, ratingComment, user?.name]);

  // Loading skeleton
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Button variant="ghost" className="mb-6 gap-2"><ArrowLeft className="size-4" /><span className="invisible">Back</span></Button>
          <Skeleton className="mb-4 h-[300px] w-full rounded-xl sm:h-[420px] lg:h-[480px]" />
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <Skeleton className="h-8 w-3/4" /><Skeleton className="h-5 w-1/2" />
            </div>
            <div className="space-y-4">
              <Skeleton className="h-48 w-full rounded-xl" /><Skeleton className="h-12 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="flex flex-col items-center gap-4 py-10">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted"><Home className="size-8 text-muted-foreground" /></div>
            <h2 className="text-xl font-semibold">Property not found</h2>
            <p className="text-sm text-muted-foreground">The property you&apos;re looking for doesn&apos;t exist or has been removed.</p>
            <Button onClick={() => navigate('properties')} className="mt-2 gap-2"><ArrowLeft className="size-4" />Back to Properties</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Button variant="ghost" onClick={() => navigate('properties')} className="mb-6 gap-2 text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />Back to Properties
        </Button>

        {/* Image Gallery */}
        <div className="space-y-3">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-muted">
            <img src={displayImages[activeImageIndex]} alt={`${property.title} - Image ${activeImageIndex + 1}`} className="size-full object-cover" />
            {displayImages.length > 1 && (
              <>
                <Button variant="secondary" size="icon" onClick={handlePrevImage} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 text-white hover:bg-black/60"><ChevronLeft className="size-5" /></Button>
                <Button variant="secondary" size="icon" onClick={handleNextImage} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/40 text-white hover:bg-black/60"><ChevronRight className="size-5" /></Button>
              </>
            )}
            <div className="absolute bottom-3 right-3 rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white">{activeImageIndex + 1} / {displayImages.length}</div>
          </div>
          {displayImages.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {displayImages.map((img, idx) => (
                <button key={idx} onClick={() => setActiveImageIndex(idx)} className={cn('relative size-16 shrink-0 overflow-hidden rounded-lg sm:size-20', 'ring-2 ring-offset-2 transition-all', idx === activeImageIndex ? 'ring-primary ring-offset-background' : 'ring-transparent opacity-70 hover:opacity-100')}>
                  <img src={img} alt={`Thumbnail ${idx + 1}`} className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content grid */}
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div>
              <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{property.title}</h1>
              <div className="mt-2 flex items-center gap-1.5 text-muted-foreground">
                <MapPin className="size-4 shrink-0" />
                <span className="text-sm sm:text-base">{property.area}, {property.city}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="secondary" className="capitalize"><Building2 className="mr-1 size-3" />{property.propertyType}</Badge>
                {property.bhkType && <Badge variant="secondary"><BedDouble className="mr-1 size-3" />{property.bhkType}</Badge>}
                <Badge variant="outline">{furnishingLabel(property.furnishing)}</Badge>
                <Badge variant={property.status === 'available' ? 'default' : 'secondary'}>{property.status === 'available' ? 'Available' : 'Rented'}</Badge>
              </div>
            </div>
            <Separator />

            {/* Key details */}
            <div>
              <h2 className="mb-4 text-lg font-semibold">Property Details</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                <Card className="gap-0 rounded-xl border py-0"><CardContent className="p-4"><div className="flex items-center gap-2 text-muted-foreground"><IndianRupee className="size-4" /><span className="text-xs font-medium uppercase tracking-wide">Rent</span></div><p className="mt-1 text-lg font-bold text-primary">{formatCurrency(property.rent)}<span className="ml-1 text-xs font-normal text-muted-foreground">/mo</span></p></CardContent></Card>
                <Card className="gap-0 rounded-xl border py-0"><CardContent className="p-4"><div className="flex items-center gap-2 text-muted-foreground"><IndianRupee className="size-4" /><span className="text-xs font-medium uppercase tracking-wide">Deposit</span></div><p className="mt-1 text-lg font-bold">{property.deposit ? formatCurrency(property.deposit) : '—'}</p></CardContent></Card>
                <Card className="gap-0 rounded-xl border py-0"><CardContent className="p-4"><div className="flex items-center gap-2 text-muted-foreground"><BedDouble className="size-4" /><span className="text-xs font-medium uppercase tracking-wide">BHK</span></div><p className="mt-1 text-lg font-bold">{property.bhkType || '—'}</p></CardContent></Card>
                <Card className="gap-0 rounded-xl border py-0"><CardContent className="p-4"><div className="flex items-center gap-2 text-muted-foreground"><Car className="size-4" /><span className="text-xs font-medium uppercase tracking-wide">Parking</span></div><p className="mt-1 text-lg font-bold capitalize">{parkingLabel(property.parking)}</p></CardContent></Card>
                <Card className="gap-0 rounded-xl border py-0"><CardContent className="p-4"><div className="flex items-center gap-2 text-muted-foreground"><Calendar className="size-4" /><span className="text-xs font-medium uppercase tracking-wide">Available</span></div><p className="mt-1 text-lg font-bold">{property.availableFrom ? formatDate(property.availableFrom) : 'Immediately'}</p></CardContent></Card>
              </div>
            </div>
            <Separator />

            <div>
              <h2 className="mb-3 text-lg font-semibold">Description</h2>
              {property.description ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{property.description}</p>
              ) : (
                <p className="text-sm text-muted-foreground italic">No description provided for this property.</p>
              )}
            </div>

            <div>
              <h2 className="mb-2 text-lg font-semibold">Address</h2>
              <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-4">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">{property.address}</p>
              </div>
            </div>

            {/* Ratings Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Ratings & Reviews</h2>
                <StarDisplay rating={avgRating} count={ratingCount} size="md" />
              </div>

              {/* Tenant: Rate this property */}
              {canRate && (
                <Card className="mb-4 border-primary/30 bg-primary/5">
                  <CardContent className="p-4">
                    <p className="text-sm font-medium mb-3">Rate this property</p>
                    <div className="flex items-center gap-3 mb-3">
                      <StarRating rating={userRating} size="lg" interactive onRate={handleRate} />
                      {userRating > 0 && <span className="text-sm font-medium text-amber-500">{userRating}/5</span>}
                    </div>
                    <Textarea
                      value={ratingComment}
                      onChange={e => setRatingComment(e.target.value)}
                      placeholder="Write a short review (optional)..."
                      rows={2}
                      className="text-sm"
                    />
                    <Button
                      size="sm"
                      className="mt-2"
                      disabled={userRating === 0 || submittingRating}
                      onClick={() => handleRate(userRating)}
                    >
                      {submittingRating ? 'Submitting...' : userRating > 0 && ratings.find(r => r.userId === user?.id) ? 'Update Rating' : 'Submit Rating'}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Owner: view ratings */}
              {isOwner && ratingCount > 0 && (
                <p className="text-sm text-muted-foreground mb-3">Tenants have rated your property {ratingCount} time{ratingCount > 1 ? 's' : ''}.</p>
              )}

              {/* Ratings list */}
              {ratings.length > 0 ? (
                <div className="space-y-3">
                  {ratings.map(r => (
                    <Card key={r.id} className="py-0">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                              {r.userName?.charAt(0).toUpperCase() || 'U'}
                            </div>
                            <div>
                              <p className="text-sm font-medium">{r.userName || 'Anonymous'}</p>
                              <p className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</p>
                            </div>
                          </div>
                          <StarRating rating={r.stars} size="sm" />
                        </div>
                        {r.comment && <p className="mt-2 text-sm text-muted-foreground">{r.comment}</p>}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">No ratings yet. {canRate ? 'Be the first to rate!' : ''}</p>
              )}
            </div>
          </div>

          {/* Contact sidebar */}
          <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <Card className="py-0">
              <CardContent className="p-6">
                <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Listed by</h3>
                {isAuthenticated ? (
                  <>
                    <p className="mt-2 text-xl font-bold">{property.ownerName}</p>
                    {property.phone && <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Phone className="size-4" /><span>{property.phone}</span></div>}
                    {property.email && <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><Mail className="size-4" /><span>{property.email}</span></div>}
                  </>
                ) : (
                  <div className="mt-3 flex items-center gap-2 rounded-lg bg-muted/60 px-4 py-3">
                    <Phone className="size-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">******</span>
                    <Mail className="ml-2 size-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">******</span>
                  </div>
                )}
                <p className="mt-3 text-xs text-muted-foreground">Posted {formatDate(property.createdAt)}</p>
              </CardContent>
            </Card>

            {isAuthenticated ? (
              <div className="space-y-3">
                {property.phone && (
                  <Button asChild variant="default" className="w-full gap-2" size="lg">
                    <a href={`tel:${property.phone}`}><Phone className="size-4" />Call Owner</a>
                  </Button>
                )}
                {property.whatsapp && (
                  <Button asChild variant="outline" className="w-full gap-2" size="lg">
                    <a href={`https://wa.me/${property.whatsapp.replace(/[^0-9+]/g, '')}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" />WhatsApp</a>
                  </Button>
                )}
                {property.email && (
                  <Button asChild variant="outline" className="w-full gap-2" size="lg">
                    <a href={`mailto:${property.email}`}><Mail className="size-4" />Email Owner</a>
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <Button className="w-full gap-2" size="lg" onClick={() => navigate('register')}>
                  <LogIn className="size-4" />Register to View Owner Details
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Already have an account?{' '}
                  <button onClick={() => navigate('login')} className="text-primary font-medium hover:underline">Login</button>
                </p>
              </div>
            )}

            <Separator />

            <div className="space-y-2">
              <Button variant={favorited ? 'secondary' : 'outline'} className={cn('w-full gap-2', favorited && 'text-red-500')} onClick={() => toggleFavorite(property.id)} disabled={!isAuthenticated}>
                <Heart className={cn('size-4', favorited ? 'fill-red-500 text-red-500' : '')} />
                {favorited ? 'Saved to Favorites' : 'Save to Favorites'}
              </Button>
              <Button variant="outline" className="w-full gap-2" onClick={handleShare}>
                <Share2 className="size-4" />Share Property
              </Button>
              <Button variant="outline" className="w-full gap-2" onClick={handleCopyAddress}>
                {copied ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
                {copied ? 'Address Copied!' : 'Copy Address'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}