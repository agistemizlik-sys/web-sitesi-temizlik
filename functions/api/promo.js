import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  sanitizeString,
  validateSafeNumber,
} from './_utils.js';

// Synced 1:1 with src/js/data/pricing.js
const PROMO_DB = {
  RELAX10: { type: 'percent', value: 10, minAmount: { TRY: 0, PLN: 0 }, maxDiscount: { TRY: 750, PLN: 120 } },
  RELAX20: { type: 'percent', value: 20, minAmount: { TRY: 2000, PLN: 250 }, maxDiscount: { TRY: 1200, PLN: 180 } },
  BAHAR15: { type: 'percent', value: 15, minAmount: { TRY: 0, PLN: 0 }, maxDiscount: { TRY: 900, PLN: 140 } },
  HOSGELDIN: { type: 'fixed', value: { TRY: 250, PLN: 35 }, minAmount: { TRY: 1500, PLN: 180 } },
  WARSZAWA15: { type: 'percent', value: 15, minAmount: { TRY: 0, PLN: 0 }, maxDiscount: { TRY: 900, PLN: 140 } },
  VIP50: { type: 'fixed', value: { TRY: 350, PLN: 50 }, minAmount: { TRY: 2200, PLN: 260 } },
};

function evaluatePromo(rawCode, rawCurrency, rawSubtotal) {
  const code = sanitizeString(rawCode || '', 40).toUpperCase();
  const cur = String(rawCurrency || 'TRY').toUpperCase() === 'PLN' ? 'PLN' : 'TRY';
  const subtotal = validateSafeNumber(rawSubtotal, 0, 500000, 0);

  const promo = PROMO_DB[code];
  if (!promo) {
    return { valid: false, reason: 'Kupon kodu bulunamadı.' };
  }

  const minReq = promo.minAmount?.[cur] || 0;
  if (subtotal > 0 && subtotal < minReq) {
    return { valid: false, reason: `Bu kupon en az ${minReq} ${cur} tutarındaki siparişlerde geçerlidir.` };
  }

  const discountValue = promo.type === 'fixed' ? promo.value[cur] : promo.value;
  const maxDiscount = promo.maxDiscount?.[cur];

  let discountAmount = 0;
  if (subtotal > 0) {
    if (promo.type === 'percent') {
      discountAmount = Math.round((subtotal * discountValue) / 100);
      if (maxDiscount) discountAmount = Math.min(discountAmount, maxDiscount);
    } else {
      discountAmount = Math.min(subtotal, discountValue);
    }
  }

  return {
    valid: true,
    code,
    currency: cur,
    type: promo.type,
    discountValue,
    maxDiscount: maxDiscount || null,
    discountAmount,
    finalTotal: Math.max(0, subtotal - discountAmount),
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('prm');

  try {
    const parsed = await parseAndValidateJson(request, 4000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const result = evaluatePromo(body.code || body.promoCode, body.currency, body.subtotal ?? body.amount ?? body.price);
    return createApiResponse({ success: true, ...result }, 200, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestGet(context) {
  const origin = context.request.headers.get('Origin') || '';
  const url = new URL(context.request.url);
  const result = evaluatePromo(url.searchParams.get('code'), url.searchParams.get('currency'), url.searchParams.get('subtotal'));
  return createApiResponse({ success: true, ...result }, 200, origin, generateTraceId('prm'));
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, POST, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'POST') return onRequestPost(context);
  if (m === 'GET') return onRequestGet(context);
  if (m === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
