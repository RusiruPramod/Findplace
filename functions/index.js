const { onRequest } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();

/**
 * Secure server-side proxy for Gemini API + Google Search Grounding.
 * Reads GEMINI_API_KEY from Firebase Functions secrets / environment variables
 * and caches results in Firestore `searchCache` to minimize API usage.
 */
exports.geminiSearchBoardings = onRequest({ cors: true }, async (req, res) => {
  try {
    const query = String(req.query.q || req.body?.location || '').trim();
    if (!query) {
      res.status(400).json({ error: 'Missing location query' });
      return;
    }

    const cacheKey = query.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const cacheRef = db.collection('searchCache').doc(cacheKey);
    const cached = await cacheRef.get();
    if (cached.exists) {
      const data = cached.data();
      const ageMs = Date.now() - (data.cachedAt?.toMillis?.() || 0);
      if (ageMs < 6 * 3600 * 1000 && Array.isArray(data.items) && data.items.length > 0) {
        res.json({ items: data.items, source: 'cache' });
        return;
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({ error: 'GEMINI_API_KEY secret is not configured on Cloud Functions.' });
      return;
    }

    const prompt = `Find real boarding houses, hostels, or student accommodation in "${query}, Sri Lanka". Return ONLY a JSON array of up to 8 places with name, city, district, addressLabel, lat, lng, gender, monthlyPrice, rating, reviewCount, contactPhone, description.`;
    const apiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.2 },
        }),
      }
    );

    if (!apiRes.ok) {
      const err = await apiRes.text();
      res.status(apiRes.status).json({ error: err });
      return;
    }

    const payload = await apiRes.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const start = rawText.indexOf('[');
    const end = rawText.lastIndexOf(']');
    const items = start !== -1 && end > start ? JSON.parse(rawText.slice(start, end + 1)) : [];

    await cacheRef.set({
      query,
      items,
      cachedAt: FieldValue.serverTimestamp(),
    });

    await db.collection('collectionLogs').add({
      source: 'gemini',
      query,
      count: items.length,
      status: 'success',
      createdAt: FieldValue.serverTimestamp(),
    });

    res.json({ items, source: 'gemini_google_search' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Admin-triggered Apify Dataset / Actor import into Firestore `boardingListings`.
 */
exports.runApifyImport = onRequest({ cors: true }, async (req, res) => {
  try {
    const datasetUrl = String(req.body?.datasetUrl || '').trim();
    if (!datasetUrl) {
      res.status(400).json({ error: 'Missing datasetUrl' });
      return;
    }

    const apiRes = await fetch(datasetUrl);
    if (!apiRes.ok) {
      res.status(apiRes.status).json({ error: `Apify fetch failed: ${apiRes.status}` });
      return;
    }

    const data = await apiRes.json();
    const rawItems = Array.isArray(data) ? data : data.value || [];
    const batch = db.batch();
    let count = 0;

    rawItems
      .filter((x) => x && x.location && x.location.lat && x.location.lng && !x.permanentlyClosed)
      .slice(0, 100)
      .forEach((x, idx) => {
        const id = `apify-${x.placeId || Date.now() + '-' + idx}`;
        const ref = db.collection('boardingListings').doc(id);
        batch.set(
          ref,
          {
            id,
            providerId: 'system-apify',
            ownerName: 'Google Maps / Apify',
            boardingName: x.title || 'Boarding Place',
            address: x.address || x.city || 'Sri Lanka',
            city: x.neighborhood ? `${x.city} (${x.neighborhood})` : x.city || 'Sri Lanka',
            district: x.city || 'Colombo',
            latitude: Number(x.location.lat),
            longitude: Number(x.location.lng),
            googlePlaceId: x.placeId || '',
            googleMapsUrl: x.url || '',
            contactPhone: x.phone || '',
            rating: x.totalScore || 0,
            reviewCount: x.reviewsCount || 0,
            images: x.imageUrl ? [x.imageUrl] : [],
            source: 'apify',
            approvalStatus: 'approved',
            updatedAt: FieldValue.serverTimestamp(),
            createdAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        count += 1;
      });

    await batch.commit();
    await db.collection('collectionLogs').add({
      source: 'apify',
      count,
      status: 'success',
      createdAt: FieldValue.serverTimestamp(),
    });

    res.json({ imported: count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Scheduled daily collection check across Sri Lankan provinces.
 */
exports.scheduledCollectionTick = onSchedule('every 24 hours', async () => {
  await db.collection('collectionLogs').add({
    source: 'scheduler',
    status: 'completed',
    note: 'Daily Sri Lanka provincial collection heartbeat',
    createdAt: FieldValue.serverTimestamp(),
  });
});
