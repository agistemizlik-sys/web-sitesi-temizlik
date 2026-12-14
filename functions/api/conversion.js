/**
 * RELAXAX — Server-Side Conversion Relay (Cloudflare Pages Function)
 * POST /api/conversion
 */

import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  fetchWithTimeout,
  generateTraceId,
  getCorsHeaders,
  handleOptionsCors,
  isAllowedOrigin,
  parseSafeJsonBody,
  sanitizeString,
  sha256Hex,
  validateMutationSecurity,
} from './_utils.js';

const ALLOWED_EVENTS = new Set([
  'generate_lead',
  'contact_whatsapp',
  'contact_phone',
  'contact_email',
  'view_catalog',
  'start_checkout',
  'apply_promo',
  'select_city',
]);

const ALLOWED_LANGS = new Set(['tr', 'en', 'pl', 'de']);
const ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'fbp', 'fbc'];

const META_EVENT_MAP = {
  generate_lead: 'Lead',
  contact_whatsapp: 'Contact',
  contact_phone: 'Contact',
  contact_email: 'Contact',
  view_catalog: 'ViewContent',
  start_checkout: 'InitiateCheckout',
  apply_promo: 'CustomizeProduct',
  select_city: 'FindLocation',
};

function sanitizeSourceUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl.trim().slice(0, 500));
    if (!isAllowedOrigin(parsed.origin)) return '';
    return `${parsed.origin}${parsed.pathname}${parsed.search}`.slice(0, 500);
  } catch {
    return '';
  }
}

function sanitizeAttribution(rawAttr) {
  const clean = {};
  if (!rawAttr || typeof rawAttr !== 'object' || Array.isArray(rawAttr)) return clean;
  for (const key of ATTR_KEYS) {
    if (typeof rawAttr[key] === 'string' && rawAttr[key].trim()) {
      clean[key] = sanitizeString(rawAttr[key], 120);
    }
  }
  return clean;
}

function normalizePhone(rawPhone, lang) {
  let digits = String(rawPhone || '').replace(/\D/g, '').slice(0, 15);
  if (digits.length < 9) return null;
  digits = digits.replace(/^0+/, '');
  const cc = lang === 'pl' ? '48' : '90';
  if (!digits.startsWith(cc)) digits = cc + digits;
  return digits;
}

async function sendToMeta(env, payload, request, waitUntil) {
  if (!env?.META_PIXEL_ID || !env?.META_CAPI_ACCESS_TOKEN) return;

  const ip = request.headers.get('CF-Connecting-IP') || '';
  const ua = sanitizeString(request.headers.get('User-Agent') || '', 300);
  const attr = payload.attribution;
  const now = Math.floor(Date.now() / 1000);

  const userData = {
    client_ip_address: ip,
    client_user_agent: ua,
  };
  if (attr.fbp) userData.fbp = attr.fbp;
  if (attr.fbc) userData.fbc = attr.fbc;
  else if (attr.fbclid) userData.fbc = `fb.1.${Date.now()}.${attr.fbclid}`;

  const phone = normalizePhone(payload.user?.phone, payload.lang);
  if (phone) userData.ph = [await sha256Hex(phone)];
  const fullName = (payload.user?.name || '').trim().toLowerCase();
  if (fullName) {
    const parts = fullName.split(/\s+/);
    userData.fn = [await sha256Hex(parts[0])];
    if (parts.length > 1) userData.ln = [await sha256Hex(parts[parts.length - 1])];
  }
  if (payload.client_id) userData.external_id = [await sha256Hex(payload.client_id)];

  const body = {
    data: [
      {
        event_name: META_EVENT_MAP[payload.event_name] || 'Lead',
        event_time: now,
        event_id: payload.event_id,
        event_source_url: payload.event_source_url,
        action_source: 'website',
        user_data: userData,
        custom_data: {
          city: payload.city,
          service: payload.service,
          language: payload.lang,
          utm_source: attr.utm_source || '',
          utm_medium: attr.utm_medium || '',
          utm_campaign: attr.utm_campaign || '',
        },
      },
    ],
  };
  if (env.META_TEST_EVENT_CODE) body.test_event_code = env.META_TEST_EVENT_CODE;

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(env.META_PIXEL_ID)}/events?access_token=${encodeURIComponent(env.META_CAPI_ACCESS_TOKEN)}`;
  waitUntil(
    fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      4000,
    ).catch(() => {}),
  );
}

function sendToGa4(env, payload, waitUntil) {
  if (!env?.GA4_MEASUREMENT_ID || !env?.GA4_API_SECRET) return;

  const attr = payload.attribution;
  const clientId = payload.client_id || `${Date.now()}.${crypto.randomUUID().slice(0, 8)}`;

  const params = {
    engagement_time_msec: 100,
    city: payload.city,
    service: payload.service,
    language: payload.lang,
  };
  if (attr.utm_source) params.source = attr.utm_source;
  if (attr.utm_medium) params.medium = attr.utm_medium;
  if (attr.utm_campaign) params.campaign = attr.utm_campaign;
  if (attr.utm_term) params.term = attr.utm_term;
  if (attr.utm_content) params.content = attr.utm_content;
  if (attr.gclid) params.gclid = attr.gclid;

  const endpoint = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(env.GA4_MEASUREMENT_ID)}&api_secret=${encodeURIComponent(env.GA4_API_SECRET)}`;
  waitUntil(
    fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          events: [{ name: payload.event_name, params }],
        }),
      },
      4000,
    ).catch(() => {}),
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : (p) => p;
  const traceId = generateTraceId('cnv');

  try {
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 10240 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'conversion_post',
      maxRequests: 60,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const parsed = await parseSafeJsonBody(request, 10240);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const rawPayload = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, rawPayload, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'POST, OPTIONS');
    }

    const eventName = sanitizeString(rawPayload.event_name || '', 40);
    if (!ALLOWED_EVENTS.has(eventName)) {
      return createApiError('Unsupported conversion event.', 400, traceId, null, origin);
    }

    const rawLang = sanitizeString(rawPayload.lang || 'tr', 10).toLowerCase();
    const cleanPayload = {
      event_name: eventName,
      event_id: sanitizeString(rawPayload.event_id || '', 64).replace(/[^a-zA-Z0-9_-]/g, '') || crypto.randomUUID(),
      event_source_url: sanitizeSourceUrl(rawPayload.event_source_url || ''),
      client_id: sanitizeString(String(rawPayload.client_id || ''), 80).replace(/[^a-zA-Z0-9_.-]/g, ''),
      city: sanitizeString(rawPayload.city || '', 64),
      service: sanitizeString(rawPayload.service || '', 64),
      lang: ALLOWED_LANGS.has(rawLang) ? rawLang : 'tr',
      attribution: sanitizeAttribution(rawPayload.attribution),
      user:
        rawPayload.user && typeof rawPayload.user === 'object'
          ? {
              name: sanitizeString(rawPayload.user.name || '', 100),
              phone: sanitizeString(String(rawPayload.user.phone || ''), 32),
            }
          : null,
    };

    try {
      await sendToMeta(env, cleanPayload, request, waitUntil);
      sendToGa4(env, cleanPayload, waitUntil);
    } catch {
      // Non-fatal analytics relay error
    }

    const cors = getCorsHeaders(origin, 'POST, OPTIONS');
    return new Response(JSON.stringify({ ok: true, success: true, traceId }), {
      status: 202,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-RELAXAX-Trace-ID': traceId,
        ...cors,
      },
    });
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'POST, OPTIONS');
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  if (context.request.method === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
