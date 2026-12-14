import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  generateTraceId,
  handleOptionsCors,
  isPolandLocation,
  parseSafeJsonBody,
  sanitizeString,
  validateMutationSecurity,
  validateSafeNumber,
} from './_utils.js';
import { calculateQuote } from '../../src/js/data/pricing.js';

function sanitizeExtrasInput(rawExtras) {
  if (Array.isArray(rawExtras)) {
    const out = [];
    for (const entry of rawExtras.slice(0, 40)) {
      if (typeof entry === 'string') {
        const cleanId = sanitizeString(entry, 40);
        if (cleanId) out.push(cleanId);
      } else if (entry && typeof entry === 'object' && typeof entry.id === 'string') {
        const cleanId = sanitizeString(entry.id, 40);
        if (cleanId) {
          out.push({ id: cleanId, qty: validateSafeNumber(entry.qty, 1, 12, 1) });
        }
      }
    }
    return out;
  }
  if (rawExtras && typeof rawExtras === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(rawExtras).slice(0, 40)) {
      const cleanId = sanitizeString(k, 40);
      if (cleanId) out[cleanId] = validateSafeNumber(v, 0, 12, 0);
    }
    return out;
  }
  return [];
}

function sanitizeExtraQuantities(rawMap) {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return null;
  const out = {};
  for (const [k, v] of Object.entries(rawMap).slice(0, 40)) {
    const cleanId = sanitizeString(k, 40);
    if (cleanId) out[cleanId] = validateSafeNumber(v, 1, 12, 1);
  }
  return out;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('qt');

  try {
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 8192 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'quote_post',
      maxRequests: 40,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const parsed = await parseSafeJsonBody(request, 8192);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'POST, OPTIONS');
    }

    if (body.villa !== undefined && typeof body.villa !== 'boolean') {
      return createApiError('villa must be a boolean.', 400, traceId, null, origin);
    }

    const city = sanitizeString(body.city || '', 64);
    const district = sanitizeString(body.district || '', 64);
    const currencyParam = sanitizeString(body.currency || '', 10).toUpperCase();
    const isPL = isPolandLocation(city) || isPolandLocation(district) || currencyParam === 'PLN';

    const quote = calculateQuote({
      service: sanitizeString(body.serviceType || body.service || 'standart', 40),
      rooms: validateSafeNumber(body.rooms, 1, 12, 2),
      baths: validateSafeNumber(body.baths, 1, 8, 1),
      sqm: validateSafeNumber(body.squareMeters ?? body.sqm, 35, 800, 105),
      villa: body.villa === true,
      frequency: sanitizeString(body.frequency || 'once', 20).toLowerCase(),
      extras: sanitizeExtrasInput(body.extras),
      extraQuantities: sanitizeExtraQuantities(body.extraQuantities),
      currency: isPL ? 'PLN' : 'TRY',
    });

    return createApiResponse({ success: true, quote }, 200, origin, traceId);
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
