import { executeCyberLoopSentinel, maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  sanitizeString,
  sanitizePhone,
  sanitizeEmail,
  validateSafeNumber,
  fetchWithTimeout,
} from './_utils.js';

function normalizeStatus(raw) {
  const s = String(raw || '').trim();
  const low = s.toLowerCase();
  if (low === 'onaylandi' || low === 'approved' || low === 'confirmed') return 'Onaylandı';
  if (low === 'enroute' || low === 'yolda') return 'Ekip Yolda';
  if (low === 'in_progress' || low === 'temizlikte') return 'Temizlik Devam Ediyor';
  if (low === 'completed' || low === 'tamamlandi' || low === 'tamamlandı') return 'Tamamlandı';
  if (low === 'cancelled' || low === 'iptal') return 'İptal Edildi';
  return s || 'Planlandı';
}

function toPublicTrackingProjection(order) {
  return {
    orderCode: order.orderCode,
    service: order.service || order.serviceType || 'Standart Ev Temizliği',
    city: order.city || 'Istanbul',
    district: order.district || '',
    date: order.date || '',
    time: order.time || '',
    status: normalizeStatus(order.status),
    assignedStaff: order.assignedStaff || null,
    updatedAt: order.updatedAt || order.createdAt || null,
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('ord');

  try {
    const url = new URL(request.url);
    const code = sanitizeString(url.searchParams.get('code') || '', 64).toUpperCase();

    // Never allow unauthenticated mass dumps of all orders or email-based PII enumeration
    if (!code || code.length < 5) {
      return createApiError('Lütfen geçerli bir sipariş kodu (code) belirtin.', 400, traceId, null, origin);
    }

    // 1. Check KV storage
    if (env?.LEADS_KV) {
      const raw = (await env.LEADS_KV.get(`order:${code}`)) || (await env.LEADS_KV.get(`lead:${code}`));
      if (raw) {
        const order = JSON.parse(raw);
        return createApiResponse({ success: true, order: toPublicTrackingProjection(order) }, 200, origin, traceId);
      }
    }

    // 2. Fallback check against VDS panel status endpoint (server-side only)
    try {
      const panelKey = env?.PANEL_API_KEY || '';
      const resp = await fetchWithTimeout(
        `http://64.177.116.243/api/order/status?code=${encodeURIComponent(code)}`,
        {
          headers: {
            Accept: 'application/json',
            ...(panelKey ? { 'x-api-key': panelKey } : {}),
          },
        },
        2500,
      );
      if (resp.ok) {
        const data = await resp.json();
        const found = data?.order || (data?.found ? data : null);
        if (found) {
          return createApiResponse(
            {
              success: true,
              order: toPublicTrackingProjection({
                orderCode: found.orderCode || found.code || code,
                service: found.service || found.serviceType,
                city: found.city,
                district: found.district,
                date: found.date,
                time: found.time,
                status: found.status,
                assignedStaff: found.assignedStaff || found.staff,
              }),
            },
            200,
            origin,
            traceId,
          );
        }
      }
    } catch {
      // Non-fatal fallback
    }

    return createApiError('Sipariş bulunamadı.', 404, traceId, null, origin);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('ord');

  try {
    const parsed = await parseAndValidateJson(request, 20000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const name = sanitizeString(body.name || body.customerName || '', 120);
    const city = sanitizeString(body.city || 'Istanbul', 64);
    const phone = sanitizePhone(body.phone || body.customerPhone || '', city);

    if (name.length < 2 || phone.replace(/\D/g, '').length < 9) {
      return createApiError('Geçerli ad soyad ve telefon gereklidir.', 400, traceId, null, origin);
    }

    let orderCode = sanitizeString(body.orderCode || '', 40).toUpperCase();
    if (!orderCode || !/^RLX-[A-Z0-9-]{4,24}$/.test(orderCode)) {
      orderCode = `RLX-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    // Prevent overwriting an existing order code
    if (env?.LEADS_KV) {
      const exists = await env.LEADS_KV.get(`order:${orderCode}`);
      if (exists) {
        orderCode = `RLX-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 89999)}`;
      }
    }

    const record = {
      orderCode,
      name,
      phone,
      email: sanitizeEmail(body.email || ''),
      city,
      district: sanitizeString(body.district || '', 64),
      address: sanitizeString(body.address || '', 300),
      serviceType: sanitizeString(body.serviceType || 'standart', 40),
      service: sanitizeString(body.service || 'Standart Ev Temizliği', 120),
      rooms: validateSafeNumber(body.rooms, 1, 20, 2),
      baths: validateSafeNumber(body.baths, 1, 10, 1),
      squareMeters: validateSafeNumber(body.squareMeters, 20, 2000, 100),
      frequency: sanitizeString(body.frequency || 'once', 30),
      extras: Array.isArray(body.extras) ? body.extras.map((e) => sanitizeString(String(e), 40)) : [],
      date: sanitizeString(body.date || '', 20),
      time: sanitizeString(body.time || '10:30', 20),
      totalPrice: validateSafeNumber(body.totalPrice ?? body.price, 0, 500000, 0),
      currency: body.currency === 'PLN' ? 'PLN' : 'TRY',
      status: 'Planlandı',
      assignedStaff: null,
      createdAt: new Date().toISOString(),
    };

    if (env?.LEADS_KV) {
      await env.LEADS_KV.put(`order:${orderCode}`, JSON.stringify(record), {
        expirationTtl: 60 * 60 * 24 * 120,
      });
    }

    return createApiResponse(
      { success: true, orderCode, order: toPublicTrackingProjection(record) },
      201,
      origin,
      traceId,
    );
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('ord');

  try {
    // Require server-side ADMIN_API_SECRET for status mutations
    const expectedSecret = env?.ADMIN_API_SECRET || '';
    const providedSecret = request.headers.get('X-Admin-Secret') || '';
    if (!expectedSecret || !timingSafeEqual(providedSecret, expectedSecret)) {
      return createApiError('Yetkisiz işlem.', 401, traceId, null, origin);
    }

    const parsed = await parseAndValidateJson(request, 8000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const orderCode = sanitizeString(body.orderCode || body.orderId || '', 64).toUpperCase();
    if (!orderCode || !env?.LEADS_KV) {
      return createApiError('Sipariş kodu gereklidir.', 400, traceId, null, origin);
    }

    const raw = await env.LEADS_KV.get(`order:${orderCode}`);
    if (!raw) {
      return createApiError('Sipariş bulunamadı.', 404, traceId, null, origin);
    }

    const order = JSON.parse(raw);
    if (body.status) order.status = normalizeStatus(sanitizeString(body.status, 40));
    if (body.assignedStaff !== undefined) {
      order.assignedStaff = sanitizeString(String(body.assignedStaff), 100);
    }
    order.updatedAt = new Date().toISOString();

    await env.LEADS_KV.put(`order:${orderCode}`, JSON.stringify(order), {
      expirationTtl: 60 * 60 * 24 * 120,
    });

    return createApiResponse({ success: true, order: toPublicTrackingProjection(order) }, 200, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, POST, PATCH, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'GET') return onRequestGet(context);
  if (m === 'POST') return onRequestPost(context);
  if (m === 'PATCH') return onRequestPatch(context);
  if (m === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
