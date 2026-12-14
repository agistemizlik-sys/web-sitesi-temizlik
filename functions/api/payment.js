import { executeCyberLoopSentinel, maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  generateHmacSignature,
  generateTraceId,
  handleOptionsCors,
  parseSafeJsonText,
  sanitizeString,
  validateMutationSecurity,
} from './_utils.js';

const ORDER_CODE_RE = /^RLX-[A-Z0-9-]{4,24}$/;
const HEX_SHA256_RE = /^[a-f0-9]{64}$/i;
const MAX_PAYMENT_BODY_BYTES = 16384;
const PAYMENT_STATUS_MAP = {
  paid: 'Ödendi',
  pending: 'Beklemede',
  failed: 'Başarısız',
  refunded: 'İade Edildi',
};

/**
 * RELAXAX operates post-service payment (cash or bank transfer upon completion).
 * If a payment gateway webhook is ever enabled, HMAC-SHA256 signature verification
 * via env.PAYMENT_WEBHOOK_SECRET is strictly enforced using constant-time comparison.
 */
export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('pay');

  try {
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: MAX_PAYMENT_BODY_BYTES });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'payment_webhook',
      maxRequests: 20,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const rawBody = await request.text();
    const byteLen = new TextEncoder().encode(rawBody).byteLength;
    if (byteLen > MAX_PAYMENT_BODY_BYTES) {
      return createApiError('Payload too large.', 413, traceId, null, origin);
    }

    const secret = typeof env?.PAYMENT_WEBHOOK_SECRET === 'string' ? env.PAYMENT_WEBHOOK_SECRET.trim() : '';
    const sig = (request.headers.get('X-RELAXAX-Signature') || '').trim().toLowerCase();

    if (!secret || !sig) {
      return createApiError('Online ödeme webhook imzası eksik veya devre dışı.', 403, traceId, null, origin);
    }

    // Optional replay-window check when timestamp header is supplied
    const tsHeader = request.headers.get('X-RELAXAX-Timestamp');
    if (tsHeader !== null) {
      const tsNum = Number(tsHeader);
      const tsMs = tsNum < 1e12 ? tsNum * 1000 : tsNum;
      if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
        return createApiError('Geçersiz veya süresi dolmuş webhook zaman damgası.', 401, traceId, null, origin);
      }
    }

    if (!HEX_SHA256_RE.test(sig)) {
      return createApiError('Geçersiz webhook imzası.', 401, traceId, null, origin);
    }

    const expected = await generateHmacSignature(secret, rawBody);
    if (!expected || !timingSafeEqual(expected, sig)) {
      return createApiError('Geçersiz webhook imzası.', 401, traceId, null, origin);
    }

    const parsed = parseSafeJsonText(rawBody, MAX_PAYMENT_BODY_BYTES);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'POST, OPTIONS');
    }

    const orderCode = sanitizeString(body.orderCode || '', 40).toUpperCase();
    const statusKey = sanitizeString(body.status || '', 20).toLowerCase();

    if (!ORDER_CODE_RE.test(orderCode) || !Object.prototype.hasOwnProperty.call(PAYMENT_STATUS_MAP, statusKey)) {
      return createApiError('Geçersiz sipariş veya ödeme durumu bilgisi.', 400, traceId, null, origin);
    }

    if (!env?.LEADS_KV) {
      return createApiError('Sipariş deposu kullanılamıyor.', 503, traceId, null, origin);
    }

    const existingRaw = await env.LEADS_KV.get(`order:${orderCode}`);
    if (!existingRaw) {
      return createApiError('Sipariş bulunamadı.', 404, traceId, null, origin);
    }

    const order = JSON.parse(existingRaw);
    order.paymentStatus = PAYMENT_STATUS_MAP[statusKey];
    order.updatedAt = new Date().toISOString();
    await env.LEADS_KV.put(`order:${orderCode}`, JSON.stringify(order), { expirationTtl: 60 * 60 * 24 * 120 });

    return createApiResponse({ success: true, orderCode, paymentStatus: order.paymentStatus }, 200, origin, traceId);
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
