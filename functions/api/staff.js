import { executeCyberLoopSentinel, maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  sanitizeString,
  sanitizeEmail,
  sanitizePhone,
} from './_utils.js';

function isAdminAuthorized(request, env) {
  const expected = env?.ADMIN_API_SECRET || '';
  const provided = request.headers.get('X-Admin-Secret') || '';
  return Boolean(expected && timingSafeEqual(provided, expected));
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('stf');

  if (!isAdminAuthorized(request, env)) {
    return createApiError('Yetkisiz erişim.', 401, traceId, null, origin);
  }

  try {
    const raw = env?.LEADS_KV ? await env.LEADS_KV.get('kv_staff_applicants') : null;
    const applicants = raw ? JSON.parse(raw) : [];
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
    const parsed = await parseAndValidateJson(request, 8000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const name = sanitizeString(body.name || '', 120);
    const city = sanitizeString(body.city || 'Istanbul', 64);
    const phone = sanitizePhone(body.phone || '', city);
    const email = sanitizeEmail(body.email || '');

    if (name.length < 2 || phone.replace(/\D/g, '').length < 9) {
      return createApiError('Geçerli ad soyad ve telefon numarası gereklidir.', 400, traceId, null, origin);
    }

    const applicant = {
      id: `APP-${Date.now().toString(36).toUpperCase()}`,
      name,
      email,
      phone,
      city,
      district: sanitizeString(body.district || '', 64),
      experience: sanitizeString(body.experience || '', 200),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    if (env?.LEADS_KV) {
      const raw = await env.LEADS_KV.get('kv_staff_applicants');
      const list = raw ? JSON.parse(raw) : [];
      list.unshift(applicant);
      await env.LEADS_KV.put('kv_staff_applicants', JSON.stringify(list.slice(0, 200)));
    }

    return createApiResponse({ success: true, applicantId: applicant.id }, 201, origin, traceId);
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('stf');

  if (!isAdminAuthorized(request, env)) {
    return createApiError('Yetkisiz işlem.', 401, traceId, null, origin);
  }

  try {
    const parsed = await parseAndValidateJson(request, 4000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const { applicantId, action } = parsed.data || {};
    if (!applicantId || !env?.LEADS_KV) {
      return createApiError('Başvuru kimliği gereklidir.', 400, traceId, null, origin);
    }

    const raw = await env.LEADS_KV.get('kv_staff_applicants');
    const list = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((a) => a.id === applicantId);
    if (idx === -1) {
      return createApiError('Başvuru bulunamadı.', 404, traceId, null, origin);
    }

    if (action === 'delete') {
      list.splice(idx, 1);
    } else {
      list[idx].status = sanitizeString(action || 'approved', 30);
    }

    await env.LEADS_KV.put('kv_staff_applicants', JSON.stringify(list));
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
