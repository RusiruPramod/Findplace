/**
 * Extract latitude & longitude from a pasted Google Maps link or raw coordinates.
 * Completely FREE — requires zero Google Maps API key or billing.
 *
 * Supports:
 *  - Raw coordinates: "6.9032, 79.8615" or "6.9032 79.8615"
 *  - @lat,lng URL:    "https://www.google.com/maps/@6.9032,79.8615,17z"
 *  - ?q=lat,lng URL:  "https://maps.google.com/?q=6.9032,79.8615"
 *  - ?ll=lat,lng URL: "https://maps.google.com/?ll=6.9032,79.8615"
 *  - !3dlat!4dlng:    "https://www.google.com/maps/place/...!3d6.9032!4d79.8615"
 */
export function parseGoogleMapsInput(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;

  const patterns = [
    // Exact place coordinates embedded in Google Maps place URLs
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    // Query parameters (?q=lat,lng or &ll=lat,lng or &center=lat,lng)
    /[?&](?:q|ll|center)=(-?\d+\.\d+)[,+%20\s]+(-?\d+\.\d+)/i,
    // Viewport center (@lat,lng)
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    // Raw "lat, lng" or "lat lng"
    /^(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)$/,
  ];

  for (const regex of patterns) {
    const match = raw.match(regex);
    if (match) {
      const lat = parseFloat(match[1]);
      const lng = parseFloat(match[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        const inSriLanka = lat >= 5.7 && lat <= 10.1 && lng >= 79.4 && lng <= 82.2;
        return {
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          inSriLanka,
        };
      }
    }
  }

  return null;
}

export function buildGoogleMapsViewUrl(lat, lng) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function buildGoogleMapsDirectionsUrl(lat, lng, origin = null, travelMode = 'driving') {
  const base = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${travelMode}`;
  return origin ? `${base}&origin=${origin.lat},${origin.lng}` : base;
}
