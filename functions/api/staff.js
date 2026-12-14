import { executeCyberLoopSentinel, maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  generateTraceId,
  handleOptionsCors,
  parseSafeJsonBody,
  sanitizeEmail,
  sanitizePhone,
  sanitizeString,
  validateMutationSecurity,
  verifySecretConstantTime,
} from './_utils.js';

const APPLICANT_ID_RE = /^APP-[A-Z0-9-]{4,36}$/;
const ALLOWED_PATCH_ACTIONS = new Set(['approved', 'rejected', 'pending', 'interview', 'delete']);

async function isAdminAuthorized(request, env) {
  const expected = env?.ADMIN_API_SECRET || '';
  const provided = request.headers.get('X-Admin-Secret') || '';
  return verifySecretConstantTime(provided, expected, timingSafeEqual);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('stf');

  const rate = await checkEndpointRateLimit(env, request, {
    scope: 'staff_admin_get',
    maxRequests: 20,
    windowSecs: 300,
    origin,
    traceId,
  });
  if (!rate.allowed) return rate.response;

  if (!(await isAdminAuthorized(request, env))) {
    return createApiError('Yetkisiz erişim.', 401, traceId, null, origin);
  }

  try {
    const raw = env?.LEADS_KV ? await env.LEADS_KV.get('kv_staff_applicants') : null;
    const parsedList = raw ? JSON.parse(raw) : [];
    const applicants = Array.isArray(parsedList) ? parsedList : [];
    return createApiResponse({ success: true, applicants }, 200, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('stf');

  try {
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 8192 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'staff_apply',
      maxRequests: 6,
      windowSecs: 300,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const parsed = await parseSafeJsonBody(request, 8192);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, POST, PATCH, OPTIONS');
    }

    const name = sanitizeString(body.name || '', 120);
    const city = sanitizeString(body.city || 'Istanbul', 64);
    const phone = sanitizePhone(body.phone || '', city);
    const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
    const email = rawEmail ? sanitizeEmail(rawEmail) : '';

    if (name.length < 2 || !phone || phone.replace(/\D/g, '').length < 9) {
      return createApiError('Geçerli ad soyad ve telefon numarası gereklidir.', 400, traceId, null, origin);
    }
    if (rawEmail && !email) {
      return createApiError('Geçerli bir e-posta adresi girin.', 400, traceId, null, origin);
    }

    const randSuffix = crypto.randomUUID().slice(0, 6).toUpperCase();
    const applicant = {
      id: `APP-${Date.now().toString(36).toUpperCase()}-${randSuffix}`,
      name,
      email,
      phone,
      city,
      district: sanitizeString(body.district || '', 64),
      experience: sanitizeString(body.experience || '', 200, { multiline: true }),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    if (env?.LEADS_KV) {
      const raw = await env.LEADS_KV.get('kv_staff_applicants');
      const list = raw ? JSON.parse(raw) : [];
      const safeList = Array.isArray(list) ? list : [];
      safeList.unshift(applicant);
      await env.LEADS_KV.put('kv_staff_applicants', JSON.stringify(safeList.slice(0, 200)));
    }

    return createApiResponse({ success: true, applicantId: applicant.id }, 201, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('stf');

  const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 4096 });
  if (!secCheck.ok) {
    return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
  }

  const rate = await checkEndpointRateLimit(env, request, {
    scope: 'staff_admin_patch',
    maxRequests: 20,
    windowSecs: 300,
    origin,
    traceId,
  });
  if (!rate.allowed) return rate.response;

  if (!(await isAdminAuthorized(request, env))) {
    return createApiError('Yetkisiz işlem.', 401, traceId, null, origin);
  }

  try {
    const parsed = await parseSafeJsonBody(request, 4096);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, POST, PATCH, OPTIONS');
    }

    const applicantId = sanitizeString(body.applicantId || '', 40).toUpperCase();
    const action = sanitizeString(body.action || 'approved', 30).toLowerCase();

    if (!APPLICANT_ID_RE.test(applicantId)) {
      return createApiError('Geçerli bir başvuru kimliği gereklidir.', 400, traceId, null, origin);
    }
    if (!ALLOWED_PATCH_ACTIONS.has(action)) {
      return createApiError('Geçersiz güncelleme işlemi.', 400, traceId, null, origin);
    }
    if (!env?.LEADS_KV) {
      return createApiError('Veri deposu kullanılamıyor.', 503, traceId, null, origin);
    }

    const raw = await env.LEADS_KV.get('kv_staff_applicants');
    const list = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    const idx = safeList.findIndex((a) => String(a?.id || '').toUpperCase() === applicantId);
    if (idx === -1) {
      return createApiError('Başvuru bulunamadı.', 404, traceId, null, origin);
    }

    if (action === 'delete') {
      safeList.splice(idx, 1);
    } else {
      safeList[idx].status = action;
      safeList[idx].updatedAt = new Date().toISOString();
    }

    await env.LEADS_KV.put('kv_staff_applicants', JSON.stringify(safeList));
    return createApiResponse({ success: true, applicantId }, 200, origin, traceId);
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
