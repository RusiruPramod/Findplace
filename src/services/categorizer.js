import { SRI_LANKA_DISTRICTS, SRI_LANKA_TOWNS } from '../data/locations';
import { haversineDistanceKm } from './geo';

const FACILITY_KEYWORDS = [
  { id: 'wifi', terms: ['wi-fi', 'wifi', 'internet', 'fiber'] },
  { id: 'attached_bath', terms: ['attached bath', 'attached bathroom', 'ensuite'] },
  { id: 'shared_bath', terms: ['shared bath', 'common bath'] },
  { id: 'kitchen', terms: ['kitchen', 'pantry', 'cooking'] },
  { id: 'parking', terms: ['parking', 'garage', 'bike park'] },
  { id: 'ac', terms: ['a/c', 'air condition', 'air-condition', 'ac room'] },
  { id: 'furnished', terms: ['furnished', 'furniture'] },
  { id: 'bed', terms: ['bed', 'mattress'] },
  { id: 'wardrobe', terms: ['wardrobe', 'cupboard', 'closet'] },
  { id: 'electricity_included', terms: ['electricity included', 'free electricity'] },
  { id: 'water_included', terms: ['water included', 'free water'] },
  { id: 'cctv', terms: ['cctv', 'camera', '24/7 security'] },
  { id: 'laundry', terms: ['laundry', 'washing machine'] },
  { id: 'hot_water', terms: ['hot water', 'geyser'] },
  { id: 'study_desk', terms: ['study', 'desk', 'table'] },
  { id: 'public_transport', terms: ['bus route', 'bus stand', 'railway', 'station'] },
];

export const ACCOMMODATION_CATEGORIES = [
  { value: 'boarding_house', label: 'Boarding House' },
  { value: 'single_room', label: 'Single Room' },
  { value: 'shared_room', label: 'Shared Room' },
  { value: 'annex', label: 'Annex' },
  { value: 'house', label: 'House for Rent' },
  { value: 'apartment', label: 'Apartment' },
  { value: 'student_accommodation', label: 'Student Accommodation' },
  { value: 'working_professional', label: 'Working Professional' },
  { value: 'hostel', label: 'Hostel' },
  { value: 'guest_accommodation', label: 'Guest Accommodation' },
  { value: 'other', label: 'Other' },
];

export const VERIFICATION_STATUSES = [
  { value: 'unverified', label: 'Unverified' },
  { value: 'pending_review', label: 'Pending Review' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'expired', label: 'Expired' },
];

export function classifyLocationHierarchy({ district = '', city = '', address = '', lat = null, lng = null }) {
  const hay = `${district} ${city} ${address}`.toLowerCase();

  let matchedDistrict = SRI_LANKA_DISTRICTS.find(
    (d) => hay.includes(d.name.toLowerCase())
  );

  let matchedTown = SRI_LANKA_TOWNS.find(
    (t) => hay.includes(t.name.toLowerCase().split('(')[0].trim())
  );

  if (!matchedDistrict && matchedTown) {
    matchedDistrict = SRI_LANKA_DISTRICTS.find((d) => d.name === matchedTown.district);
  }

  // Fallback: infer nearest district from valid Sri Lanka coordinates
  const validCoords =
    lat != null &&
    lng != null &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng)) &&
    Number(lat) >= 5.7 &&
    Number(lat) <= 10.1 &&
    Number(lng) >= 79.4 &&
    Number(lng) <= 82.2;

  if (!matchedDistrict && validCoords) {
    let bestDist = Infinity;
    SRI_LANKA_DISTRICTS.forEach((d) => {
      const dist = haversineDistanceKm(Number(lat), Number(lng), d.lat, d.lng);
      if (dist != null && dist < bestDist) {
        bestDist = dist;
        matchedDistrict = d;
      }
    });
  }

  const classified = Boolean(matchedDistrict);
  return {
    country: 'Sri Lanka',
    countryCode: 'LK',
    province: matchedDistrict ? `${matchedDistrict.province} Province` : 'Unclassified',
    district: matchedDistrict ? matchedDistrict.name : district || 'Unclassified',
    city: city || matchedTown?.name || matchedDistrict?.name || 'Unclassified',
    town: matchedTown?.name || city || '',
    address: address || city || '',
    latitude: validCoords ? Number(Number(lat).toFixed(6)) : null,
    longitude: validCoords ? Number(Number(lng).toFixed(6)) : null,
    locationVerified: Boolean(validCoords && classified),
    classified,
  };
}

export function classifyPropertyCategory({ name = '', description = '', propertyType = '', categoryName = '' }) {
  const hay = `${name} ${description} ${propertyType} ${categoryName}`.toLowerCase();
  if (hay.includes('annex')) return 'annex';
  if (hay.includes('hostel')) return 'hostel';
  if (hay.includes('apartment') || hay.includes('flat')) return 'apartment';
  if (hay.includes('single')) return 'single_room';
  if (hay.includes('shared') || hay.includes('twin')) return 'shared_room';
  if (hay.includes('student') || hay.includes('university') || hay.includes('campus')) return 'student_accommodation';
  if (hay.includes('executive') || hay.includes('professional') || hay.includes('staff')) return 'working_professional';
  if (hay.includes('house')) return 'house';
  if (hay.includes('guest')) return 'guest_accommodation';
  if (hay.includes('boarding') || hay.includes('bording') || hay.includes('bodima')) return 'boarding_house';
  return 'other';
}

export function classifyGenderPreference({ name = '', description = '', gender = '' }) {
  const g = String(gender || '').toLowerCase();
  if (['male', 'female', 'mixed', 'family', 'any', 'not_specified'].includes(g)) return g;
  if (g === 'both') return 'mixed';

  const hay = `${name} ${description}`.toLowerCase();
  const hasFemale = /\b(girl|girls|ladies|lady|female|women)\b/.test(hay);
  const hasMale = /\b(boy|boys|gents|gent|male|men)\b/.test(hay);
  if (hasFemale && hasMale) return 'mixed';
  if (hasFemale) return 'female';
  if (hasMale) return 'male';
  if (/\bfamily\b/.test(hay)) return 'family';
  return 'not_specified';
}

export function extractSupportedFacilities({ description = '', existingFacilities = [] }) {
  const found = new Set(Array.isArray(existingFacilities) ? existingFacilities : []);
  const hay = String(description || '').toLowerCase();
  FACILITY_KEYWORDS.forEach((item) => {
    if (item.terms.some((term) => hay.includes(term))) {
      found.add(item.id);
    }
  });
  return Array.from(found);
}

export function normalizePricing({ monthlyPrice = null, originalPriceText = '' }) {
  let amount = monthlyPrice != null && Number(monthlyPrice) > 0 ? Number(monthlyPrice) : null;
  if (amount == null && originalPriceText) {
    const match = String(originalPriceText).replace(/,/g, '').match(/\b(\d{4,6})\b/);
    if (match) amount = Number(match[1]);
  }
  return {
    amount,
    minPrice: amount,
    maxPrice: amount,
    currency: 'LKR',
    priceType: 'monthly',
    originalPriceText: originalPriceText || (amount ? `LKR ${amount.toLocaleString('en-LK')}` : ''),
  };
}

/**
 * Normalize any manual or automatic listing into the centralized FindPlace schema.
 */
export function categorizeListing(raw) {
  const loc = classifyLocationHierarchy({
    district: raw.district,
    city: raw.city,
    address: raw.addressLabel || raw.address,
    lat: raw.lat ?? raw.latitude,
    lng: raw.lng ?? raw.longitude,
  });

  const accommodationType = classifyPropertyCategory({
    name: raw.name || raw.boardingName,
    description: raw.description,
    propertyType: raw.propertyType,
    categoryName: raw.categoryName,
  });

  const genderPreference = classifyGenderPreference({
    name: raw.name || raw.boardingName,
    description: raw.description,
    gender: raw.gender || raw.boardingType,
  });

  const facilities = extractSupportedFacilities({
    description: raw.description,
    existingFacilities: raw.facilities,
  });

  const pricing = normalizePricing({
    monthlyPrice: raw.monthlyPrice ?? raw.pricing?.amount ?? null,
    originalPriceText: raw.originalPriceText || raw.priceNote || '',
  });

  const sourceType = raw.source || (raw.ownerId && !String(raw.source || '').includes('apify') ? 'owner' : 'apify');
  const needsReview = !loc.classified || !loc.locationVerified;

  return {
    ...raw,
    province: loc.province,
    district: loc.district,
    city: loc.city,
    location: {
      country: loc.country,
      countryCode: loc.countryCode,
      province: loc.province,
      district: loc.district,
      city: loc.city,
      town: loc.town,
      address: loc.address,
      latitude: loc.latitude,
      longitude: loc.longitude,
      locationVerified: loc.locationVerified,
    },
    category: {
      propertyType: raw.propertyType || accommodationType,
      accommodationType,
      genderPreference,
    },
    pricing,
    facilities,
    dataSource: {
      type: sourceType,
      sourceName: raw.ownerName || sourceType,
      sourceUrl: raw.googleMapsUrl || raw.sourceUrl || '',
      collectedAt: raw.createdAt || new Date().toISOString(),
    },
    classification: {
      status: needsReview ? 'unclassified' : 'classified',
      confidence: loc.locationVerified ? 0.92 : 0.55,
      needsAdminReview: needsReview,
    },
    verificationStatus:
      raw.verificationStatus ||
      (raw.ownerVerified && sourceType === 'owner' ? 'verified' : raw.approvalStatus === 'pending' ? 'pending_review' : 'unverified'),
    listingStatus: raw.listingStatus || 'active',
  };
}

/**
 * Multi-signal duplicate detector (normalized name, phone, source URL, address, proximity).
 * Flags candidates for admin review without automatically merging.
 */
export function detectDuplicateCandidates(listings = []) {
  const candidates = [];
  const normalizeStr = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  for (let i = 0; i < listings.length; i += 1) {
    for (let j = i + 1; j < listings.length; j += 1) {
      const a = listings[i];
      const b = listings[j];
      const signals = [];

      if (a.googleMapsUrl && b.googleMapsUrl && a.googleMapsUrl === b.googleMapsUrl) {
        signals.push('Same source URL');
      }
      if (a.contactPhone && b.contactPhone && normalizeStr(a.contactPhone) === normalizeStr(b.contactPhone) && normalizeStr(a.contactPhone).length >= 7) {
        signals.push('Same phone number');
      }
      const dist = haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);
      if (dist != null && dist <= 0.06) {
        signals.push(`Within ${Math.round(dist * 1000)}m`);
      }
      if (normalizeStr(a.name) && normalizeStr(a.name) === normalizeStr(b.name) && normalizeStr(a.city) === normalizeStr(b.city)) {
        signals.push('Identical name & city');
      }

      if (signals.length >= 2 || (signals.length === 1 && (signals[0] === 'Same source URL' || signals[0] === 'Same phone number'))) {
        candidates.push({
          id: `dup-${a.id}-${b.id}`,
          aId: a.id,
          aName: a.name,
          bId: b.id,
          bName: b.name,
          city: a.city,
          signals,
        });
      }
    }
  }
  return candidates;
}
