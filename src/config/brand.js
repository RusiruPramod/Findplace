export const BRAND = {
  name: import.meta.env.VITE_APP_NAME || 'Findplace',
  domain: import.meta.env.VITE_APP_DOMAIN || 'findplace.lk',
  tagline: 'One platform. Every boarding place in Sri Lanka.',
  subtitle: 'Find, compare, review, and book trusted boarding places across Colombo and beyond.',
  supportEmail: 'hello@findplace.lk',
  supportPhone: '+94 11 234 5678',
  currency: 'LKR',
  currencyShort: 'Rs.',
  defaultDistrict: 'Colombo',
  defaultCenter: { lat: 6.9061, lng: 79.8608 },
};

export const DEFAULT_SUBSCRIPTION_PLANS = [
  {
    id: 'free',
    name: 'Free',
    monthlyPrice: 0,
    maxListings: 1,
    maxImages: 5,
    bookingRequests: true,
    analytics: 'Basic',
    featuredListings: 0,
    prioritySupport: false,
    description: 'Best for individual boarding owners getting started.',
  },
  {
    id: 'basic',
    name: 'Basic',
    monthlyPrice: 990,
    maxListings: 3,
    maxImages: 15,
    bookingRequests: true,
    analytics: 'Advanced',
    featuredListings: 1,
    prioritySupport: false,
    popular: true,
    description: 'Ideal for owners managing multiple rooms or annexes.',
  },
  {
    id: 'premium',
    name: 'Premium',
    monthlyPrice: 2490,
    maxListings: 10,
    maxImages: 30,
    bookingRequests: true,
    analytics: 'Advanced',
    featuredListings: 3,
    prioritySupport: true,
    description: 'Maximum visibility, featured ads, and priority support.',
  },
];

export const DEFAULT_PLATFORM_SETTINGS = {
  commissionPercent: 5,
  registrationFeeLkr: 500,
  featuredAdPriceLkr: 750,
  holdExpiryHours: 24,
  instantBookingEnabled: true,
  requireApprovalForNewListings: true,
  chatNumbersBlocked: true,
  freeFirstChat: true,
  guestPreviewLimit: 4,
  supportedLanguages: ['en', 'si', 'ta'],
};

export const DEFAULT_PREMIUM_SERVICES = [
  {
    id: 'srv-verify',
    name: 'Fast-Track Property Verification',
    priceLkr: 1500,
    period: 'one-time',
    description: 'Priority on-site / document verification badge to boost seeker trust.',
  },
  {
    id: 'srv-video',
    name: 'Professional Photo & Video Tour',
    priceLkr: 3500,
    period: 'one-time',
    description: 'High-resolution walkthrough photos and short video reel for your listing.',
  },
  {
    id: 'srv-boost',
    name: 'Social Spotlight Campaign',
    priceLkr: 2000,
    period: '7 days',
    description: 'Promote your boarding place across the Findplace community feed & top search slots.',
  },
];
