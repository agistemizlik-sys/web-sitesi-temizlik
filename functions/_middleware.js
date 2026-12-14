import { isHoneypotProbe, generateDecoyResponse, alertHoneypotTrigger } from './api/_deception.js';
import { isVpnOrProxy, generateVpnBlockScreen } from './api/_vpnGuard.js';
import { isVulnScanner, applyEnterpriseSecurityHeaders } from './api/_security.js';
import { CITIES, COMPANY } from '../src/js/data/cities.js';

/**
 * RELAXAX — Edge SEO, Canonical & Security Middleware (Cloudflare Pages Functions)
 * Synced directly with src/js/data/cities.js so SEO metadata never drifts.
 */

const ORIGIN = COMPANY.domain;

const BOT_RE = new RegExp(
  [
    'googlebot', 'google-inspectiontool', 'storebot-google', 'adsbot-google', 'mediapartners-google',
    'bingbot', 'bingpreview', 'msnbot',
    'yandex(bot|images|metrika)?', 'duckduckbot', 'baiduspider', 'slurp', 'applebot', 'petalbot',
    'facebookexternalhit', 'facebot',
    'whatsapp', 'twitterbot', 'linkedinbot', 'telegrambot', 'slackbot', 'discordbot',
    'pinterest(bot)?', 'redditbot', 'skypeuripreview', 'vkshare', 'embedly',
    'semrushbot', 'ahrefsbot', 'screaming frog', 'rogerbot', 'dotbot',
  ].join('|'),
  'i',
);

const AI_SCRAPER_BOT_RE = new RegExp(
  [
    'gptbot', 'chatgpt-user', 'claudebot', 'claude-web', 'anthropic-ai',
    'ccbot', 'perplexitybot', 'bytespider', 'diffbot', 'imagesiftbot',
    'cohere-training-data-crawler', 'omgilibot', 'meta-externalagent',
    'scrapy', 'seekr', 'amazonbot', 'turnitin', 'ia_archiver',
  ].join('|'),
  'i',
);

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

export async function onRequest(context) {
  try {
    const { request, next } = context;
    const url = new URL(request.url);

    // 1. Honeypot trap
    if (isHoneypotProbe(url.pathname)) {
      const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
      const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
      alertHoneypotTrigger(context.env, request, url.pathname, waitUntil);
      return generateDecoyResponse(url.pathname, clientIp);
    }

    // 2. Anti-Tor / High-threat guard on document requests
    const isDocRequest =
      request.method === 'GET' &&
      !url.pathname.startsWith('/api/') &&
      (url.pathname === '/' || url.pathname.endsWith('.html') || !url.pathname.includes('.'));

    if (isDocRequest && isVpnOrProxy(request)) {
      return generateVpnBlockScreen(url.searchParams.get('lang') || 'tr');
    }

    // 3. Anti-AI scraper & scanner shields
    const userAgent = request.headers.get('User-Agent') || '';
    if (AI_SCRAPER_BOT_RE.test(userAgent)) {
      return new Response(
        JSON.stringify({
          status: 403,
          error: 'Automated AI scraping forbidden.',
          copyright: 'RELAXAX. All rights reserved.',
          robots: 'noai, noimageai, noindex, nofollow',
        }),
        {
          status: 403,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
          },
        },
      );
    }

    if (isVulnScanner(request)) {
      return new Response(
        JSON.stringify({ statusCode: 403, error: 'Automated scanner blocked.' }),
        {
          status: 403,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Robots-Tag': 'noindex, nofollow',
          },
        },
      );
    }

    // 4. API routes: attach enterprise security headers
    if (url.pathname.startsWith('/api/')) {
      const apiRes = await next();
      return applyEnterpriseSecurityHeaders(apiRes);
    }

    // 5. Canonical host redirect (www -> apex)
    if (url.hostname === 'www.relaxax.com') {
      url.hostname = 'relaxax.com';
      return Response.redirect(url.toString(), 301);
    }

    // 6. Non-page static assets pass straight through
    if (!isDocRequest) return next();

    // 7. PWA offline / 404 / mobile static pages pass through untouched
    if (url.pathname === '/offline.html' || url.pathname === '/404.html' || url.pathname.startsWith('/mobile')) {
      return next();
    }

    // 8. SPA root canonicalization
    if (url.pathname !== '/') {
      return Response.redirect(`${url.origin}/${url.search}`, 301);
    }

    const response = await next();
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) return response;

    const langParam = (url.searchParams.get('lang') || '').toLowerCase();
    const cityObj = findCity(url.searchParams.get('city'));
    const lang = META[langParam] ? langParam : cityObj?.country === 'PL' ? 'pl' : 'tr';

    const withHeaders = applyEnterpriseSecurityHeaders(response);
    withHeaders.headers.set('Link', buildLinkHeader(lang, cityObj?.id));
    withHeaders.headers.append('Vary', 'User-Agent, Accept-Language');

    if (!BOT_RE.test(userAgent)) return withHeaders;

    // 9. Crawler-resolved HTML meta & JSON-LD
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
    return context.next();
  }
}
