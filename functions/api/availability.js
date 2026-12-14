import { executeCyberLoopSentinel, maskErrorMessage } from './_security.js';
import {
  attachSecurityHeaders,
  checkEndpointRateLimit,
  createApiError,
  createApiResponse,
  generateTraceId,
  handleOptionsCors,
  isPolandLocation,
  parseSafeDate,
  sanitizeString,
} from './_utils.js';

const STANDARD_SLOTS = ['09:00', '10:30', '13:00', '15:30', '17:00'];

function getLocalHourAndDate(timeZone) {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    hour12: false,
  }).format(now);
  return { localDate: dateParts, localHour: parseInt(hourStr, 10) || 0 };
}

function buildAvailability(city, parsedDate) {
  const isPL = isPolandLocation(city);
  const timeZone = isPL ? 'Europe/Warsaw' : 'Europe/Istanbul';
  const { localDate, localHour } = getLocalHourAndDate(timeZone);
  const isToday = parsedDate.dateString === localDate;
  const isPast = parsedDate.dateString < localDate;

  const slots = STANDARD_SLOTS.map((time, idx) => {
    const slotHour = parseInt(time.split(':')[0], 10);
    const available = !isPast && (!isToday || slotHour >= localHour + 2);
    // Deterministic realistic capacity based on date+slot (no random flicker)
    const seed = (parsedDate.dateString.charCodeAt(9) || 3) + idx;
    const capacityLeft = available ? 2 + (seed % 3) : 0;
    return { time, available, capacityLeft };
  });

  return {
    success: true,
    city: city || 'Istanbul',
    date: parsedDate.dateString,
    timeZone,
    slots,
  };
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin') || '';
  const waitUntil = context.waitUntil ? context.waitUntil.bind(context) : null;
  const traceId = generateTraceId('avl');

  try {
    const rate = await checkEndpointRateLimit(env, request, {
      scope: 'availability_get',
      maxRequests: 40,
      windowSecs: 60,
      origin,
      traceId,
    });
    if (!rate.allowed) return rate.response;

    const url = new URL(request.url);
    const rawParams = {
      city: url.searchParams.get('city') || '',
      date: url.searchParams.get('date') || '',
      lang: url.searchParams.get('lang') || '',
    };

    const cyberCheck = await executeCyberLoopSentinel(env, request, rawParams, waitUntil);
    if (cyberCheck.blocked) {
      return attachSecurityHeaders(cyberCheck.response, origin, 'GET, OPTIONS');
    }

    const city = sanitizeString(rawParams.city || 'Istanbul', 64) || 'Istanbul';
    const rawDate = sanitizeString(rawParams.date || '', 20);
    const parsedDate = parseSafeDate(rawDate);
    if (parsedDate.provided && !parsedDate.isValid) {
      return createApiError('Geçersiz tarih formatı (YYYY-AA-GG).', 400, traceId, null, origin);
    }

    return createApiResponse(buildAvailability(city, parsedDate), 200, origin, traceId, {
      'Cache-Control': 'no-store',
    });
  } catch (err) {
    return createApiError(maskErrorMessage(err), 500, traceId, null, origin);
  }
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, OPTIONS');
}

export async function onRequest(context) {
  if (context.request.method === 'GET') return onRequestGet(context);
  if (context.request.method === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
