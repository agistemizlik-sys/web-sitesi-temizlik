/**
 * RELAXAX Heavy Anti-AI-Scraper, Anti-Site-Cloner & Fetch-Metadata Edge Shield
 * Actively detects and blocks 70+ AI training/agent bots, site copiers, HTTP scrapers,
 * headless automation frameworks, and cross-site/raw code harvesters while preserving
 * 100% compatibility for real human browsers, legitimate search indexers (scoped to HTML /
 * and /sitemap.xml), health checks, and local development.
 */

import { isLocalhostHost } from './_security.js';

/**
 * 70+ structured AI crawler, agent scraper, site-cloner, headless & SEO-scraper signatures.
 * AI training/agent crawlers return HTTP 451 (Unavailable For Legal Reasons);
 * site cloners, HTTP libraries, headless automation & SEO scrapers return HTTP 403 (Forbidden).
 */
export const AI_SCRAPER_SIGNATURES = [
  // --- AI Training, LLM Ingestion & AI Search/Agent Bots (HTTP 451) ---
  { id: 'GPTBot', pattern: /\bgptbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'ChatGPT-User', pattern: /chatgpt-user/i, category: 'ai_agent', status: 451 },
  { id: 'ChatGPT-Operator', pattern: /chatgpt-operator|openai-agent/i, category: 'ai_agent', status: 451 },
  { id: 'OAI-SearchBot', pattern: /oai-searchbot/i, category: 'ai_crawler', status: 451 },
  { id: 'ClaudeBot', pattern: /\bclaudebot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Claude-Web', pattern: /claude-web/i, category: 'ai_agent', status: 451 },
  { id: 'Claude-SearchBot', pattern: /claude-searchbot/i, category: 'ai_crawler', status: 451 },
  { id: 'anthropic-ai', pattern: /anthropic-ai/i, category: 'ai_crawler', status: 451 },
  { id: 'PerplexityBot', pattern: /perplexitybot/i, category: 'ai_crawler', status: 451 },
  { id: 'Perplexity-User', pattern: /perplexity-user/i, category: 'ai_agent', status: 451 },
  { id: 'CCBot', pattern: /\bccbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Bytespider', pattern: /\bbytespider\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Amazonbot', pattern: /\bamazonbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Google-Extended', pattern: /google-extended/i, category: 'ai_crawler', status: 451 },
  { id: 'Google-CloudVertexBot', pattern: /google-cloudvertexbot/i, category: 'ai_crawler', status: 451 },
  { id: 'GoogleOther', pattern: /\bgoogleother\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Applebot-Extended', pattern: /applebot-extended/i, category: 'ai_crawler', status: 451 },
  { id: 'Meta-ExternalAgent', pattern: /meta-externalagent/i, category: 'ai_crawler', status: 451 },
  { id: 'Meta-ExternalFetcher', pattern: /meta-externalfetcher/i, category: 'ai_agent', status: 451 },
  { id: 'FacebookBot', pattern: /\bfacebookbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Diffbot', pattern: /\bdiffbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Cohere-ai', pattern: /cohere-ai|cohere-training-data-crawler/i, category: 'ai_crawler', status: 451 },
  { id: 'YouBot', pattern: /\byoubot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Firecrawl', pattern: /\bfirecrawl\b/i, category: 'ai_scraper', status: 451 },
  { id: 'Crawl4AI', pattern: /\bcrawl4ai\b/i, category: 'ai_scraper', status: 451 },
  { id: 'Apify', pattern: /\bapify(bot)?\b/i, category: 'ai_scraper', status: 451 },
  { id: 'Jina', pattern: /\bjina(ai|bot|reader|-ai)?\b|r\.jina\.ai|s\.jina\.ai/i, category: 'ai_scraper', status: 451 },
  { id: 'Webz.io', pattern: /webz\.io/i, category: 'ai_crawler', status: 451 },
  { id: 'Omgili', pattern: /\bomgili(bot)?\b/i, category: 'ai_crawler', status: 451 },
  { id: 'ImagesiftBot', pattern: /\bimagesiftbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Timpibot', pattern: /\btimpibot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'PetalBot', pattern: /\bpetalbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'MistralAI-User', pattern: /mistralai-user|mistralbot/i, category: 'ai_agent', status: 451 },
  { id: 'DeepSeekBot', pattern: /\bdeepseekbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'GrokBot', pattern: /\bgrokbot\b|xai-grok/i, category: 'ai_crawler', status: 451 },
  { id: 'AI2Bot', pattern: /\bai2bot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'DuckAssistBot', pattern: /\bduckassistbot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'PanguBot', pattern: /\bpangubot\b/i, category: 'ai_crawler', status: 451 },
  { id: 'KangarooBot', pattern: /kangaroo\s*bot/i, category: 'ai_crawler', status: 451 },
  { id: 'VelenPublicWebCrawler', pattern: /velenpublicwebcrawler/i, category: 'ai_crawler', status: 451 },
  { id: 'iaskspider', pattern: /\biaskspider\b/i, category: 'ai_crawler', status: 451 },
  { id: 'TurnitinBot', pattern: /\bturnitin(bot)?\b/i, category: 'ai_crawler', status: 451 },
  { id: 'Seekr', pattern: /\bseekr\b/i, category: 'ai_crawler', status: 451 },
  { id: 'ia_archiver', pattern: /\bia_archiver\b|archive\.org_bot/i, category: 'archiver', status: 451 },

  // --- Site Cloners, Offline Mirrors & Automated Harvesters (HTTP 403) ---
  { id: 'Scrapy', pattern: /\bscrapy\b/i, category: 'site_cloner', status: 403 },
  { id: 'HTTrack', pattern: /\bhttrack\b/i, category: 'site_cloner', status: 403 },
  { id: 'WebCopier', pattern: /\bwebcopier\b/i, category: 'site_cloner', status: 403 },
  { id: 'SiteSucker', pattern: /\bsitesucker\b/i, category: 'site_cloner', status: 403 },
  { id: 'CyotekWebCopy', pattern: /cyotekwebcopy/i, category: 'site_cloner', status: 403 },
  { id: 'OfflineExplorer', pattern: /offline\s+explorer/i, category: 'site_cloner', status: 403 },
  { id: 'TeleportPro', pattern: /teleport\s+pro/i, category: 'site_cloner', status: 403 },
  { id: 'WebStripper', pattern: /\bwebstripper\b/i, category: 'site_cloner', status: 403 },
  { id: 'WebZIP', pattern: /\bwebzip\b/i, category: 'site_cloner', status: 403 },
  { id: 'BlackWidow', pattern: /\bblackwidow\b/i, category: 'site_cloner', status: 403 },
  { id: 'wget', pattern: /\bwget\b/i, category: 'http_harvester', status: 403 },
  { id: 'python-requests', pattern: /python-requests/i, category: 'http_harvester', status: 403 },
  { id: 'python-urllib', pattern: /python-urllib|urllib3/i, category: 'http_harvester', status: 403 },
  { id: 'aiohttp', pattern: /\baiohttp\b/i, category: 'http_harvester', status: 403 },
  { id: 'httpx', pattern: /\bhttpx\b/i, category: 'http_harvester', status: 403 },
  { id: 'Go-http-client', pattern: /go-http-client/i, category: 'http_harvester', status: 403 },
  { id: 'node-fetch', pattern: /\bnode-fetch\b/i, category: 'http_harvester', status: 403 },
  { id: 'axios', pattern: /\baxios\b/i, category: 'http_harvester', status: 403 },
  { id: 'libwww-perl', pattern: /libwww-perl/i, category: 'http_harvester', status: 403 },
  { id: 'mechanize', pattern: /\bmechanize\b/i, category: 'http_harvester', status: 403 },
  { id: 'colly', pattern: /\bcolly\b/i, category: 'http_harvester', status: 403 },
  { id: 'Apache-HttpClient', pattern: /apache-httpclient/i, category: 'http_harvester', status: 403 },
  { id: 'RestSharp', pattern: /\brestsharp\b/i, category: 'http_harvester', status: 403 },
  { id: 'superagent', pattern: /\bsuperagent\b/i, category: 'http_harvester', status: 403 },
  { id: 'got', pattern: /\bgot\s*\(/i, category: 'http_harvester', status: 403 },

  // --- Headless Browser Automation Frameworks (HTTP 403) ---
  { id: 'HeadlessChrome', pattern: /headlesschrome/i, category: 'headless_automation', status: 403 },
  { id: 'Playwright', pattern: /\bplaywright\b/i, category: 'headless_automation', status: 403 },
  { id: 'Puppeteer', pattern: /\bpuppeteer\b/i, category: 'headless_automation', status: 403 },
  { id: 'Selenium', pattern: /\bselenium\b/i, category: 'headless_automation', status: 403 },
  { id: 'PhantomJS', pattern: /\bphantomjs\b/i, category: 'headless_automation', status: 403 },
  { id: 'CasperJS', pattern: /\bcasperjs\b/i, category: 'headless_automation', status: 403 },
  { id: 'Nightmare', pattern: /\bnightmare\b/i, category: 'headless_automation', status: 403 },

  // --- Aggressive SEO / Commercial Intelligence Scrapers (HTTP 403) ---
  { id: 'AhrefsBot', pattern: /\bahrefsbot\b/i, category: 'seo_scraper', status: 403 },
  { id: 'SemrushBot', pattern: /\bsemrushbot\b/i, category: 'seo_scraper', status: 403 },
  { id: 'DotBot', pattern: /\bdotbot\b/i, category: 'seo_scraper', status: 403 },
  { id: 'MJ12bot', pattern: /\bmj12bot\b/i, category: 'seo_scraper', status: 403 },
  { id: 'DataForSeoBot', pattern: /\bdataforseobot\b/i, category: 'seo_scraper', status: 403 },
  { id: 'BLEXBot', pattern: /\bblexbot\b/i, category: 'seo_scraper', status: 403 },
  { id: 'ScreamingFrog', pattern: /screaming\s+frog/i, category: 'seo_scraper', status: 403 },
];

// Legitimate search engine indexers (ONLY checked AFTER blocked AI crawlers above)
const LEGIT_SEARCH_INDEXER_RE = new RegExp(
  [
    'googlebot',
    'google-inspectiontool',
    'storebot-google',
    'adsbot-google',
    'mediapartners-google',
    'bingbot',
    'bingpreview',
    'msnbot',
    'yandex(bot|images|metrika)?',
    'duckduckbot',
    'baiduspider',
    'slurp',
    'applebot',
  ].join('|'),
  'i',
);

// Social sharing link-preview bots (allowed on HTML / & OG images, blocked from /api/* & /assets/*.js)
const SOCIAL_PREVIEW_BOT_RE = new RegExp(
  [
    'facebookexternalhit',
    'facebot',
    'whatsapp',
    'twitterbot',
    'linkedinbot',
    'telegrambot',
    'slackbot',
    'discordbot',
    'pinterest(bot)?',
    'redditbot',
    'skypeuripreview',
    'vkshare',
    'embedly',
  ].join('|'),
  'i',
);

// Suspicious scraper/AI-proxy custom headers
const SUSPICIOUS_SCRAPER_HEADER_PREFIXES = [
  'x-firecrawl',
  'x-apify',
  'x-jina',
  'x-scrapy',
  'x-crawl4ai',
  'x-brightdata',
  'x-oxylabs',
  'x-zenrows',
  'x-scraper-api',
  'x-diffbot',
  'x-openai-assistant',
  'x-anthropic-client',
];

const ALLOWED_REFERER_EXACT_HOSTS = new Set([
  'relaxax.com',
  'www.relaxax.com',
  'panel.relaxax.com',
  'web-temizlik-sitesi.pages.dev',
  'localhost',
  '127.0.0.1',
  '[::1]',
]);

const CODE_ASSET_RE = /\.(js|mjs|cjs|css|map|ts|tsx|jsx)$/i;
const JS_LIKE_RE = /\.(js|mjs|cjs|map|ts|tsx|jsx)$/i;
const CSS_RE = /\.css$/i;
const MAP_RE = /\.map$/i;

export function isLegitimateSearchIndexer(userAgent = '') {
  if (!userAgent) return false;
  if (matchBlockedBotSignature(userAgent)) return false;
  return LEGIT_SEARCH_INDEXER_RE.test(userAgent);
}

export function isSocialPreviewBot(userAgent = '') {
  if (!userAgent) return false;
  if (matchBlockedBotSignature(userAgent)) return false;
  return SOCIAL_PREVIEW_BOT_RE.test(userAgent);
}

export function isSeoOrSocialCrawler(userAgent = '') {
  return isLegitimateSearchIndexer(userAgent) || isSocialPreviewBot(userAgent);
}

export function matchBlockedBotSignature(userAgent = '') {
  if (!userAgent || typeof userAgent !== 'string') return null;
  for (const sig of AI_SCRAPER_SIGNATURES) {
    if (sig.pattern.test(userAgent)) {
      return sig;
    }
  }
  return null;
}

export function isAuthorizedReferer(refererHeader, requestUrl) {
  if (!refererHeader || typeof refererHeader !== 'string') return true;
  try {
    const refUrl = new URL(refererHeader);
    if (refUrl.protocol !== 'https:' && refUrl.protocol !== 'http:') return false;
    if (requestUrl && refUrl.origin === requestUrl.origin) return true;
    const host = refUrl.hostname.toLowerCase();
    if (ALLOWED_REFERER_EXACT_HOSTS.has(host)) return true;
    if (host.endsWith('.relaxax.com') || host.endsWith('.web-temizlik-sitesi.pages.dev')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isCodeAssetPath(pathname = '') {
  if (!pathname || pathname.startsWith('/api/')) return false;
  return CODE_ASSET_RE.test(pathname);
}

function detectSuspiciousHeaders(request, url, isLocal) {
  const headers = request.headers;

  for (const [rawKey, rawVal] of headers.entries()) {
    const key = rawKey.toLowerCase();
    for (const prefix of SUSPICIOUS_SCRAPER_HEADER_PREFIXES) {
      if (key.startsWith(prefix)) {
        return {
          blocked: true,
          id: `Header:${key}`,
          category: 'scraper_proxy_header',
          status: 451,
          reason: `Unauthorized scraping header (${key})`,
        };
      }
    }
    if (key === 'sec-ch-ua' && /headlesschrome|playwright|puppeteer/i.test(rawVal || '')) {
      return {
        blocked: true,
        id: 'Sec-CH-UA:Headless',
        category: 'headless_automation',
        status: 403,
        reason: 'Headless browser client hint detected',
      };
    }
  }

  // Production-only header anomaly checks (never interfere with local dev/smoke fetches)
  if (!isLocal) {
    const ua = (headers.get('user-agent') || '').trim();
    if (!ua || ua.length < 8) {
      return {
        blocked: true,
        id: 'Missing-User-Agent',
        category: 'header_anomaly',
        status: 403,
        reason: 'Missing or malformed User-Agent header',
      };
    }

    if (/^curl\//i.test(ua)) {
      return {
        blocked: true,
        id: 'curl',
        category: 'http_harvester',
        status: 403,
        reason: 'Automated CLI scraper blocked',
      };
    }

    // Spoofed modern Chrome/Firefox UA hitting HTML root '/' with zero browser negotiation headers
    // (excludes /offline.html and /404.html so Service Worker cache.addAll() precaching never trips)
    const isHtmlRoot = url.pathname === '/';
    const claimsModernDesktopBrowser =
      /mozilla\/5\.0/i.test(ua) && /(chrome|firefox)\/1\d\d\./i.test(ua) && !/mobile|android|iphone|ipad/i.test(ua);
    if (isHtmlRoot && claimsModernDesktopBrowser) {
      const accept = (headers.get('accept') || '').toLowerCase();
      const acceptLang = headers.get('accept-language');
      const secFetchDest = headers.get('sec-fetch-dest');
      const secFetchMode = headers.get('sec-fetch-mode');
      const secChUa = headers.get('sec-ch-ua');
      if (!acceptLang && !secFetchDest && !secFetchMode && !secChUa && (!accept || accept === '*/*')) {
        return {
          blocked: true,
          id: 'Spoofed-Browser-Anomaly',
          category: 'header_anomaly',
          status: 403,
          reason: 'Browser header fingerprint anomaly detected',
        };
      }
    }
  }

  return { blocked: false };
}

/**
 * Deterministic JS/CSS hard-error payload for unauthorized code/asset scraping & cloning.
 * Throws Error("ERR_RLX_UNAUTHORIZED_CLONE") immediately so automated mirrors & browser cloners fail.
 */
export function createAssetCloneBlockResponse({ reason = 'Unauthorized asset access', pathname = '', traceId = '' } = {}) {
  const tid = traceId || `RLX-CLONE-${Date.now().toString(36).toUpperCase()}`;
  const isCss = CSS_RE.test(pathname);

  const headers = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'CDN-Cache-Control': 'no-store',
    'Cloudflare-CDN-Cache-Control': 'no-store',
    'Vary': 'Origin, Referer, Sec-Fetch-Dest, Sec-Fetch-Site, User-Agent',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
    'X-RELAXAX-Shield': 'clone-blocked',
    'X-RELAXAX-Block-Code': 'ERR_RLX_UNAUTHORIZED_CLONE',
    'X-RELAXAX-Trace-ID': tid,
  };

  if (isCss) {
    const cssBody = [
      `/* RELAXAX Anti-Clone Edge Shield — Error("ERR_RLX_UNAUTHORIZED_CLONE") */`,
      `/* Reason: ${reason} | Trace: ${tid} */`,
      `html::before { content: "ERR_RLX_UNAUTHORIZED_CLONE"; display: none; }`,
    ].join('\n');

    return new Response(cssBody, {
      status: 403,
      headers: {
        ...headers,
        'Content-Type': 'text/css; charset=utf-8',
      },
    });
  }

  const jsBody = [
    `/* RELAXAX Anti-Clone Edge Shield — Trace: ${tid} */`,
    `/* Reason: ${reason} */`,
    `(() => {`,
    `  const err = new Error("ERR_RLX_UNAUTHORIZED_CLONE");`,
    `  err.code = "ERR_RLX_UNAUTHORIZED_CLONE";`,
    `  err.traceId = "${tid}";`,
    `  throw err;`,
    `})();`,
  ].join('\n');

  return new Response(jsBody, {
    status: 403,
    headers: {
      ...headers,
      'Content-Type': 'application/javascript; charset=utf-8',
    },
  });
}

/**
 * Structured JSON deterministic hard error response (403 Forbidden / 451 Unavailable For Legal Reasons).
 */
export function createAiBlockResponse({
  status = 403,
  code = 'ERR_RLX_AI_SCRAPER_BLOCKED',
  category = 'ai_crawler',
  signature = 'unknown',
  reason = 'Automated AI scraping and site cloning are strictly prohibited.',
  traceId = '',
} = {}) {
  const tid = traceId || `RLX-AI-${Date.now().toString(36).toUpperCase()}`;
  const httpStatus = status === 451 ? 451 : 403;

  return new Response(
    JSON.stringify({
      success: false,
      status: httpStatus,
      code,
      error: reason,
      category,
      signature,
      copyright: 'RELAXAX. All rights reserved.',
      legalNotice:
        'RELAXAX reserves all rights including text and data mining (TDM) opt-out under EU Directive 2019/790 Art. 4.',
      robots: 'noindex, nofollow, noai, noimageai, noarchive',
      traceId: tid,
      timestamp: new Date().toISOString(),
    }),
    {
      status: httpStatus,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'CDN-Cache-Control': 'no-store',
        'Cloudflare-CDN-Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
        'X-RELAXAX-Shield': 'blocked',
        'X-RELAXAX-Block-Code': code,
        'X-RELAXAX-Trace-ID': tid,
      },
    },
  );
}

/**
 * Protects JS/CSS/source-map bundles against unauthorized downloading, mirroring,
 * cross-site embedding, and direct harvesting via Fetch Metadata + Referer checks.
 */
export function evaluateAssetCloneShield(request, url) {
  const pathname = url.pathname;
  if (!isCodeAssetPath(pathname)) {
    return { blocked: false };
  }

  const traceId = `RLX-CLONE-${Date.now().toString(36).toUpperCase()}`;

  // 1. Source maps are ALWAYS blocked
  if (MAP_RE.test(pathname)) {
    return {
      blocked: true,
      attackType: 'SOURCE_MAP_HARVEST',
      signature: 'source-map',
      response: createAssetCloneBlockResponse({
        reason: 'Source map harvesting blocked',
        pathname,
        traceId,
      }),
    };
  }

  // 2. Unauthorized or cross-site Referer / Origin -> immediate 403 clone error
  const referer = request.headers.get('referer');
  if (referer && !isAuthorizedReferer(referer, url)) {
    return {
      blocked: true,
      attackType: 'CROSS_SITE_ASSET_CLONE',
      signature: 'unauthorized-referer',
      response: createAssetCloneBlockResponse({
        reason: 'Unauthorized cross-site Referer header',
        pathname,
        traceId,
      }),
    };
  }

  const origin = request.headers.get('origin');
  if (origin && !isAuthorizedReferer(origin, url)) {
    return {
      blocked: true,
      attackType: 'CROSS_SITE_ASSET_ORIGIN',
      signature: 'unauthorized-origin',
      response: createAssetCloneBlockResponse({
        reason: 'Unauthorized cross-site Origin header',
        pathname,
        traceId,
      }),
    };
  }

  // 3. Explicit cross-site Fetch Metadata -> immediate 403 clone error
  const secFetchSite = (request.headers.get('sec-fetch-site') || '').toLowerCase();
  if (secFetchSite === 'cross-site') {
    return {
      blocked: true,
      attackType: 'CROSS_SITE_FETCH_METADATA',
      signature: 'sec-fetch-site:cross-site',
      response: createAssetCloneBlockResponse({
        reason: 'Cross-site asset fetch prohibited',
        pathname,
        traceId,
      }),
    };
  }

  // 4. Service worker registration (/sw.js)
  const secFetchDest = (request.headers.get('sec-fetch-dest') || '').toLowerCase();
  const swHeader = (request.headers.get('service-worker') || '').toLowerCase();
  if (pathname === '/sw.js') {
    if (swHeader === 'script' || secFetchDest === 'serviceworker' || secFetchDest === 'script') {
      return { blocked: false };
    }
    return {
      blocked: true,
      attackType: 'DIRECT_SW_HARVEST',
      signature: `sec-fetch-dest:${secFetchDest || 'missing'}`,
      response: createAssetCloneBlockResponse({
        reason: 'Missing valid Service-Worker / Sec-Fetch-Dest metadata',
        pathname,
        traceId,
      }),
    };
  }

  // 5. Fetch Metadata Sec-Fetch-Dest validation for .js / .css bundles
  const hasSameOriginReferer = Boolean(referer && isAuthorizedReferer(referer, url));
  if (JS_LIKE_RE.test(pathname)) {
    const validJsDest =
      secFetchDest === 'script' ||
      secFetchDest === 'worker' ||
      secFetchDest === 'sharedworker' ||
      secFetchDest === 'serviceworker' ||
      (secFetchDest === 'empty' && secFetchSite === 'same-origin' && hasSameOriginReferer);

    if (!validJsDest) {
      return {
        blocked: true,
        attackType: 'SCRAPED_JS_NO_FETCH_METADATA',
        signature: `sec-fetch-dest:${secFetchDest || 'missing'}`,
        response: createAssetCloneBlockResponse({
          reason: 'Missing or invalid browser Sec-Fetch-Dest metadata for script bundle',
          pathname,
          traceId,
        }),
      };
    }
  } else if (CSS_RE.test(pathname)) {
    const validCssDest =
      secFetchDest === 'style' ||
      (secFetchDest === 'empty' && secFetchSite === 'same-origin' && hasSameOriginReferer);

    if (!validCssDest) {
      return {
        blocked: true,
        attackType: 'SCRAPED_CSS_NO_FETCH_METADATA',
        signature: `sec-fetch-dest:${secFetchDest || 'missing'}`,
        response: createAssetCloneBlockResponse({
          reason: 'Missing or invalid browser Sec-Fetch-Dest metadata for stylesheet',
          pathname,
          traceId,
        }),
      };
    }
  }

  return { blocked: false };
}

/**
 * Master Edge AI-Scraper, Crawler-Scoping & Anti-Clone Evaluator.
 */
export function evaluateAiShield(request, url) {
  const pathname = url.pathname;
  const userAgent = request.headers.get('user-agent') || '';
  const isLocal = isLocalhostHost(url.hostname);
  const isCodeAsset = isCodeAssetPath(pathname);

  // 1. Explicit 70+ AI bots, site cloners, HTTP scrapers, headless & SEO scrapers
  const botMatch = matchBlockedBotSignature(userAgent);
  if (botMatch) {
    const traceId = `RLX-AI-${Date.now().toString(36).toUpperCase()}`;
    if (isCodeAsset) {
      return {
        blocked: true,
        attackType: `AI_CLONE_ASSET:${botMatch.id}`,
        signature: botMatch.id,
        response: createAssetCloneBlockResponse({
          reason: `Automated code harvesting by ${botMatch.id} forbidden`,
          pathname,
          traceId,
        }),
      };
    }
    return {
      blocked: true,
      attackType: `AI_SCRAPER:${botMatch.id}`,
      signature: botMatch.id,
      response: createAiBlockResponse({
        status: botMatch.status,
        code:
          botMatch.status === 451
            ? 'ERR_RLX_AI_SCRAPER_BLOCKED'
            : 'ERR_RLX_AUTOMATED_CLONER_BLOCKED',
        category: botMatch.category,
        signature: botMatch.id,
        reason: `Automated ${botMatch.category.replace(/_/g, ' ')} (${botMatch.id}) is prohibited on relaxax.com.`,
        traceId,
      }),
    };
  }

  // 2. Suspicious scraper proxy headers & production header anomalies
  const headerAnomaly = detectSuspiciousHeaders(request, url, isLocal);
  if (headerAnomaly.blocked) {
    const traceId = `RLX-AI-${Date.now().toString(36).toUpperCase()}`;
    if (isCodeAsset) {
      return {
        blocked: true,
        attackType: `HEADER_CLONE:${headerAnomaly.id}`,
        signature: headerAnomaly.id,
        response: createAssetCloneBlockResponse({
          reason: headerAnomaly.reason,
          pathname,
          traceId,
        }),
      };
    }
    return {
      blocked: true,
      attackType: `HEADER_ANOMALY:${headerAnomaly.id}`,
      signature: headerAnomaly.id,
      response: createAiBlockResponse({
        status: headerAnomaly.status,
        code: 'ERR_RLX_HEADER_ANOMALY_BLOCKED',
        category: headerAnomaly.category,
        signature: headerAnomaly.id,
        reason: headerAnomaly.reason,
        traceId,
      }),
    };
  }

  // 3. Scope legitimate search indexers (Googlebot, Bingbot, etc.) & social preview bots:
  //    Allow HTML /, /sitemap.xml, /robots.txt, /favicon.*, /images/* ONLY — block /api/* & /assets/*.js!
  if (isLegitimateSearchIndexer(userAgent) || isSocialPreviewBot(userAgent)) {
    const isBlockedForIndexer =
      pathname.startsWith('/api/') ||
      pathname.startsWith('/assets/') ||
      isCodeAsset;

    if (isBlockedForIndexer) {
      const traceId = `RLX-BOT-${Date.now().toString(36).toUpperCase()}`;
      if (isCodeAsset || pathname.startsWith('/assets/')) {
        return {
          blocked: true,
          attackType: 'INDEXER_ASSET_SCOPE_BLOCK',
          signature: 'search-indexer-scope',
          response: createAssetCloneBlockResponse({
            reason: 'Search indexers are not permitted to harvest application scripts or asset bundles',
            pathname,
            traceId,
          }),
        };
      }
      return {
        blocked: true,
        attackType: 'INDEXER_API_SCOPE_BLOCK',
        signature: 'search-indexer-scope',
        response: createAiBlockResponse({
          status: 403,
          code: 'ERR_RLX_CRAWLER_SCOPE_FORBIDDEN',
          category: 'crawler_scope',
          signature: 'search-indexer',
          reason: 'Search indexers are restricted to public HTML and sitemap endpoints only.',
          traceId,
        }),
      };
    }
    return { blocked: false };
  }

  // 4. Fetch-Metadata & Referer Anti-Clone Shield on .js / .css / .map assets
  if (isCodeAsset) {
    return evaluateAssetCloneShield(request, url);
  }

  return { blocked: false };
}
