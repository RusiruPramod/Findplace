import { createPropertySlug } from './geo';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
export const isGeminiConfigured = Boolean(GEMINI_API_KEY);

const STOCK_IMAGES = [
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1000&q=80',
];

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

/**
 * Search for real boarding places in any Sri Lankan town/city using Gemini API
 * with Google Search grounding enabled.
 *
 * Note: For production deployment, proxy this call through a backend/Firebase Function
 * so the API key is not exposed in browser requests.
 */
export async function findBoardingPlacesWithGemini(locationName, coords = null) {
  if (!GEMINI_API_KEY) {
    return { items: [], source: 'none', error: 'VITE_GEMINI_API_KEY is not configured.' };
  }

  const prompt = `Find real boarding houses, hostels, or student/worker boarding places in or near "${locationName}, Sri Lanka"${
    coords ? ` (around lat ${coords.lat}, lng ${coords.lng})` : ''
  }.
Return ONLY a valid JSON array of up to 6 places. Each object must have:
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

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': GEMINI_API_KEY,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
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
        // Retry without google_search if grounding isn't enabled on this key/project
        if (res.status === 400 || res.status === 403) {
          const fallbackRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': GEMINI_API_KEY,
              },
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.2 },
              }),
            }
          );
          if (fallbackRes.ok) {
            const data = await fallbackRes.json();
            const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
            const parsed = extractJsonArray(text);
            if (parsed.length > 0) {
              return { items: normalizeGeminiItems(parsed, locationName), source: 'gemini' };
            }
          }
        }
        return { items: [], source: 'error', error: msg };
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      const parsed = extractJsonArray(text);
      if (parsed.length > 0) {
        return { items: normalizeGeminiItems(parsed, locationName), source: 'gemini_google_search' };
      }
    } catch (err) {
      return { items: [], source: 'error', error: err.message || 'Network error calling Gemini API' };
    }
  }

  return { items: [], source: 'empty', error: 'No structured results returned from Gemini.' };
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
        ownerName: 'Google / Gemini Discovery',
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
        totalRooms: 4,
        availability: 'available',
        instantBooking: false,
        featured: false,
        approvalStatus: 'approved',
        rating: Number(item.rating) || 4.5,
        reviewCount: Number(item.reviewCount) || 1,
        views: 25,
        facilities: ['wifi', 'study_desk'],
        images: [STOCK_IMAGES[idx % STOCK_IMAGES.length]],
        videoUrl: '',
        description: item.description || `Boarding accommodation near ${item.city || fallbackCity}, Sri Lanka.`,
        rules: ['Discovered via Gemini + Google Search. Confirm availability and rates with the owner.'],
        rooms: [{ id: `${id}-r1`, label: 'Standard Room', beds: 1, availableBeds: 1, price, occupancy: 'single' }],
        contactPhone: phone,
        whatsapp: phone ? phone.replace(/[^0-9]/g, '') : '',
        googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${item.city || fallbackCity} Sri Lanka`)}`,
        priceHistory: [{ price, updatedAt: now, note: 'Estimated via Gemini discovery' }],
        updatedAt: now,
        createdAt: now,
      };
    });
}
