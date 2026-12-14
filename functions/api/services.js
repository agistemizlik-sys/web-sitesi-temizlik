import {
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  generateTraceId,
  getCorsHeaders,
  handleOptionsCors,
} from './_utils.js';
import { SERVICES, FREQUENCIES, EXTRAS } from '../../src/js/data/pricing.js';
import { CITIES, COMPANY } from '../../src/js/data/cities.js';

const CATALOG_VERSION = '4.0.0';
const SERVICES_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=1800, stale-while-revalidate=86400',
  ETag: `"rlx-services-${CATALOG_VERSION}"`,
};

function buildServicesCatalog() {
  return {
    version: CATALOG_VERSION,
    company: {
      brand: COMPANY.brand,
      domain: COMPANY.domain,
      phone: COMPANY.phoneDisplay,
      email: COMPANY.email,
      workingHours: COMPANY.workingHours,
    },
    currencies: {
      TR: { code: 'TRY', symbol: '₺', name: 'Türk Lirası' },
      PL: { code: 'PLN', symbol: 'zł', name: 'Polski Złoty' },
    },
    discounts: {
      frequency: Object.fromEntries(
        Object.values(FREQUENCIES).map((f) => [f.id, { percent: Math.round(f.discountRate * 100) }]),
      ),
    },
    services: Object.values(SERVICES).map((s) => ({
      id: s.id,
      index: s.index,
      basePrice: s.base,
      perRoom: s.perRoom,
      perBath: s.perBath,
      extraSqmRate: s.extraSqmRate,
      baseDurationMin: s.baseDurationMin,
    })),
    extras: EXTRAS,
    cities: {
      TR: CITIES.filter((c) => c.country === 'TR').map((c) => ({
        key: c.id,
        name: c.name.tr,
        region: c.region.tr,
        districts: c.districts,
        status: 'active',
      })),
      PL: CITIES.filter((c) => c.country === 'PL').map((c) => ({
        key: c.id,
        name: c.name.pl,
        region: c.region.pl,
        districts: c.districts,
        status: 'active',
      })),
    },
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('svc');

  const rate = await checkEndpointRateLimit(env, request, {
    scope: 'services_get',
    maxRequests: 60,
    windowSecs: 60,
    origin,
    traceId,
  });
  if (!rate.allowed) return rate.response;

  return createApiResponse(buildServicesCatalog(), 200, origin, traceId, SERVICES_CACHE_HEADERS);
}

export async function onRequestHead(context) {
  const origin = context.request.headers.get('Origin') || '';
  return new Response(null, {
    status: 200,
    headers: {
      ...getCorsHeaders(origin, 'GET, HEAD, OPTIONS'),
      ...SERVICES_CACHE_HEADERS,
    },
  });
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, HEAD, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'GET') return onRequestGet(context);
  if (m === 'HEAD') return onRequestHead(context);
  if (m === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
