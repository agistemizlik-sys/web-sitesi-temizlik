import { executeCyberLoopSentinel, maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  fetchWithTimeout,
  generateHmacSignature,
  generateTraceId,
  handleOptionsCors,
  parseSafeJsonBody,
  sanitizePhone,
  sanitizeString,
  validateMutationSecurity,
} from './_utils.js';

const ALLOWED_ACTIONS = new Set(['send', 'verify']);
const NO_CACHE_HEADERS = { 'Cache-Control': 'no-store', Pragma: 'no-cache' };

function generateSixDigitOtp() {
  const range = 900000;
  const maxUnbiased = Math.floor(0xffffffff / range) * range;
  const buf = new Uint32Array(1);
  let val;
  do {
    crypto.getRandomValues(buf);
    val = buf[0];
  } while (val >= maxUnbiased);
  return String(100000 + (val % range));
}

function generateNonceHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isSafeHttpsUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('otp');

  try {
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 4096 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin, NO_CACHE_HEADERS);
    }

    // Strict IP-level brute-force / SMS-pumping rate limit
    const ipRate = await checkEndpointRateLimit(env, request, {
      scope: 'otp_ip',
      maxRequests: 5,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!ipRate.allowed) return ipRate.response;

    const parsed = await parseSafeJsonBody(request, 4096);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'POST, OPTIONS');
    }

    const action = sanitizeString(body.action || '', 20).toLowerCase();
    if (!ALLOWED_ACTIONS.has(action)) {
      return createApiError('Geçersiz işlem.', 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const phone = sanitizePhone(body.phone || '', sanitizeString(body.city || '', 64));
    if (!phone || phone.replace(/\D/g, '').length < 9) {
      return createApiError('Geçerli bir telefon numarası gereklidir.', 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    if (action === 'verify') {
      const rawCode = sanitizeString(body.code || '', 12);
      if (!/^\d{6}$/.test(rawCode)) {
        return createApiError('6 haneli doğrulama kodu gereklidir.', 400, traceId, null, origin, NO_CACHE_HEADERS);
      }
    }

    // Per-phone brute-force / SMS-pumping rate limit
    const phoneRate = await checkEndpointRateLimit(env, request, {
      scope: action === 'send' ? 'otp_send_phone' : 'otp_verify_phone',
      maxRequests: action === 'send' ? 3 : 5,
      windowSecs: 300,
      identifier: phone,
      origin,
      traceId,
    });
    if (!phoneRate.allowed) return phoneRate.response;

    if (!env?.LEADS_KV || !env?.OTP_SECRET) {
      return createApiError('OTP servisi şu anda yapılandırılmamış.', 503, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const kvKey = `otp:${phone}`;

    if (action === 'send') {
      const code = generateSixDigitOtp();
      const nonce = generateNonceHex(12);
      const hash = await generateHmacSignature(env.OTP_SECRET, `${phone}:${nonce}:${code}`);
      const expiresAt = Date.now() + 5 * 60 * 1000;

      await env.LEADS_KV.put(kvKey, JSON.stringify({ hash, nonce, attempts: 0, expiresAt }), {
        expirationTtl: 300,
      });

      const smsWebhook = env.SMS_WEBHOOK_URL || env.NETGSM_WEBHOOK_URL;
      if (isSafeHttpsUrl(smsWebhook)) {
        const p = fetchWithTimeout(
          smsWebhook,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone, code, message: `RELAXAX doğrulama kodunuz: ${code}` }),
          },
          4000,
        ).catch(() => {});
        if (waitUntil) waitUntil(p);
      }

      // Never echo OTP code in HTTP response
      return createApiResponse({ success: true, sent: true, expiresIn: 300 }, 200, origin, traceId, NO_CACHE_HEADERS);
    }

    const code = sanitizeString(body.code || '', 12);
    const raw = await env.LEADS_KV.get(kvKey);
    if (!raw) {
      return createApiError('Doğrulama kodu süresi dolmuş veya geçersiz.', 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    let stored;
    try {
      stored = JSON.parse(raw);
    } catch {
      await env.LEADS_KV.delete(kvKey);
      return createApiError('Doğrulama kodu geçersiz.', 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    if (!stored?.hash || !stored?.nonce || Date.now() > Number(stored.expiresAt || 0)) {
      await env.LEADS_KV.delete(kvKey);
      return createApiError('Doğrulama kodu süresi dolmuş.', 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    if ((stored.attempts || 0) >= 5) {
      await env.LEADS_KV.delete(kvKey);
      return createApiError('Çok fazla hatalı deneme. Yeni kod isteyin.', 429, traceId, null, origin, NO_CACHE_HEADERS);
    }

    const expectedHash = await generateHmacSignature(env.OTP_SECRET, `${phone}:${stored.nonce}:${code}`);
    if (!expectedHash || !timingSafeEqual(expectedHash, stored.hash)) {
      const remainingSec = Math.max(60, Math.ceil((stored.expiresAt - Date.now()) / 1000));
      stored.attempts = (stored.attempts || 0) + 1;
      if (stored.attempts >= 5) {
        await env.LEADS_KV.delete(kvKey);
      } else {
        await env.LEADS_KV.put(kvKey, JSON.stringify(stored), { expirationTtl: remainingSec });
      }
      return createApiError('Doğrulama kodu hatalı.', 400, traceId, null, origin, NO_CACHE_HEADERS);
    }

    await env.LEADS_KV.delete(kvKey);
    const verificationToken = await generateHmacSignature(
      env.OTP_SECRET,
      `verified:${phone}:${Date.now()}:${generateNonceHex(16)}`,
    );
    return createApiResponse({ success: true, verified: true, verificationToken }, 200, origin, traceId, NO_CACHE_HEADERS);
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
