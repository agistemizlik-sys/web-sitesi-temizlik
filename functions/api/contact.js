import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  fetchWithTimeout,
  generateTraceId,
  handleOptionsCors,
  parseSafeJsonBody,
  sanitizeEmail,
  sanitizePhone,
  sanitizeString,
  validateMutationSecurity,
} from './_utils.js';

const ALLOWED_CONTACT_TYPES = new Set([
  'contact',
  'vip_concierge',
  'corporate',
  'support',
  'complaint',
  'partnership',
]);

function isSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    return new URL(rawUrl).protocol === 'https:';
  } catch {
    return false;
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('cnt');

  try {
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 12288 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'contact_post',
      maxRequests: 10,
      windowSecs: 300,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const parsed = await parseSafeJsonBody(request, 12288);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'POST, OPTIONS');
    }

    const name = sanitizeString(body.name || body.fullName || '', 120);
    const city = sanitizeString(body.city || 'Istanbul', 64) || 'Istanbul';
    const rawPhone = typeof body.phone === 'string' || typeof body.phone === 'number' ? String(body.phone).trim() : '';
    const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = rawPhone ? sanitizePhone(rawPhone, city) : '';
    const email = rawEmail ? sanitizeEmail(rawEmail) : '';
    const subject = sanitizeString(body.subject || 'İletişim Talebi', 120) || 'İletişim Talebi';
    const message = sanitizeString(body.message || body.notes || subject, 1500, { multiline: true });
    const rawType = sanitizeString(body.type || 'contact', 40).toLowerCase();
    const type = ALLOWED_CONTACT_TYPES.has(rawType) ? rawType : 'contact';

    if (rawPhone && !phone) {
      return createApiError('Geçerli bir telefon numarası girin.', 400, traceId, null, origin);
    }
    if (rawEmail && !email) {
      return createApiError('Geçerli bir e-posta adresi girin.', 400, traceId, null, origin);
    }
    if (name.length < 2 || (!phone && !email)) {
      return createApiError(
        'Ad soyad ve en az bir iletişim bilgisi (telefon veya e-posta) gereklidir.',
        400,
        traceId,
        null,
        origin,
      );
    }
    if (message.length < 2) {
      return createApiError('Lütfen mesajınızı girin.', 400, traceId, null, origin);
    }

    const randSuffix = crypto.randomUUID().slice(0, 6).toUpperCase();
    const ticketId = `TKT-${Date.now().toString(36).toUpperCase()}-${randSuffix}`;
    const ticket = {
      ticketId,
      name,
      phone,
      email,
      city,
      subject,
      message,
      type,
      createdAt: new Date().toISOString(),
    };

    if (env?.LEADS_KV) {
      const p = env.LEADS_KV.put(`ticket:${ticketId}`, JSON.stringify(ticket), {
        expirationTtl: 60 * 60 * 24 * 90,
      }).catch(() => {});
      if (waitUntil) waitUntil(p);
      else await p;
    }

    // Relay server-side only to explicitly configured HTTPS panel webhook (never hardcoded raw IP)
    const panelWebhookUrl = env?.PANEL_WEBHOOK_URL || '';
    if (isSafeHttpsUrl(panelWebhookUrl)) {
      const panelKey = env?.PANEL_API_KEY || '';
      const relayPromise = fetchWithTimeout(
        panelWebhookUrl,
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
    }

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
