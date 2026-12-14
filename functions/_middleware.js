import { isHoneypotProbe, generateDecoyResponse, alertHoneypotTrigger } from './api/_deception.js';
import { isVpnOrProxy, generateVpnBlockScreen } from './api/_vpnGuard.js';
import {
  isVulnScanner,
  applyEnterpriseSecurityHeaders,
  validateHttpMethod,
  inspectRequestWaf,
  executeSlidingWindowRateLimit,
  isIpQuarantined,
  recordSecurityStrike,
  isLocalhostHost,
  getTrustedClientIp,
  MAX_PAYLOAD_BYTES,
} from './api/_security.js';
import {
  evaluateAiShield,
  isAuthorizedReferer,
  isCodeAssetPath,
  isSeoOrSocialCrawler,
} from './api/_aiShield.js';
import { CITIES, COMPANY } from '../src/js/data/cities.js';

/**
 * RELAXAX — Enterprise Edge Defense, Anti-AI-Scraping, WAF & SEO Middleware
 * Runs on Cloudflare Pages Functions. Synced directly with src/js/data/cities.js.
 */

const ORIGIN = COMPANY.domain;

const SENSITIVE_MUTATION_PATHS = new Set([
  '/api/contact',
  '/api/promo',
  '/api/auth',
  '/api/otp',
  '/api/newsletter',
  '/api/reviews',
  '/api/orders',
  '/api/leads',
  '/api/payment',
]);

const MEDIA_ASSET_PREFIXES = ['/images/', '/videos/'];

const STATIC_PASS_PATHS = new Set([
  '/offline.html',
  '/404.html',
  '/sw.js',
  '/site.webmanifest',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/favicon.ico',
  '/favicon-96.png',
  '/apple-touch-icon.png',
]);

const META = {
  tr: {
    htmlLang: 'tr',
    ogLocale: 'tr_TR',
    title: 'RELAXAX — Mimari Hassasiyette Lüks Ev & Ofis Temizliği',
    description:
      'HEPA-14 filtrasyon, 140°C buhar teknolojisi, 48 nokta dijital hijyen protokolü ve canlı ekip takibi ile Türkiye’nin 9 şehrinde ve Varşova’da ayrıcalıklı temizlik.',
  },
  en: {
    htmlLang: 'en',
    ogLocale: 'en_US',
    title: 'RELAXAX — Architectural Luxury Home & Office Cleaning',
    description:
      'HEPA-14 filtration, 140°C dry steam, 48-point digital hygiene protocol and live crew tracking across 9 cities in Turkey and Warsaw, Poland.',
  },
  pl: {
    htmlLang: 'pl',
    ogLocale: 'pl_PL',
    title: 'RELAXAX — Luksusowe Sprzątanie Domów i Biur',
    description:
      'Filtracja HEPA-14, para 140°C, 48-punktowy protokół higieny i śledzenie zespołu na żywo w Warszawie oraz w 9 miastach Turcji.',
  },
  de: {
    htmlLang: 'de',
    ogLocale: 'de_DE',
    title: 'RELAXAX — Luxus-Haus- & Büroreinigung auf Architekturniveau',
    description:
      'HEPA-14-Filtration, 140°C Trockendampf, 48-Punkte-Hygieneprotokoll und Live-Teamverfolgung in 9 Städten der Türkei sowie in Warschau.',
  },
};

function findCity(cityParam) {
  if (!cityParam) return null;
  const target = cityParam.toLowerCase();
  return CITIES.find((c) => c.id.toLowerCase() === target) || null;
}

function variantUrl(lang, cityId) {
  const params = new URLSearchParams();
  if (lang && lang !== 'tr') params.set('lang', lang);
  if (cityId) params.set('city', cityId.toLowerCase());
  const qs = params.toString();
  return `${ORIGIN}/${qs ? `?${qs}` : ''}`;
}

function buildLinkHeader(lang, cityId) {
  return [
    `<${variantUrl('tr')}>; rel="alternate"; hreflang="tr"`,
    `<${variantUrl('en')}>; rel="alternate"; hreflang="en"`,
    `<${variantUrl('pl')}>; rel="alternate"; hreflang="pl"`,
    `<${variantUrl('de')}>; rel="alternate"; hreflang="de"`,
    `<${variantUrl('tr')}>; rel="alternate"; hreflang="x-default"`,
    `<${variantUrl(lang, cityId)}>; rel="canonical"`,
  ].join(', ');
}

function buildCityMeta(cityObj, lang) {
  const cityName = cityObj.name[lang] || cityObj.name.tr;
  if (lang === 'pl') {
    return {
      title: `Sprzątanie ${cityName} | RELAXAX`,
      description: `Profesjonalne sprzątanie mieszkań, willi i biur w ${cityName}. Filtracja HEPA-14, para 140°C i wycena online bez przedpłaty.`,
    };
  }
  if (lang === 'en') {
    return {
      title: `${cityName} Luxury Cleaning | RELAXAX`,
      description: `Architectural home, villa and office cleaning in ${cityName}. HEPA-14 filtration, 140°C steam and transparent online booking with zero prepayment.`,
    };
  }
  if (lang === 'de') {
    return {
      title: `Luxusreinigung ${cityName} | RELAXAX`,
      description: `Professionelle Haus-, Villen- und Büroreinigung in ${cityName}. HEPA-14-Filtration, 140°C Dampf und Buchung ohne Vorkasse.`,
    };
  }
  return {
    title: `${cityName} Lüks Ev & Ofis Temizliği | RELAXAX`,
    description: `${cityName} genelinde HEPA-14, 140°C buhar ve 48 nokta dijital hijyen protokolüyle ön ödemesiz profesyonel temizlik.`,
  };
}

function buildSchemaGraph(lang, cityObj) {
  const meta = cityObj ? buildCityMeta(cityObj, lang) : META[lang];
  const pageUrl = variantUrl(lang, cityObj?.id);
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfessionalService',
        '@id': `${ORIGIN}/#organization`,
        name: COMPANY.brand,
        url: `${ORIGIN}/`,
        logo: `${ORIGIN}/images/logo-512.png`,
        image: `${ORIGIN}/images/og-image.png`,
        description: META[lang].description,
        telephone: COMPANY.phoneTel,
        email: COMPANY.email,
        priceRange: '₺₺',
        openingHoursSpecification: {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
          opens: '08:00',
          closes: '22:00',
        },
        areaServed: CITIES.map((c) => ({
          '@type': 'City',
          name: c.name[lang] || c.name.tr,
          address: { '@type': 'PostalAddress', addressCountry: c.country },
        })),
      },
      {
        '@type': 'WebSite',
        '@id': `${ORIGIN}/#website`,
        url: `${ORIGIN}/`,
        name: COMPANY.brand,
        publisher: { '@id': `${ORIGIN}/#organization` },
        inLanguage: ['tr', 'en', 'pl', 'de'],
      },
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: meta.title,
        description: meta.description,
        isPartOf: { '@id': `${ORIGIN}/#website` },
        about: { '@id': `${ORIGIN}/#organization` },
        inLanguage: lang,
      },
    ],
  });
}

function resolveRateLimitPolicy(method, pathname) {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  const isMutation = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';

  if (normalizedPath.startsWith('/api/')) {
    if (method === 'OPTIONS') {
      return { bucket: 'api-options', maxRequests: 120, windowSecs: 60 };
    }
    if (normalizedPath === '/api/health') {
      return { bucket: 'api-health', maxRequests: 120, windowSecs: 60 };
    }
    if (isMutation) {
      if (SENSITIVE_MUTATION_PATHS.has(normalizedPath)) {
        return { bucket: `api-mut:${normalizedPath}`, maxRequests: 10, windowSecs: 60 };
      }
      return { bucket: `api-mut:${normalizedPath}`, maxRequests: 30, windowSecs: 60 };
    }
    return { bucket: 'api-read', maxRequests: 60, windowSecs: 60 };
  }

  if (normalizedPath.startsWith('/assets/') || isCodeAssetPath(normalizedPath)) {
    return { bucket: 'asset-code', maxRequests: 45, windowSecs: 60 };
  }

  if (MEDIA_ASSET_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix))) {
    return { bucket: 'asset-media', maxRequests: 240, windowSecs: 60 };
  }

  return { bucket: 'doc-page', maxRequests: 60, windowSecs: 60 };
}

export async function onRequest(context) {
  const { request, next, env } = context;
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return applyEnterpriseSecurityHeaders(
      new Response(JSON.stringify({ success: false, error: 'Malformed request URL.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }),
      { robots: 'noindex, nofollow, noai, noimageai, noarchive' },
    );
  }

  const pathname = url.pathname;
  const method = String(request.method || 'GET').toUpperCase();
  const isLocal = isLocalhostHost(url.hostname);
  const clientIp = getTrustedClientIp(request);

  // 1. Strict HTTP method validation
  const methodCheck = validateHttpMethod(request, pathname);
  if (!methodCheck.allowed) {
    return applyEnterpriseSecurityHeaders(methodCheck.response, {
      robots: 'noindex, nofollow, noai, noimageai, noarchive',
    });
  }

  // 2. Active IP quarantine check (production external IPs only)
  if (await isIpQuarantined(env, request)) {
    const traceId = `RLX-BAN-${Date.now().toString(36).toUpperCase()}`;
    return applyEnterpriseSecurityHeaders(
      new Response(
        JSON.stringify({
          success: false,
          code: 'ERR_RLX_IP_QUARANTINED',
          error: 'Access temporarily restricted due to repeated security violations.',
          traceId,
        }),
        {
          status: 403,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-RELAXAX-Trace-ID': traceId,
          },
        },
      ),
      { robots: 'noindex, nofollow, noai, noimageai, noarchive' },
    );
  }

  // 3. Honeypot & deception trap endpoints (/llms.txt, /llms-full.txt, /.well-known/ai-plugin.json,
  //    /_source-map, /api/v1/internal-export, /api/v1/dump, /*.map, /src/*, /.env, /wp-admin, etc.)
  if (isHoneypotProbe(pathname)) {
    const alertPromise = alertHoneypotTrigger(env, request, pathname, waitUntil);
    if (waitUntil) waitUntil(alertPromise);
    else await alertPromise;
    return applyEnterpriseSecurityHeaders(generateDecoyResponse(pathname, clientIp), {
      robots: 'noindex, nofollow, noai, noimageai, noarchive',
    });
  }

  // 4. Automated vulnerability scanner block
  if (isVulnScanner(request)) {
    const strikeTask = recordSecurityStrike(env, request, 'VULN_SCANNER', request.headers.get('User-Agent') || '', waitUntil, 2);
    if (waitUntil) waitUntil(strikeTask);
    else await strikeTask;
    return applyEnterpriseSecurityHeaders(
      new Response(
        JSON.stringify({
          success: false,
          statusCode: 403,
          code: 'ERR_RLX_SCANNER_BLOCKED',
          error: 'Automated vulnerability scanner blocked.',
        }),
        {
          status: 403,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        },
      ),
      { robots: 'noindex, nofollow, noai, noimageai, noarchive' },
    );
  }

  // 5. Public health check fast-path (GET / HEAD /api/health — never break uptime checks!)
  if (pathname === '/api/health' && (method === 'GET' || method === 'HEAD')) {
    const healthWaf = await inspectRequestWaf(request, url, { skipBody: true });
    if (healthWaf.blocked) {
      return applyEnterpriseSecurityHeaders(healthWaf.response, {
        robots: 'noindex, nofollow, noai, noimageai, noarchive',
      });
    }
    const healthRate = await executeSlidingWindowRateLimit(env, request, {
      bucket: 'api-health',
      maxRequests: 120,
      windowSecs: 60,
      waitUntil,
    });
    if (!healthRate.allowed) {
      return applyEnterpriseSecurityHeaders(healthRate.response, {
        robots: 'noindex, nofollow, noai, noimageai, noarchive',
      });
    }
    const healthRes = await next();
    return applyEnterpriseSecurityHeaders(healthRes, {
      robots: 'noindex, nofollow, noai, noimageai, noarchive',
    });
  }

  // 6. Public crawl-policy files (/robots.txt, /sitemap.xml)
  if ((pathname === '/robots.txt' || pathname === '/sitemap.xml') && (method === 'GET' || method === 'HEAD')) {
    const policyWaf = await inspectRequestWaf(request, url, { skipBody: true });
    if (policyWaf.blocked) {
      return applyEnterpriseSecurityHeaders(policyWaf.response, {
        robots: 'noindex, nofollow, noai, noimageai, noarchive',
      });
    }
    const policyRes = await next();
    return applyEnterpriseSecurityHeaders(policyRes);
  }

  // 7. Heavy Anti-AI-Scraper, Anti-Site-Cloner & Crawler Scope Shield
  const aiShield = evaluateAiShield(request, url);
  if (aiShield.blocked) {
    const strikeTask = recordSecurityStrike(
      env,
      request,
      aiShield.attackType || 'AI_SHIELD_BLOCK',
      `${aiShield.signature || 'unknown'} @ ${pathname}`,
      waitUntil,
      1,
    );
    if (waitUntil) waitUntil(strikeTask);
    else await strikeTask;
    return applyEnterpriseSecurityHeaders(aiShield.response, {
      robots: 'noindex, nofollow, noai, noimageai, noarchive',
    });
  }

  // 8. Enterprise Edge WAF & Max Body Size Guard (>32 KB -> 413)
  const wafResult = await inspectRequestWaf(request, url, { maxBodyBytes: MAX_PAYLOAD_BYTES });
  if (wafResult.blocked) {
    if (wafResult.status !== 413) {
      const strikeTask = recordSecurityStrike(
        env,
        request,
        `WAF:${wafResult.attackType}`,
        wafResult.snippet || pathname,
        waitUntil,
        1,
      );
      if (waitUntil) waitUntil(strikeTask);
      else await strikeTask;
    }
    return applyEnterpriseSecurityHeaders(wafResult.response, {
      robots: 'noindex, nofollow, noai, noimageai, noarchive',
    });
  }

  // 9. Sliding-Window Per-IP Rate Limiting (separate limits for API mutations, API reads, assets, docs)
  const ratePolicy = resolveRateLimitPolicy(method, pathname);
  const rateResult = await executeSlidingWindowRateLimit(env, request, {
    ...ratePolicy,
    waitUntil,
  });
  if (!rateResult.allowed) {
    return applyEnterpriseSecurityHeaders(rateResult.response, {
      robots: 'noindex, nofollow, noai, noimageai, noarchive',
    });
  }

  try {
    // 10. API routes pass-through with enterprise headers & rate-limit telemetry
    if (pathname.startsWith('/api/')) {
      const apiRes = await next();
      const hardenedApi = applyEnterpriseSecurityHeaders(apiRes, {
        robots: 'noindex, nofollow, noai, noimageai, noarchive',
      });
      if (typeof rateResult.limit === 'number') {
        hardenedApi.headers.set('X-RateLimit-Limit', String(rateResult.limit));
        hardenedApi.headers.set('X-RateLimit-Remaining', String(rateResult.remaining));
      }
      return hardenedApi;
    }

    // 11. Canonical host redirect (www -> apex)
    if (url.hostname === 'www.relaxax.com') {
      url.hostname = 'relaxax.com';
      return Response.redirect(url.toString(), 301);
    }

    const isDocRequest =
      (method === 'GET' || method === 'HEAD') &&
      !pathname.startsWith('/api/') &&
      (pathname === '/' || pathname.endsWith('.html') || !pathname.includes('.'));

    // 12. Anti-Tor / High-threat guard on production document requests
    if (isDocRequest && !isLocal && isVpnOrProxy(request)) {
      return applyEnterpriseSecurityHeaders(
        generateVpnBlockScreen(url.searchParams.get('lang') || 'tr'),
        { robots: 'noindex, nofollow, noai, noimageai, noarchive' },
      );
    }

    // 13. Legitimate static assets & PWA/mobile pages pass cleanly through
    if (
      !isDocRequest ||
      STATIC_PASS_PATHS.has(pathname) ||
      pathname.startsWith('/mobile') ||
      pathname.startsWith('/images/') ||
      pathname.startsWith('/videos/') ||
      pathname.startsWith('/assets/')
    ) {
      const staticRes = await next();
      const isProtectedBundle = pathname.startsWith('/assets/') || isCodeAssetPath(pathname);
      const staticRobots =
        isProtectedBundle || pathname === '/sw.js'
          ? 'noindex, nofollow, noai, noimageai, noarchive'
          : undefined;
      const hardenedStatic = applyEnterpriseSecurityHeaders(staticRes, { robots: staticRobots });

      if (isProtectedBundle) {
        // Prevent Cloudflare shared CDN edge caching so every /assets/* request always runs
        // _middleware.js -> _aiShield.js, while keeping 1-year private browser caching for real users.
        hardenedStatic.headers.set(
          'Cache-Control',
          pathname === '/sw.js' ? 'no-cache, no-store, must-revalidate' : 'private, max-age=31536000, immutable',
        );
        hardenedStatic.headers.set('CDN-Cache-Control', 'no-store');
        hardenedStatic.headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
        hardenedStatic.headers.set('Vary', 'Origin, Referer, Sec-Fetch-Dest, Sec-Fetch-Site, User-Agent');

        // Remove Cloudflare Pages' default Access-Control-Allow-Origin: * on protected code assets
        hardenedStatic.headers.delete('Access-Control-Allow-Origin');
        const reqOrigin = request.headers.get('Origin');
        if (reqOrigin && isAuthorizedReferer(reqOrigin, url)) {
          hardenedStatic.headers.set('Access-Control-Allow-Origin', reqOrigin);
        }
      }

      return hardenedStatic;
    }

    // 14. SPA root canonicalization
    if (pathname !== '/') {
      return Response.redirect(`${url.origin}/${url.search}`, 301);
    }

    const response = await next();
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) {
      return applyEnterpriseSecurityHeaders(response);
    }

    const langParam = (url.searchParams.get('lang') || '').toLowerCase();
    const cityObj = findCity(url.searchParams.get('city'));
    const lang = META[langParam] ? langParam : cityObj?.country === 'PL' ? 'pl' : 'tr';

    const withHeaders = applyEnterpriseSecurityHeaders(response, {
      robots: 'noai, noimageai, noarchive',
    });
    withHeaders.headers.set('Link', buildLinkHeader(lang, cityObj?.id));
    withHeaders.headers.append('Vary', 'User-Agent, Accept-Language');

    const userAgent = request.headers.get('User-Agent') || '';
    if (!isSeoOrSocialCrawler(userAgent)) {
      return withHeaders;
    }

    // 15. Legitimate search/social crawler-resolved HTML meta & JSON-LD
    const meta = cityObj ? buildCityMeta(cityObj, lang) : META[lang];
    const pageUrl = variantUrl(lang, cityObj?.id);

    return new HTMLRewriter()
      .on('html', { element(el) { el.setAttribute('lang', META[lang].htmlLang); } })
      .on('title', { element(el) { el.setInnerContent(meta.title); } })
      .on('meta[name="description"]', { element(el) { el.setAttribute('content', meta.description); } })
      .on('meta[name="twitter:title"]', { element(el) { el.setAttribute('content', meta.title); } })
      .on('meta[name="twitter:description"]', { element(el) { el.setAttribute('content', meta.description); } })
      .on('meta[property="og:title"]', { element(el) { el.setAttribute('content', meta.title); } })
      .on('meta[property="og:description"]', { element(el) { el.setAttribute('content', meta.description); } })
      .on('meta[property="og:url"]', { element(el) { el.setAttribute('content', pageUrl); } })
      .on('meta[property="og:locale"]', { element(el) { el.setAttribute('content', META[lang].ogLocale); } })
      .on('link[rel="canonical"]', { element(el) { el.setAttribute('href', pageUrl); } })
      .on('script#schema-graph', { element(el) { el.setInnerContent(buildSchemaGraph(lang, cityObj), { html: true }); } })
      .transform(withHeaders);
  } catch (edgeErr) {
    console.warn('[EDGE_MIDDLEWARE_FALLBACK]', edgeErr);
    return applyEnterpriseSecurityHeaders(await next());
  }
}
