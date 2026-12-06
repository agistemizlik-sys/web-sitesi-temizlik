/**
 * RELAXAX Anti-Tor & High-Threat Guard (XSS-safe lang sanitization)
 */

export function isVpnOrProxy(request) {
  if (!request) return false;
  const cf = request.cf || {};
  const country = (request.headers.get('CF-IPCountry') || cf.country || '').toUpperCase();
  const isTor = Boolean(cf.isTor || country === 'T1' || request.headers.get('cf-is-tor') === '1');
  if (isTor) return true;

  const threatScore = Number(cf.threatScore || 0);
  if (threatScore >= 85) return true;

  return false;
}

export function generateVpnBlockScreen(rawLang = 'tr') {
  const allowed = new Set(['tr', 'en', 'pl', 'de']);
  const safeLang = allowed.has(String(rawLang || '').toLowerCase())
    ? String(rawLang).toLowerCase()
    : 'tr';

  const content = {
    tr: {
      title: 'Anonim Proxy / Tor Bağlantısı Algılandı',
      subtitle: 'Güvenlik Protokolü',
      desc: 'Sistem güvenliği gereği Tor veya yüksek riskli anonim proxy bağlantıları kısıtlanmıştır.',
      action: 'Lütfen VPN / proxy bağlantınızı kapatıp sayfayı yenileyin.',
      btn: 'Sayfayı Yenile',
    },
    en: {
      title: 'Anonymous Proxy / Tor Detected',
      subtitle: 'Security Protocol',
      desc: 'For service verification and security, access via Tor or high-risk anonymous proxies is restricted.',
      action: 'Please disable your VPN/proxy connection and reload the page.',
      btn: 'Reload Page',
    },
    pl: {
      title: 'Wykryto połączenie Tor / Proxy',
      subtitle: 'Protokół Bezpieczeństwa',
      desc: 'Ze względów bezpieczeństwa dostęp przez sieć Tor lub anonimowe proxy jest ograniczony.',
      action: 'Wyłącz VPN/proxy i odśwież stronę.',
      btn: 'Odśwież Stronę',
    },
    de: {
      title: 'Tor / Anonymer Proxy erkannt',
      subtitle: 'Sicherheitsprotokoll',
      desc: 'Aus Sicherheitsgründen ist der Zugriff über Tor oder anonyme Proxys eingeschränkt.',
      action: 'Bitte deaktivieren Sie VPN/Proxy und laden Sie die Seite neu.',
      btn: 'Seite neu laden',
    },
  };

  const c = content[safeLang] || content.tr;
  const html = `<!DOCTYPE html>
<html lang="${safeLang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${c.title} | RELAXAX</title>
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#f7f4ee;color:#181613;font-family:system-ui,-apple-system,sans-serif}
    .card{max-width:460px;width:100%;padding:32px;background:#ffffff;border:1px solid rgba(24,22,19,.14);border-radius:16px;text-align:center;box-shadow:0 20px 48px rgba(24,22,19,.08)}
    .eyebrow{font-family:ui-monospace,monospace;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#9b7024;margin-bottom:12px}
    h1{font-size:24px;margin:0 0 12px;font-weight:500}
    p{color:#4a443b;font-size:15px;line-height:1.6;margin:0 0 16px}
    a{display:inline-block;padding:12px 24px;background:#181613;color:#f7f4ee;text-decoration:none;font-family:ui-monospace,monospace;font-size:12px;letter-spacing:.14em;text-transform:uppercase;border-radius:2px}
  </style>
</head>
<body>
  <div class="card">
    <div class="eyebrow">${c.subtitle}</div>
    <h1>${c.title}</h1>
    <p>${c.desc}</p>
    <p>${c.action}</p>
    <a href="/">${c.btn}</a>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 403,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'Cache-Control': 'no-store',
    },
  });
}
