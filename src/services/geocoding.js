/**
 * FREE Sri Lanka place search using OpenStreetMap Nominatim (zero API key / billing).
 * Used to jump the map pin to any city, town, road, or university typed by the user.
 */
export async function searchSriLankaPlaces(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=lk&limit=6&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data || []).map((item) => ({
      id: `osm-${item.place_id}`,
      name: item.name || item.display_name.split(',')[0],
      sub: item.display_name.split(',').slice(1, 3).join(',').trim() || 'Sri Lanka',
      lat: Number(parseFloat(item.lat).toFixed(6)),
      lng: Number(parseFloat(item.lon).toFixed(6)),
      type: 'osm',
    }));
  } catch {
    return [];
  }
}
