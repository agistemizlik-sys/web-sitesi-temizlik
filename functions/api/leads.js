import {
  executeCyberLoopSentinel,
  getTrustedClientIp,
  maskErrorMessage,
} from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  sanitizeString,
  sanitizeEmail,
  sanitizePhone,
  generateHmacSignature,
  validateSafeNumber,
  isPolandLocation,
} from './_utils.js';

const PANEL_ENDPOINTS = [
  'http://64.177.116.243/api/webhook/lead',
  'https://panel.relaxax.com/api/leads',
];

const RATE_LIMIT_MAP = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_LEADS_PER_MIN = 12;

function isRateLimited(ip) {
  if (!ip) return false;
  const now = Date.now();
  const entry = RATE_LIMIT_MAP.get(ip) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 1;
    entry.resetAt = now + RATE_LIMIT_WINDOW_MS;
    RATE_LIMIT_MAP.set(ip, entry);
    return false;
  }
  entry.count += 1;
  RATE_LIMIT_MAP.set(ip, entry);
  if (RATE_LIMIT_MAP.size > 2000) {
    for (const [k, v] of RATE_LIMIT_MAP.entries()) {
      if (now > v.resetAt) RATE_LIMIT_MAP.delete(k);
    }
  }
  return entry.count > MAX_LEADS_PER_MIN;
}

async function sendWebhookAlert(env, payload, waitUntil) {
  const webhookUrl = env?.CRM_WEBHOOK_URL || env?.WHATSAPP_WEBHOOK_URL;
  if (!webhookUrl) return;

  const timestamp = Date.now().toString();
  const rawBody = JSON.stringify(payload);
  const secret = env?.WEBHOOK_SECRET || '';
  const signature = secret ? await generateHmacSignature(secret, `${timestamp}.${rawBody}`) : '';

  const p = fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-RELAXAX-Timestamp': timestamp,
      ...(signature ? { 'X-RELAXAX-Signature': signature } : {}),
    },
    body: rawBody,
  }).catch(() => {});

  if (waitUntil) waitUntil(p);
  else await p;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('lead');

  try {
    const clientIp = getTrustedClientIp(request);
    if (isRateLimited(clientIp)) {
      return createApiError('Too many requests. Please wait a minute.', 429, traceId, null, origin);
    }

    const parsed = await parseAndValidateJson(request, 25000);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const leadData = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, leadData, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const customerName = sanitizeString(leadData.name || leadData.customerName || '', 120);
    const rawPhone = leadData.phone || leadData.customerPhone || '';
    const city = sanitizeString(leadData.city || 'Istanbul', 64);
    const district = sanitizeString(leadData.district || '', 64);
    const normPhone = sanitizePhone(rawPhone, city || district);

    // Reject empty / invalid leads cleanly
    if (customerName.length < 2 || normPhone.replace(/\D/g, '').length < 9) {
      return createApiError('Geçerli ad soyad ve telefon numarası zorunludur.', 400, traceId, null, origin);
    }

    const resCode = sanitizeString(
      leadData.orderCode || leadData.resCode || leadData.id || `RLX-${Date.now().toString(36).toUpperCase()}`,
      64,
    );
    const isPL = isPolandLocation(city) || isPolandLocation(district) || leadData.currency === 'PLN';
    const currency = isPL ? 'PLN' : 'TRY';
    const numericPrice = validateSafeNumber(
      leadData.totalPrice ?? leadData.price ?? leadData.amount ?? leadData.finalPrice,
      0,
      500000,
      0,
    );

    const normalizedPayload = {
      id: resCode,
      orderCode: resCode,
      resCode,
      traceId,
      customerName,
      name: customerName,
      customerPhone: normPhone,
      phone: normPhone,
      customerEmail: sanitizeEmail(leadData.email || leadData.customerEmail || ''),
      email: sanitizeEmail(leadData.email || leadData.customerEmail || ''),
      city,
      district,
      customerAddress: sanitizeString(leadData.address || leadData.customerAddress || '', 300),
      address: sanitizeString(leadData.address || leadData.customerAddress || '', 300),
      serviceType: sanitizeString(leadData.serviceType || leadData.service || 'standart', 80),
      service: sanitizeString(leadData.service || leadData.serviceType || 'Standart Ev Temizliği', 120),
      rooms: validateSafeNumber(leadData.rooms, 1, 20, 2),
      baths: validateSafeNumber(leadData.baths, 1, 10, 1),
      squareMeters: validateSafeNumber(leadData.squareMeters || leadData.area, 20, 2000, 90),
      villa: Boolean(leadData.villa),
      price: numericPrice,
      totalPrice: numericPrice,
      currency,
      finalPrice: sanitizeString(leadData.priceFormatted || leadData.finalPrice || `${numericPrice} ${currency}`, 60),
      date: sanitizeString(leadData.date || leadData.preferredDate || new Date().toISOString().split('T')[0], 30),
      time: sanitizeString(leadData.time || leadData.preferredTime || '10:30', 30),
      preferredDate: sanitizeString(leadData.date || leadData.preferredDate || new Date().toISOString().split('T')[0], 30),
      preferredTime: sanitizeString(leadData.time || leadData.preferredTime || '10:30', 30),
      extras: Array.isArray(leadData.extras) ? leadData.extras.map((e) => sanitizeString(String(e), 60)) : [],
      scent: sanitizeString(leadData.scent || 'white_tea', 50),
      petCare: Boolean(leadData.petCare),
      babyCare: Boolean(leadData.babyCare),
      frequency: sanitizeString(leadData.frequency || 'once', 40),
      notes: sanitizeString(leadData.notes || '', 1000),
      promoCode: sanitizeString(leadData.promoCode || '', 50) || null,
      customerType: sanitizeString(leadData.customerType || 'personal', 30),
      company: leadData.companyName
        ? {
            companyName: sanitizeString(leadData.companyName, 150),
            taxOffice: sanitizeString(leadData.taxOffice || '', 100),
            taxNumber: sanitizeString(leadData.taxNumber || '', 50),
          }
        : null,
      paymentMethod: 'post_service',
      status: 'pending_approval',
      source: 'relaxax.com',
      createdAt: new Date().toISOString(),
    };

    if (env?.LEADS_KV) {
      const kvWrite = env.LEADS_KV.put(`lead:${resCode}`, JSON.stringify(normalizedPayload), {
        expirationTtl: 60 * 60 * 24 * 90,
      }).catch(() => {});
      if (waitUntil) waitUntil(kvWrite);
      else await kvWrite;
    }

    await sendWebhookAlert(env, normalizedPayload, waitUntil);

    // Server-side relay to VDS panel (credentials stay strictly server-side, never exposed to client!)
    const panelKey = env?.PANEL_API_KEY || '';
    const panelBody = JSON.stringify({
      ...normalizedPayload,
      fullName: normalizedPayload.customerName,
      estimatedPrice: normalizedPayload.price,
      propertyDetails: `${normalizedPayload.rooms}+1 (${normalizedPayload.squareMeters} m²)`,
    });

    let synced = false;
    for (const endpoint of PANEL_ENDPOINTS) {
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 3500);
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(panelKey ? { 'x-api-key': panelKey } : {}),
            'X-RELAXAX-Trace-ID': traceId,
          },
          body: panelBody,
          signal: ctrl.signal,
        });
        clearTimeout(tid);
        if (resp && resp.ok) {
          synced = true;
          break;
        }
      } catch {
        // Try next failover endpoint
      }
    }

    return createApiResponse(
      {
        success: true,
        orderCode: resCode,
        status: synced ? 'synced' : 'queued',
        timestamp: normalizedPayload.createdAt,
      },
      201,
      origin,
      traceId,
    );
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
  return createApiError('Method not allowed. Use POST.', 405, null, null, context.request.headers.get('Origin') || '');
}
