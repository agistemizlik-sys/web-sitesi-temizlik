const ALLOWED_EXACT_HOSTS = new Set([
  'relaxax.com',
  'www.relaxax.com',
  'panel.relaxax.com',
  'acleanserwis.com',
  'www.acleanserwis.com',
  'web-temizlik-sitesi.pages.dev',
  'localhost',
  '127.0.0.1',
]);

const POLAND_DISTRICTS = new Set([
  'warszawa', 'warsaw', 'varsova', 'varşova',
  'srodmiescie', 'śródmieście', 'mokotow', 'mokotów', 'wola', 'wilanow', 'wilanów',
  'ursynow', 'ursynów', 'zoliborz', 'żoliborz', 'ochota', 'praga', 'praga-poludnie',
  'praga-południe', 'praga-polnoc', 'praga-północ', 'bielany', 'bemowo', 'bialoleka',
  'białołęka', 'targowek', 'targówek', 'wlochy', 'włochy', 'wawer', 'piaseczno',
  'ursus', 'rembertow', 'rembertów', 'wesola', 'wesoła', 'krakow', 'kraków',
  'gdansk', 'gdańsk', 'wroclaw', 'wrocław', 'poznan', 'poznań',
]);

export function isPolandLocation(cityOrDistrict = '') {
  const norm = String(cityOrDistrict || '').trim().toLowerCase();
  if (!norm) return false;
  if (norm.includes('warsz') || norm.includes('warsaw') || norm.includes('poland') || norm.includes('polska')) {
    return true;
  }
  return POLAND_DISTRICTS.has(norm);
}

export function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_EXACT_HOSTS.has(host)) return true;
    if (host.endsWith('.relaxax.com') || host.endsWith('.web-temizlik-sitesi.pages.dev')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function getCorsHeaders(origin, methods = 'GET, POST, PATCH, PUT, DELETE, OPTIONS, HEAD') {
  const allowed = isAllowedOrigin(origin) ? origin : 'https://relaxax.com';

  return {
    'Access-Control-Allow-Origin': allowed,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, X-RELAXAX-Signature, X-RELAXAX-CSRF-Token, X-RELAXAX-Trace-ID, X-Client-Timestamp, X-Requested-With, X-Admin-Secret',
    'Access-Control-Max-Age': '86400',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
}

export function handleOptionsCors(request, methods = 'GET, POST, PATCH, PUT, DELETE, OPTIONS, HEAD') {
  const origin = request?.headers?.get('Origin') || '';
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(origin, methods),
  });
}

export function generateTraceId(prefix = 'rlx') {
  const rand = crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createApiResponse(data, status = 200, origin = '', traceId = null, extraHeaders = {}) {
  const cors = getCorsHeaders(origin);
  const tId = traceId || generateTraceId();

  const responseBody =
    typeof data === 'object' && data !== null
      ? { traceId: tId, ...data }
      : { success: true, data, traceId: tId };

  return new Response(JSON.stringify(responseBody), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-RELAXAX-Trace-ID': tId,
      ...cors,
      ...extraHeaders,
    },
  });
}

export function createApiError(errorMsg, status = 400, traceId = null, details = null, origin = '') {
  const cors = getCorsHeaders(origin);
  const tId = traceId || generateTraceId('err');

  const body = {
    success: false,
    error: errorMsg || 'An error occurred',
    traceId: tId,
  };

  if (details) body.details = details;

  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-RELAXAX-Trace-ID': tId,
      ...cors,
    },
  });
}

export function deepSanitizeObject(val, depth = 0) {
  if (depth > 10 || val === null || typeof val !== 'object') {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map((item) => deepSanitizeObject(item, depth + 1));
  }
  const clean = Object.create(null);
  for (const [key, value] of Object.entries(val)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    clean[key] = deepSanitizeObject(value, depth + 1);
  }
  return { ...clean };
}

export function logBackendEvent(level = 'info', moduleName = 'CORE', message = '', metadata = {}) {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level: level.toUpperCase(),
    module: moduleName,
    message,
    ...metadata,
  };
  const line = `[${logEntry.level}] [${moduleName}] ${message} ${Object.keys(metadata).length ? JSON.stringify(metadata) : ''}`.trim();
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
  return logEntry;
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: options.signal || controller.signal,
    });
    clearTimeout(timeoutId);
    return res;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

export async function parseAndValidateJson(request, maxBytes = 15000) {
  try {
    const raw = await request.text();
    if (raw.length > maxBytes) {
      return { error: 'Payload too large', status: 413 };
    }
    if (!raw.trim()) {
      return { data: {} };
    }

    const parsed = JSON.parse(raw);
    const sanitized = deepSanitizeObject(parsed);
    return { data: sanitized || {} };
  } catch {
    return { error: 'Invalid JSON body format', status: 400 };
  }
}

export function sanitizeString(str, maxLen = 500) {
  if (typeof str !== 'string') return '';
  return str.replace(/<[^>]*>?/gm, '').trim().substring(0, maxLen);
}

export function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function sanitizeEmail(email) {
  if (typeof email !== 'string') return '';
  const clean = email.toLowerCase().trim().substring(0, 150);
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(clean) ? clean : '';
}

export function sanitizePhone(rawPhone, city = '') {
  if (!rawPhone) return '';
  let digits = String(rawPhone).replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  digits = digits.replace(/^0+/, '');
  const isPolish = isPolandLocation(city);
  if (isPolish && !digits.startsWith('48') && digits.length === 9) {
    return '+48' + digits;
  }
  if (!digits.startsWith('90') && digits.length === 10) {
    return '+90' + digits;
  }
  return digits ? '+' + digits : '';
}

export function parseLocalizedNumber(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string') return 0;
  let s = raw.replace(/[^\d.,-]/g, '').trim();
  if (!s) return 0;
  // Handle Turkish/European format like "2.450,00" -> "2450.00"
  if (s.includes('.') && s.includes(',')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function parseSafeDate(dateStr) {
  const hasProvided = Boolean(dateStr && typeof dateStr === 'string' && dateStr.trim());
  if (!hasProvided) {
    const now = new Date();
    return {
      provided: false,
      dateObj: now,
      dateString: now.toISOString().split('T')[0],
      isPast: false,
      isToday: true,
      isValid: true,
    };
  }

  const cleanStr = dateStr.trim().substring(0, 10);
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const parsed = new Date(cleanStr);

  if (!dateRegex.test(cleanStr) || isNaN(parsed.getTime())) {
    const now = new Date();
    return {
      provided: true,
      dateObj: now,
      dateString: now.toISOString().split('T')[0],
      isPast: false,
      isToday: true,
      isValid: false,
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const targetDate = new Date(parsed);
  targetDate.setHours(0, 0, 0, 0);

  return {
    provided: true,
    dateObj: parsed,
    dateString: cleanStr,
    isPast: targetDate.getTime() < today.getTime(),
    isToday: targetDate.getTime() === today.getTime(),
    isValid: true,
  };
}

export async function generateHmacSignature(secret, message) {
  if (!secret || !message) return '';
  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const msgData = encoder.encode(typeof message === 'string' ? message : JSON.stringify(message));
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const signature = await crypto.subtle.sign('HMAC', cryptoKey, msgData);
    return Array.from(new Uint8Array(signature))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return '';
  }
}

export function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

export function validateSafeNumber(val, min = 0, max = 1000000, defaultVal = 0) {
  const num = typeof val === 'number' ? val : parseLocalizedNumber(val);
  if (Number.isFinite(num)) {
    return Math.max(min, Math.min(max, Math.round(num)));
  }
  return defaultVal;
}

export function validateCsrfHeader(request) {
  if (!request || !request.headers) return false;
  const token = request.headers.get('X-RELAXAX-CSRF-Token') || request.headers.get('x-csrf-token');
  if (!token || typeof token !== 'string') return false;
  return token.startsWith('rlx_csrf_') && token.length >= 24;
}
