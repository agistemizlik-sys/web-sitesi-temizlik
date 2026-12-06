import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  validateSafeNumber,
  isPolandLocation,
} from './_utils.js';

// Synced 1:1 with src/js/data/pricing.js
const SERVICES = {
  standart: { base: { TRY: 1850, PLN: 219 }, perRoom: { TRY: 350, PLN: 45 }, perBath: { TRY: 250, PLN: 35 }, extraSqm: { TRY: 14, PLN: 1.8 } },
  detayli: { base: { TRY: 2450, PLN: 289 }, perRoom: { TRY: 450, PLN: 60 }, perBath: { TRY: 350, PLN: 45 }, extraSqm: { TRY: 18, PLN: 2.3 } },
  tasinma: { base: { TRY: 2750, PLN: 319 }, perRoom: { TRY: 500, PLN: 65 }, perBath: { TRY: 400, PLN: 50 }, extraSqm: { TRY: 20, PLN: 2.5 } },
  insaat: { base: { TRY: 3350, PLN: 389 }, perRoom: { TRY: 600, PLN: 80 }, perBath: { TRY: 500, PLN: 65 }, extraSqm: { TRY: 26, PLN: 3.2 } },
  kurumsal: { base: { TRY: 2550, PLN: 299 }, perRoom: { TRY: 400, PLN: 55 }, perBath: { TRY: 300, PLN: 40 }, extraSqm: { TRY: 16, PLN: 2.0 } },
  dezenfeksiyon: { base: { TRY: 2200, PLN: 259 }, perRoom: { TRY: 300, PLN: 40 }, perBath: { TRY: 250, PLN: 35 }, extraSqm: { TRY: 15, PLN: 1.9 } },
};

const EXTRAS = {
  firin: { TRY: 450, PLN: 59 },
  buzdolabi: { TRY: 450, PLN: 59 },
  mutfak_dolabi: { TRY: 650, PLN: 75 },
  pencere: { TRY: 450, PLN: 59 },
  koltuk_yikama: { TRY: 850, PLN: 119 },
  yatak_mite: { TRY: 600, PLN: 89 },
  utu: { TRY: 450, PLN: 59 },
  balkon: { TRY: 350, PLN: 49 },
  ekip_2: { TRY: 550, PLN: 79 },
};

const FREQ_RATES = { once: 0, monthly: 0.10, biweekly: 0.15, weekly: 0.20 };

function normalizeService(raw) {
  const k = String(raw || '').toLowerCase();
  if (k === 'tasinma_sonrasi') return 'tasinma';
  if (k === 'insaat_sonrasi') return 'insaat';
  if (k === 'ilaclama') return 'dezenfeksiyon';
  return SERVICES[k] ? k : 'standart';
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('qt');

  try {
    const parsed = await parseAndValidateJson(request, 8000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const isPL = isPolandLocation(body.city) || isPolandLocation(body.district) || body.currency === 'PLN';
    const cur = isPL ? 'PLN' : 'TRY';
    const svcKey = normalizeService(body.serviceType || body.service);
    const svc = SERVICES[svcKey];

    const rooms = validateSafeNumber(body.rooms, 1, 12, 2);
    const baths = validateSafeNumber(body.baths, 1, 8, 1);
    const sqm = validateSafeNumber(body.squareMeters ?? body.sqm, 35, 800, 105);
    const villa = Boolean(body.villa);
    const freqKey = FREQ_RATES[body.frequency] !== undefined ? body.frequency : 'once';

    const basePrice = svc.base[cur];
    const roomsCost = Math.max(0, rooms - 1) * svc.perRoom[cur];
    const bathsCost = Math.max(0, baths - 1) * svc.perBath[cur];
    const baselineSqm = 60 + rooms * 25;
    const extraSqmCost = sqm > baselineSqm ? Math.round((sqm - baselineSqm) * svc.extraSqm[cur]) : 0;

    let spaceSubtotal = basePrice + roomsCost + bathsCost + extraSqmCost;
    const villaSurcharge = villa ? Math.round(spaceSubtotal * 0.25) : 0;
    spaceSubtotal += villaSurcharge;

    const extrasList = Array.isArray(body.extras) ? body.extras : [];
    let extrasTotal = 0;
    for (const id of extrasList) {
      if (EXTRAS[id]) extrasTotal += EXTRAS[id][cur];
    }

    const grossTotal = spaceSubtotal + extrasTotal;
    const frequencyDiscount = Math.round(grossTotal * FREQ_RATES[freqKey]);
    const total = Math.max(0, grossTotal - frequencyDiscount);

    return createApiResponse(
      {
        success: true,
        quote: {
          service: svcKey,
          currency: cur,
          basePrice,
          roomsCost,
          bathsCost,
          extraSqmCost,
          villaSurcharge,
          extrasTotal,
          grossTotal,
          frequencyDiscount,
          total,
        },
      },
      200,
      origin,
      traceId,
    );
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'POST, OPTIONS');
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  if (context.request.method === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
