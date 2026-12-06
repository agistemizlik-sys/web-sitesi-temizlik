import { maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  generateTraceId,
  sanitizeString,
  generateHmacSignature,
} from './_utils.js';

/**
 * RELAXAX operates post-service payment (cash or bank transfer upon completion).
 * If a payment gateway webhook is ever enabled, HMAC-SHA256 signature verification
 * via env.PAYMENT_WEBHOOK_SECRET is strictly enforced.
 */
export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('pay');

  try {
    const secret = env?.PAYMENT_WEBHOOK_SECRET || '';
    const sig = request.headers.get('X-RELAXAX-Signature') || '';
    const rawBody = await request.text();

    if (!secret || !sig) {
      return createApiError('Online ödeme webhook imzası eksik veya devre dışı.', 403, traceId, null, origin);
    }

    const expected = await generateHmacSignature(secret, rawBody);
    if (!timingSafeEqual(expected, sig)) {
      return createApiError('Geçersiz webhook imzası.', 401, traceId, null, origin);
    }

    const body = JSON.parse(rawBody);
    const orderCode = sanitizeString(body.orderCode || '', 40).toUpperCase();
    if (!orderCode || !env?.LEADS_KV) {
      return createApiError('Geçersiz sipariş bilgisi.', 400, traceId, null, origin);
    }

    const existingRaw = await env.LEADS_KV.get(`order:${orderCode}`);
    if (!existingRaw) {
      return createApiError('Sipariş bulunamadı.', 404, traceId, null, origin);
    }

    const order = JSON.parse(existingRaw);
    order.paymentStatus = body.status === 'paid' ? 'Ödendi' : 'Beklemede';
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
