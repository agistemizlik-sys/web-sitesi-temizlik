import { createApiResponse, createApiError, handleOptionsCors, generateTraceId } from './_utils.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const cf = request.cf || {};

  // Never disclose internal VDS IP addresses or private worker URLs!
  return createApiResponse(
    {
      success: true,
      status: 'healthy',
      edge: { colo: cf.colo || 'GLOBAL' },
      storage: env?.LEADS_KV ? 'connected' : 'unconfigured',
      timestamp: new Date().toISOString(),
    },
    200,
    origin,
    generateTraceId('hlth'),
    { 'Cache-Control': 'no-store' },
  );
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, HEAD, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'GET' || m === 'HEAD') return onRequestGet(context);
  if (m === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
