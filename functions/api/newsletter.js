import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  generateTraceId,
  handleOptionsCors,
  logBackendEvent,
  parseSafeJsonBody,
  sanitizeEmail,
  sanitizeString,
  validateMutationSecurity,
} from './_utils.js';

const ALLOWED_LANGS = new Set(['tr', 'en', 'pl', 'de']);

/**
 * RELAXAX Enterprise Newsletter & VIP Hygiene Club API
 * POST /api/newsletter & OPTIONS /api/newsletter
 */
export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('nl');

  try {
    const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 4096 });
    if (!secCheck.ok) {
      return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
    }

    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'newsletter_post',
      maxRequests: 10,
      windowSecs: 300,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const parsed = await parseSafeJsonBody(request, 4096);
    if (parsed.error) {
      return createApiError(parsed.error, parsed.status || 400, traceId, null, origin);
    }

    const body = parsed.data || {};
    const cyberCheck = await executeCyberLoopSentinel(env, request, body, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'POST, OPTIONS');
    }

    const email = sanitizeEmail(body.email || '');
    const rawLang = sanitizeString(body.lang || 'tr', 10).toLowerCase();
    const lang = ALLOWED_LANGS.has(rawLang) ? rawLang : 'tr';

    if (!email) {
      return createApiError(
        lang === 'pl' ? 'Proszę podać poprawny adres e-mail.' : 'Geçerli bir e-posta adresi giriniz.',
        400,
        traceId,
        null,
        origin,
      );
    }

    if (env?.LEADS_KV) {
      try {
        await env.LEADS_KV.put(
          `newsletter:${email}`,
          JSON.stringify({
            email,
            lang,
            subscribedAt: new Date().toISOString(),
          }),
          { expirationTtl: 60 * 60 * 24 * 365 },
        );
      } catch {
        logBackendEvent('warn', 'NEWSLETTER', 'Subscriber KV persistence warning', { traceId });
      }
    }

    return createApiResponse(
      {
        success: true,
        data: {
          message:
            lang === 'pl'
              ? 'Dziękujemy! Twój kod rabatowy 10%: RELAX10'
              : 'Teşekkürler! %10 Tanışma İndirim Kodunuz: RELAX10',
          couponCode: 'RELAX10',
          discountPercent: 10,
        },
      },
      200,
      origin,
      traceId,
    );
  } catch (err) {
    logBackendEvent('error', 'NEWSLETTER', 'Newsletter handler error', { traceId });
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
