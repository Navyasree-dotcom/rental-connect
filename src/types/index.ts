export type UserRole = 'owner' | 'tenant' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: UserRole;
  status?: string;
  lastLoginAt?: string | null;
  loginCount?: number;
  createdAt: string;
  updatedAt: string;
  /**
   * Bearer session tokens returned by /api/auth/login and /api/auth/register.
   * The SPA keeps them with the persisted auth state and sends them as
   * Authorization headers when browser cookie storage is unavailable
   * (embedded preview iframes). Never displayed in the UI.
   */
  sessionToken?: string;
  adminToken?: string;
}

export type PropertyType = 'apartment' | 'house' | 'villa' | 'hostel' | 'pg';
export type BHKType = '1 RK' | '1 BHK' | '2 BHK' | '3 BHK' | '4 BHK' | '5+ BHK';
export type FurnishingStatus = 'unfurnished' | 'semi-furnished' | 'fully-furnished';
export type ParkingType = 'none' | 'car' | 'bike' | 'both';
export type ListingStatus = 'available' | 'rented';

export interface Property {
  id: string;
  title: string;
  ownerName: string;
  phone: string;
  whatsapp?: string;
  email: string;
  city: string;
  area: string;
  address: string;
  rent: number;
  deposit?: number;
  propertyType: PropertyType;
  bhkType?: string;
  bathrooms: number;
  furnishing: FurnishingStatus;
  parking: ParkingType;
  description?: string;
  availableFrom?: string;
  images: string;
  status: ListingStatus;
  listingStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
  views: number;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  owner?: User;
  isFavorite?: boolean;
  avgRating?: number;
  ratingCount?: number;
}

export interface Rating {
  id: string;
  userId: string;
  propertyId: string;
  stars: number;
  comment?: string;
  createdAt: string;
  userName?: string;
}

export interface Favorite {
  id: string;
  userId: string;
  propertyId: string;
  createdAt: string;
  property?: Property;
}

export interface PropertyFilters {
  city?: string;
  area?: string;
  minRent?: number;
  maxRent?: number;
  propertyType?: PropertyType;
  bhkType?: string;
  furnishing?: FurnishingStatus;
  search?: string;
}

export interface DashboardStats {
  totalUsers: number;
  totalProperties: number;
  totalCities: number;
  availableProperties: number;
  rentedProperties: number;
  totalViews: number;
  totalContactQueries: number;
  newQueries: number;
  unresolvedQueries: number;
  totalPropertyViews: number;
  totalActivityEvents: number;
}

export type QueryStatus = 'new' | 'in_progress' | 'resolved' | 'closed';

export interface ContactQuery {
  id: string;
  userId?: string | null;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  propertyId?: string | null;
  status: QueryStatus;
  adminNote?: string | null;
  adminReply?: string | null;
  createdAt: string;
  updatedAt: string;
  property?: Property;
  user?: User;
}

export interface PropertyViewEvent {
  id: string;
  propertyId: string;
  userId?: string | null;
  sessionId?: string | null;
  createdAt: string;
}

export interface ActivityEventItem {
  id: string;
  type: string;
  userId?: string | null;
  propertyId?: string | null;
  metadata: string;
  createdAt: string;
  user?: User;
  property?: Property;
}

export interface AdminDashboardStats {
  totalUsers: number;
  totalOwners: number;
  totalSeekers: number;
  totalAdmins: number;
  activeUsers: number;
  deactivatedUsers: number;
  totalProperties: number;
  activeProperties: number;
  rentedProperties: number;
  pendingProperties: number;
  rejectedProperties: number;
  totalViews: number;
  totalContactQueries: number;
  newQueries: number;
  unreadQueries: number;
  unresolvedQueries: number;
  totalPropertyViews: number;
  totalActivityEvents: number;
  totalLogins: number;
  tenantLogins: number;
  ownerLogins: number;
}

export interface LoginEventItem {
  id: string;
  userId: string;
  role: string;
  ip?: string | null;
  userAgent?: string | null;
  createdAt: string;
  user?: Pick<User, 'id' | 'name' | 'email' | 'role' | 'status'>;
}

export const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: 'apartment', label: 'Apartment' },
  { value: 'house', label: 'Independent House' },
  { value: 'villa', label: 'Villa' },
  { value: 'hostel', label: 'Hostel' },
  { value: 'pg', label: 'PG' },
];

export const BHK_TYPES = ['1 RK', '1 BHK', '2 BHK', '3 BHK', '4 BHK', '5+ BHK'] as const;

export const FURNISHING_OPTIONS: { value: FurnishingStatus; label: string }[] = [
  { value: 'unfurnished', label: 'Unfurnished' },
  { value: 'semi-furnished', label: 'Semi-Furnished' },
  { value: 'fully-furnished', label: 'Fully Furnished' },
];

export const PARKING_OPTIONS: { value: ParkingType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'car', label: 'Car' },
  { value: 'bike', label: 'Bike' },
  { value: 'both', label: 'Both' },
];