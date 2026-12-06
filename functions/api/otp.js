import { executeCyberLoopSentinel, maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  sanitizeString,
  sanitizePhone,
  generateHmacSignature,
} from './_utils.js';

function generateSixDigitOtp() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('otp');

  try {
    if (!env?.LEADS_KV || !env?.OTP_SECRET) {
      return createApiError('OTP servisi şu anda yapılandırılmamış.', 503, traceId, null, origin);
    }

    const parsed = await parseAndValidateJson(request, 4000);
    if (parsed.error) return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) return cyberCheck.response;

    const action = sanitizeString(body.action || '', 20).toLowerCase();
    const phone = sanitizePhone(body.phone || '', body.city || '');
    if (phone.replace(/\D/g, '').length < 9) {
      return createApiError('Geçerli bir telefon numarası gereklidir.', 400, traceId, null, origin);
    }

    const kvKey = `otp:${phone}`;

    if (action === 'send') {
      const code = generateSixDigitOtp();
      const hash = await generateHmacSignature(env.OTP_SECRET, `${phone}:${code}`);
      const expiresAt = Date.now() + 5 * 60 * 1000;

      await env.LEADS_KV.put(kvKey, JSON.stringify({ hash, attempts: 0, expiresAt }), {
        expirationTtl: 300,
      });

      const smsWebhook = env.SMS_WEBHOOK_URL || env.NETGSM_WEBHOOK_URL;
      if (smsWebhook) {
        const p = fetch(smsWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, code, message: `RELAXAX doğrulama kodunuz: ${code}` }),
        }).catch(() => {});
        if (waitUntil) waitUntil(p);
      }

      return createApiResponse({ success: true, sent: true, expiresIn: 300 }, 200, origin, traceId);
    }

    if (action === 'verify') {
      const code = sanitizeString(body.code || '', 12);
      if (!/^\d{6}$/.test(code)) {
        return createApiError('6 haneli doğrulama kodu gereklidir.', 400, traceId, null, origin);
      }

      // FAIL CLOSED: reject immediately if no stored OTP record exists or it expired
      const raw = await env.LEADS_KV.get(kvKey);
      if (!raw) {
        return createApiError('Doğrulama kodu süresi dolmuş veya geçersiz.', 400, traceId, null, origin);
      }

      const stored = JSON.parse(raw);
      if (!stored || !stored.hash || Date.now() > Number(stored.expiresAt || 0)) {
        await env.LEADS_KV.delete(kvKey);
        return createApiError('Doğrulama kodu süresi dolmuş.', 400, traceId, null, origin);
      }

      if ((stored.attempts || 0) >= 5) {
        await env.LEADS_KV.delete(kvKey);
        return createApiError('Çok fazla hatalı deneme. Yeni kod isteyin.', 429, traceId, null, origin);
      }

      const expectedHash = await generateHmacSignature(env.OTP_SECRET, `${phone}:${code}`);
      if (!timingSafeEqual(expectedHash, stored.hash)) {
        const remainingSec = Math.max(60, Math.ceil((stored.expiresAt - Date.now()) / 1000));
        stored.attempts = (stored.attempts || 0) + 1;
        await env.LEADS_KV.put(kvKey, JSON.stringify(stored), { expirationTtl: remainingSec });
        return createApiError('Doğrulama kodu hatalı.', 400, traceId, null, origin);
      }

      await env.LEADS_KV.delete(kvKey);
      const verificationToken = await generateHmacSignature(env.OTP_SECRET, `verified:${phone}:${Date.now()}`);
      return createApiResponse({ success: true, verified: true, verificationToken }, 200, origin, traceId);
    }

    return createApiError('Geçersiz işlem.', 400, traceId, null, origin);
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
