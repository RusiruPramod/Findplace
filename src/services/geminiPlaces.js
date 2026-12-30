import { createPropertySlug } from './geo';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
export const isGeminiConfigured = Boolean(GEMINI_API_KEY);

function extractJsonArray(text) {
  if (!text) return [];
  const cleaned = text.replace(/```json\s*|```/gi, '').trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) return [];
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isIslandwideSriLankaQuery(text) {
  const q = String(text || '').toLowerCase().replace(/\s+/g, '');
  return ['srilanka', 'srilnka', 'lanka', 'allsrilanka', 'islandwide'].includes(q);
}

/**
 * Free OpenStreetMap Overpass fallback for real hostels / guest houses / boarding places
 * around a coordinate (or across all of Sri Lanka when islandwide = true).
 */
async function searchOsmNearbyAccommodations(locationName, coords, islandwide = false) {
  if (!islandwide && (!coords?.lat || !coords?.lng)) return [];
  try {
    const query = islandwide
      ? `[out:json][timeout:12];(node["tourism"~"hostel|guest_house"](5.85,79.55,9.85,81.88);node["building"="dormitory"](5.85,79.55,9.85,81.88););out body 24;`
      : `[out:json][timeout:10];(node["tourism"~"hostel|guest_house"](around:8000,${coords.lat},${coords.lng});node["building"="dormitory"](around:8000,${coords.lat},${coords.lng}););out body 10;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: query,
    });
    if (!res.ok) return [];
    const data = await res.json();
    const now = new Date().toISOString();
    return (data.elements || [])
      .filter((el) => el.tags?.name && el.lat && el.lon)
      .slice(0, islandwide ? 24 : 10)
      .map((el, idx) => {
        const id = `osm-accom-${el.id || idx}`;
        const name = el.tags.name;
        const phone = el.tags.phone || el.tags['contact:phone'] || '';
        const city = el.tags['addr:city'] || el.tags['addr:suburb'] || (islandwide ? 'Sri Lanka' : locationName);
        const addr = el.tags['addr:street'] || city;
        return {
          id,
          slug: id,
          name,
          ownerId: 'user-owner-1',
          ownerName: 'OpenStreetMap Place',
          ownerVerified: false,
          platformVerified: false,
          source: 'osm_places',
          gender: 'both',
          propertyType: el.tags.tourism === 'hostel' ? 'shared' : 'room',
          occupancy: 'two',
          district: city,
          city,
          addressLabel: `${addr}, Sri Lanka`,
          lat: Number(el.lat.toFixed(6)),
          lng: Number(el.lon.toFixed(6)),
          monthlyPrice: 14000,
          dailyPrice: 0,
          depositAmount: 14000,
          availableRooms: 2,
          availableBeds: 2,
          availablePersons: 2,
          totalRooms: 4,
          availability: 'available',
          waterStatus: 'available',
          instantBooking: false,
          featured: false,
          approvalStatus: 'approved',
          rating: 0,
          reviewCount: 0,
          views: 15,
          facilities: ['wifi'],
          images: [],
          videoUrl: '',
          description: `Real accommodation (${el.tags.tourism || 'boarding'}) mapped in ${city}, Sri Lanka.`,
          rules: ['Confirm current boarding availability & monthly rate with the owner.'],
          rooms: [{ id: `${id}-r1`, label: 'Standard Room', beds: 1, availableBeds: 1, price: 14000, occupancy: 'single' }],
          contactPhone: phone,
          whatsapp: phone ? phone.replace(/[^0-9]/g, '') : '',
          googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${city} Sri Lanka`)}`,
          priceHistory: [{ price: 14000, updatedAt: now, note: 'Estimated rate — confirm with owner' }],
          updatedAt: now,
          createdAt: now,
        };
      });
  } catch {
    return [];
  }
}

/**
 * Search for real boarding places in any Sri Lankan town/city (or all of Sri Lanka)
 * using Google AI Studio (Gemini API) with Google Search grounding enabled.
 */
export async function findBoardingPlacesWithGemini(locationName, coords = null) {
  const islandwide = isIslandwideSriLankaQuery(locationName);

  if (!GEMINI_API_KEY) {
    const osmItems = await searchOsmNearbyAccommodations(locationName, coords, islandwide);
    return { items: osmItems, source: osmItems.length ? 'osm' : 'none', error: 'VITE_GEMINI_API_KEY is not configured.' };
  }

  const prompt = islandwide
    ? `Find real boarding houses, hostels, and student/worker accommodations across major cities in Sri Lanka (Colombo, Kandy, Galle, Matara, Jaffna, Kurunegala, Anuradhapura, Negombo, Badulla).
Return ONLY a valid JSON array of up to 15 places.`
    : `Find real boarding houses, hostels, or student/worker boarding places in or near "${locationName}, Sri Lanka"${
        coords ? ` (around lat ${coords.lat}, lng ${coords.lng})` : ''
      }.
Return ONLY a valid JSON array of up to 6 places.`;

  const schemaHint = `Each object must have:
{
  "name": "string",
  "city": "string",
  "district": "string",
  "addressLabel": "string",
  "lat": number,
  "lng": number,
  "gender": "male" | "female" | "both",
  "monthlyPrice": number (realistic LKR monthly estimate e.g. 12000),
  "rating": number (1-5),
  "reviewCount": number,
  "contactPhone": "string",
  "description": "short 1-2 sentence description"
}
Ensure lat and lng are accurate coordinates in Sri Lanka.`;

  try {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': GEMINI_API_KEY,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${prompt}\n${schemaHint}` }] }],
          tools: [{ google_search: {} }],
          generationConfig: {
            temperature: 0.2,
          },
        }),
      }
    );

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const msg = errBody?.error?.message || `HTTP ${res.status}`;
      const osmItems = await searchOsmNearbyAccommodations(locationName, coords, islandwide);
      return {
        items: osmItems,
        source: osmItems.length ? 'osm_fallback' : 'error',
        error: res.status === 429 ? 'Gemini API quota exceeded (429)' : msg,
      };
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const parsed = extractJsonArray(text);
    if (parsed.length > 0) {
      return { items: normalizeGeminiItems(parsed, islandwide ? 'Sri Lanka' : locationName), source: 'gemini_google_search' };
    }
  } catch (err) {
    const osmItems = await searchOsmNearbyAccommodations(locationName, coords, islandwide);
    return {
      items: osmItems,
      source: osmItems.length ? 'osm_fallback' : 'error',
      error: err.message || 'Network error calling Gemini API',
    };
  }

  const osmItems = await searchOsmNearbyAccommodations(locationName, coords, islandwide);
  return { items: osmItems, source: osmItems.length ? 'osm_fallback' : 'empty', error: 'No structured results returned.' };
}

function normalizeGeminiItems(parsed, fallbackCity) {
  const now = new Date().toISOString();
  return parsed
    .filter((item) => item && item.name && Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)))
    .map((item, idx) => {
      const id = `gem-${createPropertySlug(item.name).slice(0, 18)}-${idx}`;
      const price = Number(item.monthlyPrice) > 2000 ? Number(item.monthlyPrice) : 14000;
      const phone = item.contactPhone || '';
      return {
        id,
        slug: id,
        name: String(item.name).trim(),
        ownerId: 'user-owner-1',
        ownerName: 'Google AI Studio Discovery',
        ownerVerified: false,
        platformVerified: false,
        source: 'gemini_google',
        gender: ['male', 'female', 'both'].includes(item.gender) ? item.gender : 'both',
        propertyType: 'room',
        occupancy: 'two',
        district: item.district || fallbackCity,
        city: item.city || fallbackCity,
        addressLabel: item.addressLabel || `${item.city || fallbackCity}, Sri Lanka`,
        lat: Number(Number(item.lat).toFixed(6)),
        lng: Number(Number(item.lng).toFixed(6)),
        monthlyPrice: price,
        dailyPrice: 0,
        depositAmount: price,
        availableRooms: 2,
        availableBeds: 2,
        availablePersons: 2,
        totalRooms: 4,
        availability: 'available',
        waterStatus: 'available',
        instantBooking: false,
        featured: false,
        approvalStatus: 'approved',
        rating: Number(item.rating) || 0,
        reviewCount: Number(item.reviewCount) || 0,
        views: 25,
        facilities: ['wifi', 'study_desk'],
        images: [],
        videoUrl: '',
        description: item.description || `Boarding accommodation near ${item.city || fallbackCity}, Sri Lanka.`,
        rules: ['Discovered via Google AI Studio + Google Search. Confirm availability and rates with the owner.'],
        rooms: [{ id: `${id}-r1`, label: 'Standard Room', beds: 1, availableBeds: 1, price, occupancy: 'single' }],
        contactPhone: phone,
        whatsapp: phone ? phone.replace(/[^0-9]/g, '') : '',
        googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${item.city || fallbackCity} Sri Lanka`)}`,
        priceHistory: [{ price, updatedAt: now, note: 'Estimated via Google AI discovery' }],
        updatedAt: now,
        createdAt: now,
      };
    });
}
