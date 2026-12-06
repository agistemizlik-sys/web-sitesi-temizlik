import { createApiResponse, createApiError, handleOptionsCors, generateTraceId } from './_utils.js';

export async function onRequestGet(context) {
  const origin = context.request.headers.get('Origin') || '';
  return createApiResponse(
    {
      success: true,
      service: 'RELAXAX Edge API',
      status: 'operational',
      timestamp: new Date().toISOString(),
    },
    200,
    origin,
    generateTraceId('sts'),
    { 'Cache-Control': 'no-store' },
  );
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, OPTIONS');
}

export async function onRequest(context) {
  const m = context.request.method;
  if (m === 'GET') return onRequestGet(context);
  if (m === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
