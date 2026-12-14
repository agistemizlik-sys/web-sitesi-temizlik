import { timingSafeEqual } from './_security.js';
import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  parseAndValidateJson,
  generateTraceId,
  sanitizeString,
} from './_utils.js';
import { EXTRAS } from '../../src/js/data/pricing.js';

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
    title: EXTRA_LABELS[ex.id] || ex.id,
    category: 'extra_cleaning',
    priceTR: ex.price.TRY,
    pricePL: ex.price.PLN,
    durationMin: ex.durationMin,
    status: 'in_stock',
  }));
}

export async function onRequestGet(context) {
  const origin = context.request.headers.get('Origin') || '';
  return createApiResponse(
    {
      success: true,
      items: buildCatalogItems(),
      timestamp: new Date().toISOString(),
    },
    200,
    origin,
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const traceId = generateTraceId('cat');

  const expectedSecret = env?.ADMIN_API_SECRET || '';
  const providedSecret = request.headers.get('X-Admin-Secret') || '';
  if (!expectedSecret || !timingSafeEqual(providedSecret, expectedSecret)) {
    return createApiError('Yetkisiz işlem.', 401, traceId, null, origin);
  }

  try {
    const { data: body, error, status } = await parseAndValidateJson(request, 4096);
    if (error) return createApiError(error, status, traceId, null, origin);

    return createApiResponse(
      {
        success: true,
        action: sanitizeString(body.action || 'toggle-status', 40),
        key: sanitizeString(body.key || '', 60),
        updatedAt: new Date().toISOString(),
      },
      200,
      origin,
      traceId,
    );
  } catch {
    return createApiError('İşlem başarısız.', 400, traceId, null, origin);
  }
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, POST, OPTIONS');
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  if (context.request.method === 'OPTIONS') return onRequestOptions(context);
  return onRequestGet(context);
}
