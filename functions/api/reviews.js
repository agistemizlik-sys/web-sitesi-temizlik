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

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('rev');

  try {
    const raw = env?.LEADS_KV ? await env.LEADS_KV.get('reviews:recent') : null;
    const reviews = raw ? JSON.parse(raw) : [];
    return createApiResponse({ success: true, reviews }, 200, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('rev');

  try {
    const parsed = await parseAndValidateJson(request, 6000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const rating = validateSafeNumber(body.rating, 1, 5, 5);
    const author = sanitizeString(body.author || body.name || 'Misafir', 80);
    const comment = sanitizeString(body.comment || body.text || '', 600);
    const city = sanitizeString(body.city || 'Istanbul', 64);

    if (comment.length < 3) {
      return createApiError('Lütfen kısa bir değerlendirme yazın.', 400, traceId, null, origin);
    }

    const review = {
      id: `REV-${Date.now().toString(36).toUpperCase()}`,
      rating,
      author,
      comment,
      city,
      verified: false,
      createdAt: new Date().toISOString(),
    };

    if (env?.LEADS_KV) {
      const existingRaw = await env.LEADS_KV.get('reviews:recent');
      const list = existingRaw ? JSON.parse(existingRaw) : [];
      list.unshift(review);
      await env.LEADS_KV.put('reviews:recent', JSON.stringify(list.slice(0, 50)));
    }

    return createApiResponse({ success: true, review }, 201, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, POST, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'GET') return onRequestGet(context);
  if (m === 'POST') return onRequestPost(context);
  if (m === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
