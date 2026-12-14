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

function toPublicReview(r) {
  return {
    id: sanitizeString(String(r?.id || ''), 40),
    rating: validateSafeNumber(r?.rating, 1, 5, 5),
    author: sanitizeString(String(r?.author || 'Misafir'), 80),
    comment: sanitizeString(String(r?.comment || ''), 600, { multiline: true }),
    city: sanitizeString(String(r?.city || 'Istanbul'), 64),
    verified: Boolean(r?.verified),
    createdAt: typeof r?.createdAt === 'string' ? r.createdAt : null,
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('rev');

  try {
    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'reviews_get',
      maxRequests: 40,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const raw = env?.LEADS_KV ? await env.LEADS_KV.get('reviews:recent') : null;
    const parsedList = raw ? JSON.parse(raw) : [];
    const reviews = Array.isArray(parsedList) ? parsedList.slice(0, 50).map(toPublicReview) : [];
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
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 6144 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'reviews_post',
      maxRequests: 6,
      windowSecs: 300,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const parsed = await parseSafeJsonBody(request, 6144);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, POST, OPTIONS');
    }

    const rating = validateSafeNumber(body.rating, 1, 5, 5);
    const author = sanitizeString(body.author || body.name || 'Misafir', 80) || 'Misafir';
    const comment = sanitizeString(body.comment || body.text || '', 600, { multiline: true });
    const city = sanitizeString(body.city || 'Istanbul', 64) || 'Istanbul';

    if (author.length < 2) {
      return createApiError('Lütfen geçerli bir isim girin.', 400, traceId, null, origin);
    }
    if (comment.length < 3) {
      return createApiError('Lütfen kısa bir değerlendirme yazın.', 400, traceId, null, origin);
    }

    const review = {
      id: `REV-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
      rating,
      author,
      comment,
      city,
      verified: false,
      createdAt: new Date().toISOString(),
    };

    if (env?.LEADS_KV) {
      const existingRaw = await env.LEADS_KV.get('reviews:recent');
      const parsedList = existingRaw ? JSON.parse(existingRaw) : [];
      const list = Array.isArray(parsedList) ? parsedList : [];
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
