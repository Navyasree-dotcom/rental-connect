'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Star, Quote } from 'lucide-react';

interface Testimonial {
  name: string;
  role: string;
  city: string;
  text: string;
  rating: number;
  avatar: string;
}

const TESTIMONIALS: Testimonial[] = [
  {
    name: 'Priya Sharma',
    role: 'Tenant',
    city: 'Mumbai',
    text: 'Rental Connect made finding my 2 BHK in Andheri so easy! No broker fees, and I directly connected with the owner. Saved ₹40,000 in brokerage.',
    rating: 5,
    avatar: 'PS',
  },
  {
    name: 'Rahul Mehta',
    role: 'Property Owner',
    city: 'Bangalore',
    text: 'I listed my apartment and got genuine tenant inquiries within hours. The platform is incredibly simple and the response time is amazing.',
    rating: 5,
    avatar: 'RM',
  },
  {
    name: 'Ananya Gupta',
    role: 'Tenant',
    city: 'Delhi',
    text: 'Finally a rental platform that doesn\'t charge brokerage! I found a beautiful PG near my office in just 2 days. Highly recommended for students.',
    rating: 4,
    avatar: 'AG',
  },
  {
    name: 'Vikram Patel',
    role: 'Property Owner',
    city: 'Hyderabad',
    text: 'As a landlord, I was tired of dealing with brokers. Rental Connect gave me direct access to tenants. The verification process is top-notch.',
    rating: 5,
    avatar: 'VP',
  },
  {
    name: 'Sneha Reddy',
    role: 'Tenant',
    city: 'Pune',
    text: 'The search filters are incredibly powerful. I could narrow down by BHK type, furnishing, budget, and area — found my dream flat in Hinjewadi!',
    rating: 5,
    avatar: 'SR',
  },
];

const AVATAR_COLORS = [
  'bg-emerald-500',
  'bg-teal-500',
  'bg-cyan-500',
  'bg-amber-500',
  'bg-rose-500',
];

export function TestimonialCarousel() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const total = TESTIMONIALS.length;

  const goNext = useCallback(() => {
    setDirection(1);
    setCurrentIndex((prev) => (prev + 1) % total);
  }, [total]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    const timer = setInterval(goNext, 6000);
    return () => clearInterval(timer);
  }, [goNext]);

  const current = TESTIMONIALS[currentIndex];

  const slideVariants = {
    enter: (d: number) => ({ opacity: 0, x: d > 0 ? 80 : -80, rotateY: d > 0 ? 5 : -5 }),
    center: { opacity: 1, x: 0, rotateY: 0 },
    exit: (d: number) => ({ opacity: 0, x: d > 0 ? -80 : 80, rotateY: d > 0 ? -5 : 5 }),
  };

  return (
    <section className="py-16 sm:py-20 bg-muted/30 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-0 left-1/4 w-72 h-72 bg-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Quote icon */}
        <motion.div
          className="flex justify-center mb-8"
          initial={{ opacity: 0, scale: 0.5 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Quote className="w-7 h-7 text-primary" />
          </div>
        </motion.div>

        <motion.h2
          className="text-2xl sm:text-3xl font-bold text-center mb-2"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          What Our Users Say
        </motion.h2>
        <motion.p
          className="text-muted-foreground text-center mb-12"
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          Trusted by thousands of tenants and property owners across India
        </motion.p>

        {/* Testimonial Card */}
        <div className="relative min-h-[240px] sm:min-h-[200px] flex items-center justify-center">
          <AnimatePresence initial={false} custom={direction} mode="wait">
            <motion.div
              key={currentIndex}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="w-full"
            >
              <div className="bg-card border border-border rounded-2xl p-6 sm:p-10 shadow-sm">
                {/* Stars */}
                <div className="flex items-center gap-1 mb-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < current.rating ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground/30'}`}
                    />
                  ))}
                </div>

                {/* Quote text */}
                <p className="text-base sm:text-lg text-foreground/90 leading-relaxed mb-6 italic">
                  &ldquo;{current.text}&rdquo;
                </p>

                {/* Author */}
                <div className="flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-full ${AVATAR_COLORS[currentIndex % AVATAR_COLORS.length]} flex items-center justify-center text-white font-semibold text-sm shadow-md`}>
                    {current.avatar}
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{current.name}</p>
                    <p className="text-xs text-muted-foreground">{current.role} · {current.city}</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-center gap-4 mt-8">
          <button
            onClick={goPrev}
            className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center hover:bg-accent transition-colors active:scale-95"
            aria-label="Previous testimonial"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            {TESTIMONIALS.map((_, i) => (
              <button
                key={i}
                onClick={() => { setDirection(i > currentIndex ? 1 : -1); setCurrentIndex(i); }}
                aria-label={`Go to testimonial ${i + 1}`}
              >
                <motion.div
                  className="rounded-full"
                  animate={{
                    width: i === currentIndex ? 20 : 6,
                    height: 6,
                    // Hex equivalents of oklch(0.52 0.14 160) / oklch(0.85 0.02 155):
                    // Motion cannot animate oklch() strings, which logged console warnings.
                    backgroundColor: i === currentIndex ? '#00804c' : '#c4d2c8',
                  }}
                  transition={{ duration: 0.3 }}
                />
              </button>
            ))}
          </div>
          <button
            onClick={goNext}
            className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center hover:bg-accent transition-colors active:scale-95"
            aria-label="Next testimonial"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}