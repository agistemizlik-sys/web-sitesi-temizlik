import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  sanitizeString,
  sanitizeEmail,
  sanitizePhone,
  fetchWithTimeout,
} from './_utils.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('cnt');

  try {
    const parsed = await parseAndValidateJson(request, 12000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const name = sanitizeString(body.name || body.fullName || '', 120);
    const city = sanitizeString(body.city || 'Istanbul', 64);
    const phone = sanitizePhone(body.phone || '', city);
    const email = sanitizeEmail(body.email || '');
    const subject = sanitizeString(body.subject || 'İletişim Talebi', 120);
    const message = sanitizeString(body.message || body.notes || subject, 1500);

    if (name.length < 2 || (!phone && !email)) {
      return createApiError('Ad soyad ve en az bir iletişim bilgisi (telefon veya e-posta) gereklidir.', 400, traceId, null, origin);
    }

    const ticketId = `TKT-${Date.now().toString(36).toUpperCase()}`;
    const ticket = {
      ticketId,
      name,
      phone,
      email,
      city,
      subject,
      message,
      type: sanitizeString(body.type || 'contact', 40),
      createdAt: new Date().toISOString(),
    };

    if (env?.LEADS_KV) {
      const p = env.LEADS_KV.put(`ticket:${ticketId}`, JSON.stringify(ticket), {
        expirationTtl: 60 * 60 * 24 * 90,
      }).catch(() => {});
      if (waitUntil) waitUntil(p);
      else await p;
    }

    const panelKey = env?.PANEL_API_KEY || '';
    const relayPromise = fetchWithTimeout(
      'http://64.177.116.243/api/webhook/lead',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(panelKey ? { 'x-api-key': panelKey } : {}),
          'X-RELAXAX-Trace-ID': traceId,
        },
        body: JSON.stringify({
          orderCode: ticketId,
          fullName: name,
          phone,
          email,
          city,
          serviceType: ticket.type,
          notes: `[${subject}] ${message}`,
          source: 'relaxax.com / VIP & İletişim',
          createdAt: ticket.createdAt,
        }),
      },
      3000,
    ).catch(() => {});

    if (waitUntil) waitUntil(relayPromise);

    return createApiResponse({ success: true, ticketId }, 201, origin, traceId);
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
