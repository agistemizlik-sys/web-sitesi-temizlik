import { executeCyberLoopSentinel, maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  fetchWithTimeout,
  generateTraceId,
  handleOptionsCors,
  maskEmail,
  maskPhone,
  parseSafeDate,
  parseSafeJsonBody,
  sanitizeEmail,
  sanitizePhone,
  sanitizeString,
  validateMutationSecurity,
  validateSafeNumber,
  verifySecretConstantTime,
} from './_utils.js';

const ORDER_CODE_RE = /^RLX-[A-Z0-9-]{4,24}$/;
const TIME_SLOT_RE = /^\d{2}:\d{2}$/;
const ALLOWED_SERVICES = new Set(['standart', 'detayli', 'tasinma', 'insaat', 'kurumsal', 'dezenfeksiyon']);
const ALLOWED_FREQUENCIES = new Set(['once', 'monthly', 'biweekly', 'weekly']);

const STATUS_MAP = {
  planlandi: 'Planlandı',
  planlandı: 'Planlandı',
  pending: 'Planlandı',
  pending_approval: 'Planlandı',
  onaylandi: 'Onaylandı',
  onaylandı: 'Onaylandı',
  approved: 'Onaylandı',
  confirmed: 'Onaylandı',
  enroute: 'Ekip Yolda',
  yolda: 'Ekip Yolda',
  'ekip yolda': 'Ekip Yolda',
  in_progress: 'Temizlik Devam Ediyor',
  temizlikte: 'Temizlik Devam Ediyor',
  'temizlik devam ediyor': 'Temizlik Devam Ediyor',
  completed: 'Tamamlandı',
  tamamlandi: 'Tamamlandı',
  tamamlandı: 'Tamamlandı',
  cancelled: 'İptal Edildi',
  iptal: 'İptal Edildi',
  'iptal edildi': 'İptal Edildi',
};

function normalizeStatus(raw, { strict = false } = {}) {
  const low = sanitizeString(String(raw || ''), 40).toLowerCase();
  if (Object.prototype.hasOwnProperty.call(STATUS_MAP, low)) {
    return STATUS_MAP[low];
  }
  return strict ? null : 'Planlandı';
}

function generateCryptoOrderCode(long = false) {
  const year = new Date().getFullYear();
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  const num = long ? 10000 + (buf[0] % 90000) : 1000 + (buf[0] % 9000);
  return `RLX-${year}-${num}`;
}

function extractSafeStaffName(assignedStaff) {
  if (!assignedStaff) return null;
  if (typeof assignedStaff === 'string') {
    return sanitizeString(assignedStaff, 80) || null;
  }
  if (typeof assignedStaff === 'object' && typeof assignedStaff.name === 'string') {
    return sanitizeString(assignedStaff.name, 80) || null;
  }
  return null;
}

function isSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    return new URL(rawUrl).protocol === 'https:';
  } catch {
    return false;
  }
}

async function isAdminAuthorized(request, env) {
  const expected = env?.ADMIN_API_SECRET || '';
  const provided = request.headers.get('X-Admin-Secret') || '';
  return verifySecretConstantTime(provided, expected, timingSafeEqual);
}

/**
 * Public order tracking projection: preserves all fields expected by concierge.js
 * while strictly masking/omitting customer PII (street address, raw phone, raw email, full name).
 */
function toPublicTrackingProjection(order) {
  const maskedPhone = order.phone ? maskPhone(order.phone) : '';
  const maskedEmail = order.email ? maskEmail(order.email) : '';
  return {
    orderCode: sanitizeString(String(order.orderCode || ''), 40).toUpperCase(),
    service: sanitizeString(String(order.service || order.serviceType || 'Standart Ev Temizliği'), 120),
    city: sanitizeString(String(order.city || 'Istanbul'), 64),
    district: sanitizeString(String(order.district || ''), 64),
    date: sanitizeString(String(order.date || ''), 20),
    time: sanitizeString(String(order.time || ''), 20),
    status: normalizeStatus(order.status),
    assignedStaff: extractSafeStaffName(order.assignedStaff),
    ...(maskedPhone ? { phoneMasked: maskedPhone } : {}),
    ...(maskedEmail ? { emailMasked: maskedEmail } : {}),
    updatedAt: order.updatedAt || order.createdAt || null,
  };
}

function toAdminOrderProjection(order) {
  return {
    ...toPublicTrackingProjection(order),
    name: sanitizeString(String(order.name || order.customerName || ''), 120),
    phone: sanitizeString(String(order.phone || order.customerPhone || ''), 32),
    email: sanitizeEmail(order.email || order.customerEmail || ''),
    address: sanitizeString(String(order.address || order.customerAddress || ''), 300),
    serviceType: sanitizeString(String(order.serviceType || 'standart'), 40),
    rooms: validateSafeNumber(order.rooms, 1, 20, 2),
    baths: validateSafeNumber(order.baths, 1, 10, 1),
    squareMeters: validateSafeNumber(order.squareMeters, 20, 2000, 100),
    frequency: sanitizeString(String(order.frequency || 'once'), 30),
    totalPrice: validateSafeNumber(order.totalPrice ?? order.price, 0, 500000, 0),
    currency: order.currency === 'PLN' ? 'PLN' : 'TRY',
    paymentStatus: sanitizeString(String(order.paymentStatus || ''), 40) || null,
    createdAt: order.createdAt || null,
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('ord');

  try {
    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'orders_get',
      maxRequests: 30,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const url = new URL(request.url);
    const code = sanitizeString(url.searchParams.get('code') || '', 40).toUpperCase();

    // Strictly require a valid RLX-... order code (never enumerate or dump customer orders)
    if (!ORDER_CODE_RE.test(code)) {
      return createApiError('Lütfen geçerli bir sipariş kodu (RLX-...) belirtin.', 400, traceId, null, origin);
    }

    const isAdmin = await isAdminAuthorized(request, env);
    const project = (order) => (isAdmin ? toAdminOrderProjection(order) : toPublicTrackingProjection(order));

    // 1. Check KV storage
    if (env?.LEADS_KV) {
      const raw = (await env.LEADS_KV.get(`order:${code}`)) || (await env.LEADS_KV.get(`lead:${code}`));
      if (raw) {
        const order = JSON.parse(raw);
        return createApiResponse({ success: true, order: project(order) }, 200, origin, traceId);
      }
    }

    // 2. Optional HTTPS panel fallback (configured via env only; never hardcoded raw IP)
    const panelStatusUrl = env?.PANEL_ORDER_STATUS_URL || '';
    if (isSafeHttpsUrl(panelStatusUrl)) {
      try {
        const panelKey = env?.PANEL_API_KEY || '';
        const target = new URL(panelStatusUrl);
        target.searchParams.set('code', code);
        const resp = await fetchWithTimeout(
          target.toString(),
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
          if (found && typeof found === 'object') {
            return createApiResponse(
              {
                success: true,
                order: project({
                  orderCode: found.orderCode || found.code || code,
                  service: found.service || found.serviceType,
                  city: found.city,
                  district: found.district,
                  date: found.date,
                  time: found.time,
                  status: found.status,
                  assignedStaff: found.assignedStaff || found.staff,
                  phone: found.phone || found.customerPhone || '',
                  email: found.email || found.customerEmail || '',
                  address: found.address || found.customerAddress || '',
                  name: found.name || found.customerName || '',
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
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 20480 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'orders_post',
      maxRequests: 12,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const parsed = await parseSafeJsonBody(request, 20480);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, POST, PATCH, OPTIONS');
    }

    const name = sanitizeString(body.name || body.customerName || '', 120);
    const city = sanitizeString(body.city || 'Istanbul', 64);
    const phone = sanitizePhone(body.phone || body.customerPhone || '', city);
    const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
    const email = rawEmail ? sanitizeEmail(rawEmail) : '';

    if (name.length < 2 || !phone || phone.replace(/\D/g, '').length < 9) {
      return createApiError('Geçerli ad soyad ve telefon gereklidir.', 400, traceId, null, origin);
    }
    if (rawEmail && !email) {
      return createApiError('Geçerli bir e-posta adresi girin.', 400, traceId, null, origin);
    }

    let orderCode = sanitizeString(body.orderCode || '', 40).toUpperCase();
    if (!ORDER_CODE_RE.test(orderCode)) {
      orderCode = generateCryptoOrderCode(false);
    }

    if (env?.LEADS_KV) {
      const exists = await env.LEADS_KV.get(`order:${orderCode}`);
      if (exists) {
        orderCode = generateCryptoOrderCode(true);
      }
    }

    const rawSvc = sanitizeString(body.serviceType || 'standart', 40).toLowerCase();
    const serviceType = ALLOWED_SERVICES.has(rawSvc) ? rawSvc : 'standart';
    const rawFreq = sanitizeString(body.frequency || 'once', 30).toLowerCase();
    const frequency = ALLOWED_FREQUENCIES.has(rawFreq) ? rawFreq : 'once';

    const rawDate = typeof body.date === 'string' ? body.date.trim() : '';
    const parsedDate = parseSafeDate(rawDate);
    if (rawDate && !parsedDate.isValid) {
      return createApiError('Geçersiz tarih formatı (YYYY-AA-GG).', 400, traceId, null, origin);
    }

    const rawTime = sanitizeString(body.time || '10:30', 10);
    const time = TIME_SLOT_RE.test(rawTime) ? rawTime : '10:30';

    const safeExtras = Array.isArray(body.extras)
      ? body.extras
          .slice(0, 30)
          .map((e) => sanitizeString(String(e), 40))
          .filter(Boolean)
      : [];

    const record = {
      orderCode,
      name,
      phone,
      email,
      city,
      district: sanitizeString(body.district || '', 64),
      address: sanitizeString(body.address || '', 300),
      serviceType,
      service: sanitizeString(body.service || 'Standart Ev Temizliği', 120),
      rooms: validateSafeNumber(body.rooms, 1, 20, 2),
      baths: validateSafeNumber(body.baths, 1, 10, 1),
      squareMeters: validateSafeNumber(body.squareMeters, 20, 2000, 100),
      frequency,
      extras: safeExtras,
      date: rawDate ? parsedDate.dateString : '',
      time,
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
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('ord');

  try {
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 8192 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'orders_admin_patch',
      maxRequests: 20,
      windowSecs: 300,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    if (!(await isAdminAuthorized(request, env))) {
      return createApiError('Yetkisiz işlem.', 401, traceId, null, origin);
    }

    const parsed = await parseSafeJsonBody(request, 8192);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, POST, PATCH, OPTIONS');
    }

    const orderCode = sanitizeString(body.orderCode || body.orderId || '', 40).toUpperCase();
    if (!ORDER_CODE_RE.test(orderCode)) {
      return createApiError('Geçerli bir sipariş kodu gereklidir.', 400, traceId, null, origin);
    }
    if (!env?.LEADS_KV) {
      return createApiError('Sipariş deposu kullanılamıyor.', 503, traceId, null, origin);
    }

    const raw = await env.LEADS_KV.get(`order:${orderCode}`);
    if (!raw) {
      return createApiError('Sipariş bulunamadı.', 404, traceId, null, origin);
    }

    const order = JSON.parse(raw);
    if (body.status !== undefined) {
      const nextStatus = normalizeStatus(body.status, { strict: true });
      if (!nextStatus) {
        return createApiError('Geçersiz sipariş durumu.', 400, traceId, null, origin);
      }
      order.status = nextStatus;
    }
    if (body.assignedStaff !== undefined) {
      order.assignedStaff = body.assignedStaff === null ? null : sanitizeString(String(body.assignedStaff), 100);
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
