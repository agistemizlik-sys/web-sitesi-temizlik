import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  generateTraceId,
  handleOptionsCors,
  parseSafeJsonBody,
  sanitizeString,
  validateMutationSecurity,
  validateSafeNumber,
} from './_utils.js';
import { PROMO_CODES } from '../../src/js/data/pricing.js';

function normalizePromoCode(raw) {
  return sanitizeString(String(raw || ''), 40)
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ş/gi, 'S')
    .replace(/ğ/gi, 'G')
    .replace(/ü/gi, 'U')
    .replace(/ö/gi, 'O')
    .replace(/ç/gi, 'C')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .toUpperCase();
}

function evaluatePromo(rawCode, rawCurrency, rawSubtotal) {
  const code = normalizePromoCode(rawCode);
  const cur = sanitizeString(String(rawCurrency || 'TRY'), 10).toUpperCase() === 'PLN' ? 'PLN' : 'TRY';
  const subtotal = validateSafeNumber(rawSubtotal, 0, 500000, 0);

  if (!code || code.length < 3) {
    return { valid: false, reason: 'Kupon kodu bulunamadı.' };
  }

  const promo = Object.prototype.hasOwnProperty.call(PROMO_CODES, code) ? PROMO_CODES[code] : null;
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
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 4096 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'promo_check',
      maxRequests: 15,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const parsed = await parseSafeJsonBody(request, 4096);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, POST, OPTIONS');
    }

    const result = evaluatePromo(body.code || body.promoCode, body.currency, body.subtotal ?? body.amount ?? body.price);
    return createApiResponse({ success: true, ...result }, 200, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('prm');

  try {
    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'promo_check',
      maxRequests: 15,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const url = new URL(request.url);
    const params = {
      code: url.searchParams.get('code') || '',
      currency: url.searchParams.get('currency') || '',
      subtotal: url.searchParams.get('subtotal') || '',
    };

    const cyberCheck = await executeCyberLoopSentinel(env, request, params, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, POST, OPTIONS');
    }

    const result = evaluatePromo(params.code, params.currency, params.subtotal);
    return createApiResponse({ success: true, ...result }, 200, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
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
