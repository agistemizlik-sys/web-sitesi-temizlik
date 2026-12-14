import { executeCyberLoopSentinel, maskErrorMessage, timingSafeEqual } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  generateTraceId,
  handleOptionsCors,
  parseSafeJsonBody,
  sanitizeString,
  validateMutationSecurity,
  verifySecretConstantTime,
} from './_utils.js';
import { EXTRAS } from '../../src/js/data/pricing.js';

const EXTRA_KEY_RE = /^[a-z0-9_]{2,40}$/;
const ALLOWED_CATALOG_ACTIONS = new Set(['toggle-status', 'update']);

const EXTRA_LABELS = {
  firin: 'Fırın İçi Temizlik',
  buzdolabi: 'Buzdolabı İçi Hijyen',
  mutfak_dolabi: 'Mutfak Dolabı İçi Temizlik',
  pencere: 'Detaylı Cam & Pervaz Silimi',
  koltuk_yikama: 'Koltuk & Kanepe Buharlı Yıkama',
  yatak_mite: 'Yatak Mite & Alerjen Arındırma',
  utu: 'Ütü Desteği (1 Saat)',
  balkon: 'Balkon / Teras Yıkama',
  ekip_2: '+1 Hızlı Uzman Ekip',
};

function buildCatalogItems() {
  return EXTRAS.map((ex) => ({
    id: ex.id,
    key: ex.id,
    title: EXTRA_LABELS[ex.id] || ex.label?.tr || ex.id,
    category: 'extra_cleaning',
    priceTR: ex.price.TRY,
    pricePL: ex.price.PLN,
    durationMin: ex.durationMin,
    status: 'in_stock',
  }));
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('cat');

  const rate = await checkEndpointRateLimit(env, request, {
    scope: 'catalog_get',
    maxRequests: 40,
    windowSecs: 60,
    origin,
    traceId,
  });
  if (!rate.allowed) return rate.response;

  return createApiResponse(
    {
      success: true,
      items: buildCatalogItems(),
      timestamp: new Date().toISOString(),
    },
    200,
    origin,
    traceId,
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('cat');

  const secCheck = validateMutationSecurity(request, { requireJson: true, maxBytes: 4096 });
  if (!secCheck.ok) {
    return createApiError(secCheck.error, secCheck.status, traceId, null, origin);
  }

  const rate = await checkEndpointRateLimit(env, request, {
    scope: 'catalog_admin_post',
    maxRequests: 15,
    windowSecs: 300,
    origin,
    traceId,
  });
  if (!rate.allowed) return rate.response;

  const expectedSecret = env?.ADMIN_API_SECRET || '';
  const providedSecret = request.headers.get('X-Admin-Secret') || '';
  if (!(await verifySecretConstantTime(providedSecret, expectedSecret, timingSafeEqual))) {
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
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, POST, OPTIONS');
    }

    const action = sanitizeString(body.action || 'toggle-status', 40).toLowerCase();
    const key = sanitizeString(body.key || '', 60).toLowerCase();

    if (!ALLOWED_CATALOG_ACTIONS.has(action) || !EXTRA_KEY_RE.test(key)) {
      return createApiError('Geçersiz katalog işlemi veya anahtar.', 400, traceId, null, origin);
    }

    return createApiResponse(
      {
        success: true,
        action,
        key,
        updatedAt: new Date().toISOString(),
      },
      200,
      origin,
      traceId,
    );
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, POST, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'GET') return onRequestGet(context);
  if (m === 'POST') return onRequestPost(context);
  if (m === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
