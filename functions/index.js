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

const crypto = require('crypto');

function md5Upper(str) {
  return crypto.createHash('md5').update(String(str)).digest('hex').toUpperCase();
}

/**
 * Generates a signed PayHere checkout payload on the backend.
 * Reads dynamic fee amounts from Firestore `settings/platform` so admin fee
 * changes automatically take effect.
 */
exports.createPayHereCheckout = onRequest({ cors: true }, async (req, res) => {
  try {
    const merchantId = process.env.PAYHERE_MERCHANT_ID;
    const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;
    const isLive = process.env.PAYHERE_ENV === 'live';

    if (!merchantId || !merchantSecret) {
      res.status(503).json({ error: 'PAYHERE_MERCHANT_ID or PAYHERE_MERCHANT_SECRET not configured.' });
      return;
    }

    const { orderId, itemTitle, purpose, propertyId, customer } = req.body || {};
    if (!orderId || !purpose) {
      res.status(400).json({ error: 'Missing orderId or purpose' });
      return;
    }

    const settingsSnap = await db.collection('settings').doc('platform').get();
    const settings = settingsSnap.exists ? settingsSnap.data() : {};
    const feeLkr =
      purpose === 'owner_listing'
        ? Number(settings.ownerListingFeeLkr ?? 500)
        : Number(settings.detailUnlockFeeLkr ?? 20);

    const amountFormatted = feeLkr.toFixed(2);
    const currency = 'LKR';
    const hash = md5Upper(merchantId + orderId + amountFormatted + currency + md5Upper(merchantSecret));

    await db.collection('payments').doc(orderId).set({
      orderId,
      userId: customer?.id || '',
      userName: customer?.name || '',
      userEmail: customer?.email || '',
      propertyId: propertyId || '',
      purpose,
      method: 'payhere',
      amountLkr: feeLkr,
      currency,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
    });

    const fullName = String(customer?.name || 'FindPlace User').trim();
    const [firstName, ...rest] = fullName.split(' ');
    const actionUrl = isLive
      ? 'https://www.payhere.lk/pay/checkout'
      : 'https://sandbox.payhere.lk/pay/checkout';

    const notifyUrl = process.env.PAYHERE_NOTIFY_URL || '';
    const returnUrl = process.env.PAYHERE_RETURN_URL || 'https://findplace.lk';

    res.json({
      orderId,
      actionUrl,
      fields: {
        merchant_id: merchantId,
        return_url: returnUrl,
        cancel_url: returnUrl,
        notify_url: notifyUrl,
        order_id: orderId,
        items: itemTitle || (purpose === 'owner_listing' ? 'FindPlace Listing Fee' : 'FindPlace Detail Unlock'),
        currency,
        amount: amountFormatted,
        first_name: firstName || 'User',
        last_name: rest.join(' ') || 'FindPlace',
        email: customer?.email || 'hello@findplace.lk',
        phone: customer?.phone || '0771234567',
        address: 'Sri Lanka',
        city: 'Colombo',
        country: 'Sri Lanka',
        hash,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * PayHere server-to-server notification webhook.
 * Verifies MD5 signature before unlocking listing details or marking an owner
 * listing payment as verified.
 */
exports.payHereNotify = onRequest({ cors: false }, async (req, res) => {
  try {
    const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;
    if (!merchantSecret) {
      res.status(503).send('PAYHERE_MERCHANT_SECRET not configured');
      return;
    }

    const {
      merchant_id,
      order_id,
      payhere_amount,
      payhere_currency,
      status_code,
      md5sig,
      payment_id,
    } = req.body || {};

    const expectedSig = md5Upper(
      String(merchant_id) +
        String(order_id) +
        String(payhere_amount) +
        String(payhere_currency) +
        String(status_code) +
        md5Upper(merchantSecret)
    );

    if (String(md5sig || '').toUpperCase() !== expectedSig) {
      res.status(400).send('Invalid signature');
      return;
    }

    const paymentRef = db.collection('payments').doc(String(order_id));
    const paymentSnap = await paymentRef.get();
    const paymentData = paymentSnap.exists ? paymentSnap.data() : {};
    const status = String(status_code) === '2' ? 'success' : String(status_code) === '0' ? 'pending' : 'failed';

    await paymentRef.set(
      {
        status,
        paymentId: String(payment_id || ''),
        verifiedAt: FieldValue.serverTimestamp(),
        rawStatusCode: String(status_code || ''),
      },
      { merge: true }
    );

    if (status === 'success' && paymentData.propertyId) {
      if (paymentData.purpose === 'detail_unlock' && paymentData.userId) {
        const settingsSnap = await db.collection('settings').doc('platform').get();
        const settings = settingsSnap.exists ? settingsSnap.data() : {};
        const durationHours = Number(settings.unlockAccessDurationHours ?? 24);
        const maxListings = Number(settings.unlockAccessMaxListings ?? 0);
        const expiresAt =
          durationHours > 0 ? new Date(Date.now() + durationHours * 3600 * 1000).toISOString() : null;

        await db.collection('accessPasses').doc(`pass_${paymentData.userId}`).set({
          userId: paymentData.userId,
          orderId: String(order_id),
          amountLkr: Number(payhere_amount),
          durationHours,
          maxListings,
          viewedPropertyIds: [paymentData.propertyId],
          verified: true,
          unlockedAt: FieldValue.serverTimestamp(),
          expiresAt,
        });

        const unlockId = `${paymentData.userId}_${paymentData.propertyId}`;
        await db.collection('detailUnlocks').doc(unlockId).set({
          userId: paymentData.userId,
          propertyId: paymentData.propertyId,
          orderId: String(order_id),
          amountLkr: Number(payhere_amount),
          verified: true,
          expiresAt,
          unlockedAt: FieldValue.serverTimestamp(),
        });
      } else if (paymentData.purpose === 'owner_listing') {
        await db.collection('boardingListings').doc(paymentData.propertyId).set(
          {
            paymentStatus: 'paid',
            paymentMethod: 'payhere',
            approvalStatus: 'pending',
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    }

    res.status(200).send('OK');
  } catch (err) {
    res.status(500).send(err.message);
  }
});
