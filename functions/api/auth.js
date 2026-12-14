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
  sha256Hex,
  validateMutationSecurity,
} from './_utils.js';

const ALLOWED_ACTIONS = new Set(['login', 'register']);
const DUMMY_SALT_HEX = '72656c617861785f64756d6d795f7361'; // 16-byte fixed salt for constant-time user-miss path
const NO_CACHE_HEADERS = { 'Cache-Control': 'no-store', Pragma: 'no-cache' };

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
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 8192 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin, NO_CACHE_HEADERS);
    }

    // Strict brute-force rate limit per IP
    const ipRate = await checkEndpointRateLimit(env, request, {
      scope: 'auth_ip',
      maxRequests: 6,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!ipRate.allowed) return ipRate.response;

    const parsed = await parseSafeJsonBody(request, 8192);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'POST, OPTIONS');
    }

    const action = sanitizeString(body.action || 'login', 20).toLowerCase();
    if (!ALLOWED_ACTIONS.has(action)) {
      return createApiError('Desteklenmeyen işlem.', 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const email = sanitizeEmail(body.email || '');
    const password = typeof body.password === 'string' ? body.password : '';
    const minPassLen = action === 'register' ? 8 : 6;

    if (!email || password.length < minPassLen || password.length > 128) {
      return createApiError(
        `Geçerli bir e-posta ve ${minPassLen}-128 karakter arası bir şifre gereklidir.`,
        400,
        traceId,
        null,
        origin,
        NO_CACHE_HEADERS,
      );
    }

    // Per-account brute-force protection
    const accountRate = await checkEndpointRateLimit(env, request, {
      scope: `auth_${action}_acct`,
      maxRequests: 6,
      windowSecs: 300,
      identifier: email,
      origin,
      traceId,
    });
    if (!accountRate.allowed) return accountRate.response;

    if (!env?.LEADS_KV) {
      return createApiError('Kimlik doğrulama deposu şu anda kullanılamıyor.', 503, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const kvKey = `user:${email}`;

    if (action === 'register') {
      const name = sanitizeString(body.name || '', 100);
      const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const phone = rawPhone ? sanitizePhone(rawPhone, sanitizeString(body.city || '', 64)) : '';
      if (name.length < 2) {
        return createApiError('Lütfen ad soyad bilginizi girin.', 400, traceId, null, origin, NO_CACHE_HEADERS);
      }
      if (rawPhone && !phone) {
        return createApiError('Geçerli bir telefon numarası girin.', 400, traceId, null, origin, NO_CACHE_HEADERS);
      }

      const existing = await env.LEADS_KV.get(kvKey);
      if (existing) {
        return createApiError('Bu e-posta adresi zaten kayıtlı.', 409, traceId, null, origin, NO_CACHE_HEADERS);
      }

      const salt = generateRandomHex(16);
      const passwordHash = await hashPassword(password, salt);

      // Always enforce role = 'customer' (never trust client-supplied role)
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
      const token = `rlx_${generateRandomHex(32)}`;
      const tokenHash = await sha256Hex(token);
      await env.LEADS_KV.put(
        `session:${tokenHash}`,
        JSON.stringify({ userId: record.id, email, role: 'customer', createdAt: record.createdAt }),
        { expirationTtl: 60 * 60 * 24 * 7 },
      );

      return createApiResponse(
        {
          success: true,
          token,
          user: { id: record.id, name: record.name, email: record.email, phone: record.phone, role: 'customer' },
        },
        201,
        origin,
        traceId,
        NO_CACHE_HEADERS,
      );
    }

    // Login path (uniform timing against account enumeration)
    const raw = await env.LEADS_KV.get(kvKey);
    if (!raw) {
      await hashPassword(password, DUMMY_SALT_HEX);
      return createApiError('E-posta veya şifre hatalı.', 401, traceId, null, origin, NO_CACHE_HEADERS);
    }

    let record;
    try {
      record = JSON.parse(raw);
    } catch {
      await hashPassword(password, DUMMY_SALT_HEX);
      return createApiError('E-posta veya şifre hatalı.', 401, traceId, null, origin, NO_CACHE_HEADERS);
    }

    if (!record?.salt || !record?.passwordHash || !/^[a-f0-9]{32}$/i.test(record.salt)) {
      await hashPassword(password, DUMMY_SALT_HEX);
      return createApiError('Hesap güvenlik güncellemesi gerekiyor; lütfen yeniden kayıt olun.', 401, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const derived = await hashPassword(password, record.salt);
    if (!timingSafeEqual(derived, record.passwordHash)) {
      return createApiError('E-posta veya şifre hatalı.', 401, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const token = `rlx_${generateRandomHex(32)}`;
    const tokenHash = await sha256Hex(token);
    await env.LEADS_KV.put(
      `session:${tokenHash}`,
      JSON.stringify({ userId: record.id, email: record.email, role: 'customer', createdAt: new Date().toISOString() }),
      { expirationTtl: 60 * 60 * 24 * 7 },
    );

    return createApiResponse(
      {
        success: true,
        token,
        user: { id: record.id, name: record.name, email: record.email, phone: record.phone, role: 'customer' },
      },
      200,
      origin,
      traceId,
      NO_CACHE_HEADERS,
    );
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin, NO_CACHE_HEADERS);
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
