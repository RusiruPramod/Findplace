import apifyBoardings from './apifyBoardings.json';

export const SEED_USERS = [
  {
    id: 'user-customer-1',
    name: 'Kavindi Perera',
    email: 'kavindi@findplace.lk',
    phone: '+94 77 412 8890',
    role: 'customer',
    preferredGender: 'female',
    university: 'University of Colombo',
    district: 'Colombo',
    bio: '',
    verified: true,
    avatar: '',
    createdAt: '2026-12-30T08:00:00Z',
  },
  {
    id: 'user-owner-1',
    name: 'Findplace Provider',
    email: 'nimal@findplace.lk',
    phone: '+94 71 224 5510',
    whatsapp: '94712245510',
    role: 'owner',
    address: 'Colombo, Sri Lanka',
    nic: '',
    bankName: '',
    bio: '',
    ownerVerified: true,
    trustScore: 95,
    subscriptionPlan: 'free',
    subscriptionExpiry: null,
    verified: true,
    createdAt: '2026-12-30T08:00:00Z',
  },
  {
    id: 'user-admin-1',
    name: 'Findplace Admin',
    email: 'admin@findplace.lk',
    phone: '+94 11 234 5678',
    role: 'admin',
    bio: 'Official Findplace Sri Lanka marketplace team.',
    verified: true,
    createdAt: '2026-12-30T08:00:00Z',
  },
];

// Only real Google Maps scraped records (no artificial/fake listings or stock photos)
export const SEED_PROPERTIES = [...apifyBoardings];

export const SEED_BOOKINGS = [];

export const SEED_REVIEWS = [];

export const SEED_CONVERSATIONS = [];

export const SEED_NOTIFICATIONS = [];

export const SEED_REPORTS = [];

export const SEED_AUDIT_LOGS = [];

export const SEED_POSTS = [];

export const SEED_FOLLOWING = {};
