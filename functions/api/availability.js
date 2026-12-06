import {
  createApiResponse,
  createApiError,
  handleOptionsCors,
  generateTraceId,
  sanitizeString,
  parseSafeDate,
  isPolandLocation,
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

function buildAvailability(city, rawDate) {
  const isPL = isPolandLocation(city);
  const timeZone = isPL ? 'Europe/Warsaw' : 'Europe/Istanbul';
  const parsed = parseSafeDate(rawDate);
  const { localDate, localHour } = getLocalHourAndDate(timeZone);
  const isToday = parsed.dateString === localDate;
  const isPast = parsed.dateString < localDate;

  const slots = STANDARD_SLOTS.map((time, idx) => {
    const slotHour = parseInt(time.split(':')[0], 10);
    const available = !isPast && (!isToday || slotHour >= localHour + 2);
    // Deterministic realistic capacity based on date+slot (no random flicker!)
    const seed = (parsed.dateString.charCodeAt(9) || 3) + idx;
    const capacityLeft = available ? 2 + (seed % 3) : 0;
    return { time, available, capacityLeft };
  });

  return {
    success: true,
    city: city || 'Istanbul',
    date: parsed.dateString,
    timeZone,
    slots,
  };
}

export async function onRequestGet(context) {
  const origin = context.request.headers.get('Origin') || '';
  const url = new URL(context.request.url);
  const city = sanitizeString(url.searchParams.get('city') || 'Istanbul', 64);
  const date = sanitizeString(url.searchParams.get('date') || '', 20);
  return createApiResponse(buildAvailability(city, date), 200, origin, generateTraceId('avl'), {
    'Cache-Control': 'no-store',
  });
}

export async function onRequestOptions(context) {
  return handleOptionsCors(context.request, 'GET, OPTIONS');
}

export async function onRequest(context) {
  if (context.request.method === 'GET') return onRequestGet(context);
  if (context.request.method === 'OPTIONS') return onRequestOptions(context);
  return createApiError('Method not allowed.', 405, null, null, context.request.headers.get('Origin') || '');
}
