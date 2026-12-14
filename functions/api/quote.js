import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  isPolandLocation,
} from './_utils.js';
import { calculateQuote } from '../../src/js/data/pricing.js';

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
    const quote = calculateQuote({
      service: body.serviceType || body.service,
      rooms: body.rooms,
      baths: body.baths,
      sqm: body.squareMeters ?? body.sqm,
      villa: Boolean(body.villa),
      frequency: body.frequency,
      extras: Array.isArray(body.extras) || (body.extras && typeof body.extras === 'object') ? body.extras : [],
      extraQuantities: body.extraQuantities && typeof body.extraQuantities === 'object' ? body.extraQuantities : null,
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
