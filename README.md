# Findplace — Sri Lanka Boarding & Accommodation Marketplace

A responsive, mobile-first boarding marketplace built with **React.js (Vite)**, **Tailwind CSS**, **Firebase** (Auth, Firestore, Storage, Cloud Messaging), **Google Maps API**, and ready for **Vercel** deployment.

## Features Included

- **Customer Marketplace**: Instant search (location, gender, monthly budget), advanced filters (property type, facilities, distance radius, occupancy, verified status, rating, monthly/daily), sorting, saved favourites with price-drop alert toggles, and Sinhala / English / Tamil localization.
- **Map & Nearby Discovery**: Dual-mode map explorer — uses Google Maps API when `VITE_GOOGLE_MAPS_API_KEY` is configured, and an interactive built-in Colombo map with clickable price pins, university proximity markers, and radius ring when running in demo mode.
- **Property Details**: Photo gallery, video tour link, Male/Female/Both badge, monthly & daily LKR pricing, rooms & beds inventory, internal price history log, nearby universities with computed distances, house rules, Call/WhatsApp/Book/Share/Report actions, and verified vs. social reviews with category ratings, likes, and threaded replies.
- **Booking & Reservations**: Room/bed selection, move-in date, instant or owner-approved workflow, temporary hold expiry, double-booking prevention, booking reference number, status timeline, payment receipt view, cancellation, and post-stay review submission.
- **Real-Time Chat**: Customer ↔ owner messaging powered by Firestore snapshots (with local persistence in demo mode).
- **Owner Dashboard**: Add/edit/delete properties, image uploads (Firebase Storage / data URL preview), live price & room/bed updates (recorded in price history), accept/reject booking requests, respond to reviews, subscription packages (Free / Basic / Premium), listing promotion, and earnings summary.
- **Admin Dashboard**: Platform KPIs, district & gender demand analytics, owner verification, property approval/rejection/removal, review & report moderation, configurable commission & subscription plans, and audit logs.

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` (optional for immediate preview):
   ```bash
   cp .env.example .env
   ```
   - Without API keys, **Findplace** runs cleanly in **Demo Mode** with realistic Colombo seed data persisted in `localStorage`.
   - Add your Firebase & Google Maps keys to `.env` to connect live Auth, Firestore, Storage, FCM, and Google Maps.
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Demo Accounts (Local Mode)

You can switch roles anytime from the header or sign in via the Auth modal:
- **Customer**: `kavindi@findplace.lk`
- **Owner**: `nimal@findplace.lk`
- **Admin**: `admin@findplace.lk`

## Deploying to Vercel & Firebase

1. Deploy `firestore.rules` and `storage.rules` via Firebase CLI:
   ```bash
   firebase deploy --only firestore:rules,storage
   ```
2. Push to GitHub and import the repository in Vercel. Add your `VITE_*` environment variables in Vercel Project Settings (`vercel.json` handles SPA routing).
