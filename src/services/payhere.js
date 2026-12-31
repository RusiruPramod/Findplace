import { isFirebaseConfigured } from '../config/firebase';

const PAYHERE_CHECKOUT_URL =
  import.meta.env.VITE_PAYHERE_CHECKOUT_ENDPOINT || '';

/**
 * Initiates a PayHere checkout session via backend Cloud Function when configured.
 * SECURITY: Never unlocks protected details solely from a frontend callback in production.
 * In production, access is granted only after `payHereNotify` verifies the MD5 signature
 * on the backend and updates Firestore `payments` / `detailUnlocks`.
 */
export async function initiatePayHereCheckout({
  orderId,
  amountLkr,
  itemTitle,
  customer,
  purpose,
  propertyId,
}) {
  const safeAmount = Number(amountLkr || 0).toFixed(2);

  if (PAYHERE_CHECKOUT_URL) {
    const res = await fetch(PAYHERE_CHECKOUT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId,
        amount: safeAmount,
        currency: 'LKR',
        itemTitle,
        purpose,
        propertyId,
        customer: {
          id: customer?.id || '',
          name: customer?.name || '',
          email: customer?.email || '',
          phone: customer?.phone || '',
        },
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(err || 'Unable to start PayHere checkout.');
    }

    const payload = await res.json();
    // Submit signed PayHere form in a new tab/window or redirect to sandbox/live PayHere
    if (payload?.actionUrl && payload?.fields) {
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = payload.actionUrl;
      form.target = '_blank';
      Object.entries(payload.fields).forEach(([k, v]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = k;
        input.value = String(v ?? '');
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
      document.body.removeChild(form);
    }

    return {
      orderId: payload?.orderId || orderId,
      requiresBackendWebhook: true,
      verified: false,
    };
  }

  // Local development fallback when Firebase/PayHere backend endpoint is not yet deployed
  if (!isFirebaseConfigured || import.meta.env.DEV) {
    await new Promise((r) => setTimeout(r, 900));
    return {
      orderId,
      paymentId: `PH-SIM-${Date.now()}`,
      requiresBackendWebhook: false,
      verified: true,
      sandbox: true,
    };
  }

  throw new Error(
    'PayHere backend checkout endpoint is not configured. Please set VITE_PAYHERE_CHECKOUT_ENDPOINT and deploy Firebase Functions.'
  );
}
