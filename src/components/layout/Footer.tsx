'use client';

import { useState, useEffect } from 'react';
import { Mail, MapPin } from 'lucide-react';
import { useUIStore } from '@/store';

export function Footer() {
  const { navigate } = useUIStore();
  const [cities, setCities] = useState<{ name: string; count: number }[]>([]);

  useEffect(() => {
    fetch('/api/cities')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setCities(data.slice(0, 6)); })
      .catch(() => {});
  }, []);

  return (
    <footer className="bg-card border-t border-border mt-auto">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2.5 mb-4">
              <img src="/logo.png" alt="Rental Connect" className="w-10 h-10 rounded-xl object-cover shrink-0" />
              <span className="text-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                Rental Connect
              </span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              India&apos;s trusted platform for direct owner-to-tenant rental connections.
              No brokers, no hidden fees. Find your perfect home today.
            </p>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Quick Links</h3>
            <ul className="space-y-2">
              {['home', 'properties', 'about', 'contact'].map((page) => (
                <li key={page}>
                  <button
                    onClick={() => navigate(page)}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors capitalize"
                  >
                    {page === 'home' ? 'Home' : page === 'properties' ? 'Browse Properties' : page === 'about' ? 'About Us' : 'Contact Us'}
                  </button>
                </li>
              ))}
              <li>
                <button
                  onClick={() => navigate('admin-login')}
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  Admin Login
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Popular Cities</h3>
            <ul className="space-y-2">
              {cities.length > 0 ? cities.map((city) => (
                <li key={city.name}>
                  <button
                    onClick={() => navigate('city', city.name)}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    {city.name}
                  </button>
                </li>
              )) : (
                <li className="text-sm text-muted-foreground/60">Cities will appear as properties are listed.</li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="font-semibold mb-4">Contact Info</h3>
            <ul className="space-y-3">
              <li className="flex items-center gap-2 text-sm text-muted-foreground">
                <Mail className="w-4 h-4 text-primary shrink-0" />
                Contact via form
              </li>
              <li className="flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                India
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-border">
          <p className="text-sm text-muted-foreground text-center">
            &copy; <span suppressHydrationWarning>{new Date().getFullYear()}</span> Rental Connect. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}