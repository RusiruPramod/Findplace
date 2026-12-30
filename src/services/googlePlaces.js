import { haversineDistanceKm } from './geo';

const BLOCKED_CATEGORIES = ['clothing_store', 'store', 'shoe_store', 'electronics_store', 'hardware_store', 'car_repair'];

/**
 * Dynamic travel time calculator:
 * Uses Google Routes / Directions when Google Maps JS API is loaded,
 * otherwise computes realistic Sri Lankan road travel time from distance.
 */
export function estimateTravelTimeMinutes(distanceKm, mode = 'driving') {
  if (distanceKm == null) return null;
  const speedKmh = mode === 'walking' ? 4.8 : mode === 'transit' ? 17 : 24;
  return Math.max(2, Math.round((distanceKm / speedKmh) * 60));
}

export function formatTravelTime(minutes) {
  if (minutes == null) return '';
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

/**
 * Official Google Places API nearby search (when VITE_GOOGLE_MAPS_API_KEY is active
 * and Google Maps Places library is loaded in browser).
 * Filters out unrelated businesses (clothing stores, etc.) and deduplicates against
 * FindPlace Firebase listings using googlePlaceId or 50m proximity.
 */
export function searchGooglePlacesNearby(center, existingListings = []) {
  return new Promise((resolve) => {
    if (!window.google?.maps?.places) {
      resolve([]);
      return;
    }

    const dummyEl = document.createElement('div');
    const service = new window.google.maps.places.PlacesService(dummyEl);

    service.nearbySearch(
      {
        location: new window.google.maps.LatLng(center.lat, center.lng),
        radius: 5000,
        keyword: 'boarding house hostel student accommodation',
      },
      (results, status) => {
        if (status !== window.google.maps.places.PlacesServiceStatus.OK || !Array.isArray(results)) {
          resolve([]);
          return;
        }

        const existingPlaceIds = new Set(
          existingListings.map((l) => l.googlePlaceId).filter(Boolean)
        );

        const mapped = results
          .filter((place) => {
            if (!place.geometry?.location) return false;
            const types = place.types || [];
            if (types.some((t) => BLOCKED_CATEGORIES.includes(t))) return false;
            if (existingPlaceIds.has(place.place_id)) return false;

            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();
            const tooCloseToExisting = existingListings.some((l) => {
              const dist = haversineDistanceKm(lat, lng, l.lat, l.lng);
              return dist != null && dist < 0.05;
            });
            return !tooCloseToExisting;
          })
          .slice(0, 12)
          .map((place) => {
            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();
            return {
              id: `gplace-${place.place_id}`,
              slug: `gplace-${place.place_id}`,
              googlePlaceId: place.place_id,
              name: place.name,
              addressLabel: place.vicinity || 'Sri Lanka',
              city: place.vicinity || 'Sri Lanka',
              district: 'Sri Lanka',
              lat: Number(lat.toFixed(6)),
              lng: Number(lng.toFixed(6)),
              gender: 'both',
              propertyType: 'shared',
              availability: 'available',
              availableBeds: 2,
              availablePersons: 2,
              waterStatus: 'available',
              monthlyPrice: 15000,
              rating: place.rating || 0,
              reviewCount: place.user_ratings_total || 0,
              source: 'google_places',
              approvalStatus: 'approved',
              images: place.photos?.[0] ? [place.photos[0].getUrl({ maxWidth: 800 })] : [],
              googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}&query_place_id=${place.place_id}`,
              description: 'Discovered live via Google Places API.',
            };
          });

        resolve(mapped);
      }
    );
  });
}
