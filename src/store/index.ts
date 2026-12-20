import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, UserRole } from '@/types';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (user: User) => void;
  logout: () => void;
  updateProfile: (data: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      login: (user: User) => set({ user, isAuthenticated: true }),
      logout: () => {
        // Clear the httpOnly admin session cookie on the server as well
        fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
        set({ user: null, isAuthenticated: false });
      },
      updateProfile: (data: Partial<User>) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...data } : null,
        })),
    }),
    { name: 'rental-connect-auth' }
  )
);

interface UIState {
  currentPage: string;
  searchQuery: string;
  selectedCity: string;
  selectedPropertyId: string | null;
  mobileMenuOpen: boolean;
  navigate: (page: string, id?: string) => void;
  setSearchQuery: (q: string) => void;
  setSelectedCity: (c: string) => void;
  setMobileMenuOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>()((set) => ({
  currentPage: 'home',
  searchQuery: '',
  selectedCity: '',
  selectedPropertyId: null,
  mobileMenuOpen: false,
  navigate: (page, id) => set({ currentPage: page, selectedPropertyId: id || null, mobileMenuOpen: false }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  setSelectedCity: (c) => set({ selectedCity: c }),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
}));

interface FavoritesState {
  favorites: string[];
  setFavorites: (ids: string[]) => void;
  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;
}

export const useFavoritesStore = create<FavoritesState>()((set, get) => ({
  favorites: [],
  setFavorites: (ids) => set({ favorites: ids }),
  toggleFavorite: (id) =>
    set((state) => ({
      favorites: state.favorites.includes(id)
        ? state.favorites.filter((f) => f !== id)
        : [...state.favorites, id],
    })),
  isFavorite: (id) => get().favorites.includes(id),
}));