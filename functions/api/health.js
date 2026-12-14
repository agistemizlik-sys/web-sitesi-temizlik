import {
  createApiError,
  createApiResponse,
  generateTraceId,
  getCorsHeaders,
  handleOptionsCors,
} from './_utils.js';

/**
 * Public Health Check Endpoint
 * Strictly returns minimal status — never exposes internal VDS IPs, panel URLs,
 * API keys, KV bindings, or edge infrastructure diagnostics.
 */
export async function onRequestGet(context) {
  const origin = context.request.headers.get('Origin') || '';
  return createApiResponse(
    {
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
    },
    200,
    origin,
    generateTraceId('hlth'),
    { 'Cache-Control': 'no-store' },
  );
}

export async function onRequestHead(context) {
  const origin = context.request.headers.get('Origin') || '';
  return new Response(null, {
    status: 200,
    headers: {
      ...getCorsHeaders(origin, 'GET, HEAD, OPTIONS'),
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, HEAD, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'GET') return onRequestGet(context);
  if (m === 'HEAD') return onRequestHead(context);
  if (m === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
