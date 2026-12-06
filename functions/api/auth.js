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

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const saltBytes = new Uint8Array(saltHex.match(/.{1,2}/g).map((b) => parseInt(b, 16)));
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateRandomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('auth');

  try {
    const parsed = await parseAndValidateJson(request, 10000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const action = sanitizeString(body.action || 'login', 20).toLowerCase();
    const email = sanitizeEmail(body.email || '');
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || password.length < 6) {
      return createApiError('Geçerli bir e-posta ve en az 6 karakterli şifre gereklidir.', 400, traceId, null, origin);
    }

    if (!env?.LEADS_KV) {
      return createApiError('Kimlik doğrulama deposu şu anda kullanılamıyor.', 503, traceId, null, origin);
    }

    const kvKey = `user:${email}`;

    if (action === 'register') {
      const name = sanitizeString(body.name || '', 100);
      const phone = sanitizePhone(body.phone || '', body.city || '');
      if (name.length < 2) {
        return createApiError('Lütfen ad soyad bilginizi girin.', 400, traceId, null, origin);
      }

      const existing = await env.LEADS_KV.get(kvKey);
      if (existing) {
        return createApiError('Bu e-posta adresi zaten kayıtlı.', 409, traceId, null, origin);
      }

      const salt = generateRandomHex(16);
      const passwordHash = await hashPassword(password, salt);

      // Always enforce role = 'customer' (never trust client-supplied role!)
      const record = {
        id: `usr_${crypto.randomUUID()}`,
        name,
        email,
        phone,
        role: 'customer',
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      await env.LEADS_KV.put(kvKey, JSON.stringify(record));
      const token = `rlx_${crypto.randomUUID()}`;
      await env.LEADS_KV.put(`session:${token}`, JSON.stringify({ email, role: 'customer' }), {
        expirationTtl: 60 * 60 * 24 * 7,
      });

      return createApiResponse(
        {
          success: true,
          token,
          user: { id: record.id, name: record.name, email: record.email, phone: record.phone, role: 'customer' },
        },
        201,
        origin,
        traceId,
      );
    }

    if (action === 'login') {
      const raw = await env.LEADS_KV.get(kvKey);
      if (!raw) {
        return createApiError('E-posta veya şifre hatalı.', 401, traceId, null, origin);
      }

      const record = JSON.parse(raw);
      if (!record.salt || !record.passwordHash) {
        return createApiError('Hesap güvenlik güncellemesi gerekiyor; lütfen yeniden kayıt olun.', 401, traceId, null, origin);
      }

      const derived = await hashPassword(password, record.salt);
      if (!timingSafeEqual(derived, record.passwordHash)) {
        return createApiError('E-posta veya şifre hatalı.', 401, traceId, null, origin);
      }

      const token = `rlx_${crypto.randomUUID()}`;
      await env.LEADS_KV.put(`session:${token}`, JSON.stringify({ email: record.email, role: 'customer' }), {
        expirationTtl: 60 * 60 * 24 * 7,
      });

      return createApiResponse(
        {
          success: true,
          token,
          user: { id: record.id, name: record.name, email: record.email, phone: record.phone, role: 'customer' },
        },
        200,
        origin,
        traceId,
      );
    }

    return createApiError('Desteklenmeyen işlem.', 400, traceId, null, origin);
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
