export function buildPropertyPlaceholder(title = 'Findplace Property', accent = '#2563EB') {
  const safe = String(title).replace(/[<>&"']/g, '').slice(0, 28);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 540" fill="none">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="800" y2="540" gradientUnits="userSpaceOnUse">
        <stop stop-color="#EFF6FF"/>
        <stop offset="1" stop-color="#DBEAFE"/>
      </linearGradient>
    </defs>
    <rect width="800" height="540" fill="url(#bg)"/>
    <rect x="60" y="340" width="680" height="140" rx="20" fill="#FFFFFF" fill-opacity="0.72"/>
    <path d="M400 130L290 218V320H355V252H445V320H510V218L400 130Z" fill="${accent}" fill-opacity="0.9"/>
    <circle cx="400" cy="200" r="14" fill="#FFFFFF"/>
    <text x="400" y="405" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="28" font-weight="700" fill="#1E3A8A">${safe}</text>
    <text x="400" y="440" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="16" font-weight="500" fill="#3B82F6">Findplace · Sri Lanka Boarding</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function handleImageError(event, title) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = 'true';
  img.src = buildPropertyPlaceholder(title);
}
