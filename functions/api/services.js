import { createApiResponse, handleOptionsCors } from './_utils.js';
import { SERVICES, FREQUENCIES, EXTRAS } from '../../src/js/data/pricing.js';
import { CITIES, COMPANY } from '../../src/js/data/cities.js';

const CATALOG_VERSION = '4.0.0';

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
  const origin = context.request.headers.get('Origin') || '';
  return createApiResponse(buildServicesCatalog(), 200, origin, null, {
    'Cache-Control': 'public, max-age=1800, stale-while-revalidate=86400',
    ETag: `"rlx-services-${CATALOG_VERSION}"`,
  });
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, HEAD, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'OPTIONS') return onRequestOptions(context);
  if (m === 'HEAD') return new Response(null, { status: 200, headers: { ETag: `"rlx-services-${CATALOG_VERSION}"` } });
  return onRequestGet(context);
}
