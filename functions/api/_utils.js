import { getTrustedClientIp } from './_security.js';

const PAGES_PREVIEW_HOST_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.web-temizlik-sitesi\.pages\.dev$/;
const ALLOWED_FETCH_SITES = new Set(['same-origin', 'same-site', 'none']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const HONEYPOT_KEYS = new Set(['company_website_url', '_hp', 'website_hp']);
const MAX_DEFAULT_JSON_BYTES = 32768;

const MEMORY_RATE_LIMITS = new Map();
const MAX_MEMORY_RATE_KEYS = 4000;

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

/**
 * Strict origin allowlist validation.
 * Allows ONLY:
 * - https://relaxax.com
 * - https://www.relaxax.com
 * - https://web-temizlik-sitesi.pages.dev
 * - https://<sub>.web-temizlik-sitesi.pages.dev
 * - http://localhost[:<port>]
 * - http://127.0.0.1[:<port>]
 */
export function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  const trimmed = origin.trim();
  if (!trimmed || trimmed === 'null' || trimmed.length > 256) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return false;
    if (parsed.origin !== trimmed) return false;
    const host = parsed.hostname.toLowerCase();
    const proto = parsed.protocol;

    if (proto === 'http:' && (host === 'localhost' || host === '127.0.0.1')) {
      return true;
    }
    if (proto === 'https:') {
      if (host === 'relaxax.com' || host === 'www.relaxax.com') return true;
      if (host === 'web-temizlik-sitesi.pages.dev' || PAGES_PREVIEW_HOST_RE.test(host)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function getCorsHeaders(origin, methods = 'GET, POST, PATCH, PUT, DELETE, OPTIONS, HEAD') {
  const headers = {
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, x-api-key, X-RLX-Client, X-RLX-TS, X-RELAXAX-Signature, X-RELAXAX-Timestamp, X-RELAXAX-CSRF-Token, X-RELAXAX-Trace-ID, X-Client-Timestamp, X-Requested-With, X-Admin-Secret',
    'Access-Control-Max-Age': '86400',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': 'no-store',
  };

  if (isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin.trim();
  }

  return headers;
}

export function handleOptionsCors(request, methods = 'GET, POST, PATCH, PUT, DELETE, OPTIONS, HEAD') {
  const origin = request?.headers?.get('Origin') || '';
  if (origin && !isAllowedOrigin(origin)) {
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Origin not allowed.',
      }),
      {
        status: 403,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Vary': 'Origin',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Cache-Control': 'no-store',
        },
      },
    );
  }
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(origin, methods),
  });
}

/**
 * Enforces Origin allowlist, Fetch-Metadata Sec-Fetch-Site anti-CSRF protection,
 * Referer fallback check, Content-Type: application/json, and Content-Length cap
 * on state-changing HTTP mutations (POST, PUT, PATCH, DELETE).
 */
export function validateMutationSecurity(request, { requireJson = true, maxBytes = MAX_DEFAULT_JSON_BYTES } = {}) {
  const method = (request?.method || '').toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return { ok: true };
  }

  const originHeader = request.headers.get('Origin');
  if (originHeader !== null) {
    if (!isAllowedOrigin(originHeader)) {
      return { ok: false, status: 403, error: 'Cross-origin request forbidden.' };
    }
  }

  const fetchSite = (request.headers.get('Sec-Fetch-Site') || '').trim().toLowerCase();
  if (fetchSite && !ALLOWED_FETCH_SITES.has(fetchSite)) {
    return { ok: false, status: 403, error: 'Cross-site request forbidden.' };
  }

  if (originHeader === null) {
    const referer = (request.headers.get('Referer') || '').trim();
    if (referer) {
      try {
        const refOrigin = new URL(referer).origin;
        if (!isAllowedOrigin(refOrigin)) {
          return { ok: false, status: 403, error: 'Cross-site referer forbidden.' };
        }
      } catch {
        return { ok: false, status: 403, error: 'Invalid referer header.' };
      }
    }
  }

  if (requireJson) {
    const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
    const mime = contentType.split(';')[0].trim();
    if (mime !== 'application/json') {
      return { ok: false, status: 415, error: 'Content-Type must be application/json.' };
    }
  }

  const limit = Math.min(MAX_DEFAULT_JSON_BYTES, Math.max(256, Number(maxBytes) || MAX_DEFAULT_JSON_BYTES));
  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null) {
    const bytes = Number(contentLength);
    if (Number.isFinite(bytes) && bytes > limit) {
      return { ok: false, status: 413, error: 'Payload too large.' };
    }
  }

  return { ok: true };
}

export function attachSecurityHeaders(response, origin = '', methods = 'GET, POST, OPTIONS') {
  const res = new Response(response.body, response);
  const cors = getCorsHeaders(origin, methods);
  for (const [k, v] of Object.entries(cors)) {
    if (!res.headers.has(k)) {
      res.headers.set(k, v);
    }
  }
  res.headers.set('Vary', 'Origin');
  return res;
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

export function createApiError(errorMsg, status = 400, traceId = null, details = null, origin = '', extraHeaders = {}) {
  const cors = getCorsHeaders(origin);
  const tId = traceId || generateTraceId('err');

  const body = {
    success: false,
    error: errorMsg || 'An error occurred',
    traceId: tId,
  };

  if (typeof details === 'string' && details.trim()) {
    body.details = sanitizeString(details, 200);
  }

  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-RELAXAX-Trace-ID': tId,
      ...cors,
      ...extraHeaders,
    },
  });
}

export function deepSanitizeObject(val, depth = 0) {
  if (depth > 8 || val === null || typeof val !== 'object') {
    return val;
  }
  if (Array.isArray(val)) {
    return val.slice(0, 200).map((item) => deepSanitizeObject(item, depth + 1));
  }
  const clean = Object.create(null);
  for (const [key, value] of Object.entries(val)) {
    if (FORBIDDEN_KEYS.has(key) || HONEYPOT_KEYS.has(key)) {
      continue;
    }
    clean[key] = deepSanitizeObject(value, depth + 1);
  }
  return { ...clean };
}

function inspectAndCleanJson(val, depth = 0) {
  if (depth > 8) {
    return { error: 'Payload nesting depth exceeded.', status: 400 };
  }
  if (val === null || typeof val !== 'object') {
    return { value: val };
  }
  if (Array.isArray(val)) {
    if (val.length > 200) {
      return { error: 'Payload array exceeds maximum length.', status: 400 };
    }
    const cleaned = [];
    for (let i = 0; i < val.length; i++) {
      const itemRes = inspectAndCleanJson(val[i], depth + 1);
      if (itemRes.error) return itemRes;
      cleaned.push(itemRes.value);
    }
    return { value: cleaned };
  }

  const keys = Object.keys(val);
  if (keys.length > 100) {
    return { error: 'Payload has too many fields.', status: 400 };
  }

  const clean = Object.create(null);
  for (const key of keys) {
    if (FORBIDDEN_KEYS.has(key)) {
      return { error: 'Forbidden property key detected.', status: 400 };
    }
    const rawVal = val[key];
    if (HONEYPOT_KEYS.has(key)) {
      const triggered =
        typeof rawVal === 'string'
          ? rawVal.length > 0
          : rawVal !== null && rawVal !== undefined && rawVal !== false;
      if (triggered) {
        return { error: 'Automated submission rejected.', status: 403 };
      }
      continue;
    }
    const childRes = inspectAndCleanJson(rawVal, depth + 1);
    if (childRes.error) return childRes;
    clean[key] = childRes.value;
  }

  return { value: { ...clean } };
}

/**
 * Parses and validates already-read JSON text (useful for HMAC webhook endpoints).
 * Rejects oversized text (> maxBytes UTF-8 bytes), invalid JSON, non-objects,
 * prototype pollution keys (__proto__, constructor, prototype), and populated honeypot fields.
 */
export function parseSafeJsonText(raw, maxBytes = MAX_DEFAULT_JSON_BYTES, { allowEmpty = false } = {}) {
  const limit = Math.min(MAX_DEFAULT_JSON_BYTES, Math.max(256, Number(maxBytes) || MAX_DEFAULT_JSON_BYTES));
  if (typeof raw !== 'string') {
    return { error: 'Invalid request body.', status: 400 };
  }

  const byteLen = new TextEncoder().encode(raw).byteLength;
  if (byteLen > limit) {
    return { error: 'Payload too large.', status: 413 };
  }

  if (!raw.trim()) {
    if (allowEmpty) return { data: {} };
    return { error: 'Invalid JSON body format.', status: 400 };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: 'Invalid JSON body format.', status: 400 };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { error: 'JSON body must be an object.', status: 400 };
  }

  const inspected = inspectAndCleanJson(parsed, 0);
  if (inspected.error) {
    return { error: inspected.error, status: inspected.status || 400 };
  }

  return { data: inspected.value };
}

/**
 * Shared hardened JSON body parser:
 * - Enforces byte limit (default 32 KB -> 413)
 * - Rejects invalid/non-object JSON (-> 400)
 * - Rejects prototype pollution keys (__proto__, constructor, prototype) recursively (-> 400)
 * - Rejects any non-empty honeypot field (company_website_url, _hp, website_hp) (-> 403)
 */
export async function parseSafeJsonBody(request, maxBytes = MAX_DEFAULT_JSON_BYTES, { allowEmpty = false } = {}) {
  const limit = Math.min(MAX_DEFAULT_JSON_BYTES, Math.max(256, Number(maxBytes) || MAX_DEFAULT_JSON_BYTES));

  const contentLength = request?.headers?.get('Content-Length');
  if (contentLength !== null && contentLength !== undefined) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > limit) {
      return { error: 'Payload too large.', status: 413 };
    }
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return { error: 'Unable to read request body.', status: 400 };
  }

  return parseSafeJsonText(raw, limit, { allowEmpty });
}

/**
 * Backwards-compatible alias used by leads.js; inherits full prototype-pollution,
 * honeypot, and UTF-8 byte-size protection.
 */
export async function parseAndValidateJson(request, maxBytes = 15000) {
  return parseSafeJsonBody(request, maxBytes, { allowEmpty: true });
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

export function sanitizeString(str, maxLen = 500, { multiline = false } = {}) {
  if (typeof str !== 'string') return '';
  let clean = str
    .replace(
      multiline
        ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g
        : /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g,
      ' ',
    )
    .replace(/<[^>]*>?/gm, '')
    .replace(/[<>]/g, '');

  if (multiline) {
    clean = clean.replace(/\r\n?/g, '\n').replace(/[ \t]{2,}/g, ' ');
  } else {
    clean = clean.replace(/\s+/g, ' ');
  }
  return clean.trim().substring(0, maxLen);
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
  const clean = email.replace(/[\u0000-\u001F\u007F\s]/g, '').toLowerCase().substring(0, 150);
  if (clean.length < 5 || clean.length > 150 || clean.includes('..')) return '';
  const emailRegex = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}$/;
  return emailRegex.test(clean) ? clean : '';
}

export function sanitizePhone(rawPhone, city = '') {
  if (typeof rawPhone !== 'string' && typeof rawPhone !== 'number') return '';
  const str = String(rawPhone).trim();
  if (!str || str.length > 32) return '';
  let digits = str.replace(/[^\d+]/g, '');
  if (digits.indexOf('+', 1) !== -1) return '';
  if (digits.startsWith('+')) {
    const numOnly = digits.slice(1);
    if (numOnly.length < 9 || numOnly.length > 15) return '';
    return '+' + numOnly;
  }
  digits = digits.replace(/^0+/, '');
  const isPolish = isPolandLocation(city);
  if (isPolish && !digits.startsWith('48') && digits.length === 9) {
    return '+48' + digits;
  }
  if (!digits.startsWith('90') && digits.length === 10) {
    return '+90' + digits;
  }
  if (digits.length < 9 || digits.length > 15) return '';
  return '+' + digits;
}

export function maskPhone(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (digits.length < 6) return '';
  return `${digits.slice(0, 4)}****${digits.slice(-2)}`;
}

export function maskEmail(email) {
  const clean = sanitizeEmail(email);
  if (!clean) return '';
  const [local, domain] = clean.split('@');
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export function maskAddress(address) {
  const clean = sanitizeString(address || '', 300);
  if (!clean) return '';
  return `${clean.slice(0, Math.min(6, clean.length))}***`;
}

export function parseLocalizedNumber(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string') return 0;
  let s = raw.replace(/[^\d.,-]/g, '').trim();
  if (!s) return 0;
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
  const parsed = new Date(`${cleanStr}T00:00:00Z`);

  if (!dateRegex.test(cleanStr) || isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== cleanStr) {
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

export async function sha256Hex(value) {
  const bytes = new TextEncoder().encode(String(value || ''));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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

/**
 * Constant-time secret check using SHA-256 fixed-length digests so even
 * secret length differences cannot leak via timing.
 */
export async function verifySecretConstantTime(provided, expected, compareFn = timingSafeEqual) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const p = provided.trim();
  const e = expected.trim();
  if (!p || !e) return false;
  const [pHash, eHash] = await Promise.all([sha256Hex(p), sha256Hex(e)]);
  return compareFn(pHash, eHash);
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

function pruneMemoryRateLimits(now) {
  if (MEMORY_RATE_LIMITS.size <= MAX_MEMORY_RATE_KEYS) return;
  for (const [k, entry] of MEMORY_RATE_LIMITS.entries()) {
    if (now >= entry.resetAt) {
      MEMORY_RATE_LIMITS.delete(k);
    }
  }
  if (MEMORY_RATE_LIMITS.size > MAX_MEMORY_RATE_KEYS) {
    const excess = MEMORY_RATE_LIMITS.size - MAX_MEMORY_RATE_KEYS;
    let i = 0;
    for (const k of MEMORY_RATE_LIMITS.keys()) {
      MEMORY_RATE_LIMITS.delete(k);
      if (++i >= excess) break;
    }
  }
}

/**
 * Dual-layer (isolate in-memory + KV-backed) scoped rate limiter.
 * Works deterministically even when LEADS_KV is absent (e.g. local dev / preview).
 */
export async function checkEndpointRateLimit(
  env,
  request,
  { scope = 'api', maxRequests = 30, windowSecs = 60, identifier = '', origin = '', traceId = null } = {},
) {
  const now = Date.now();
  const windowMs = Math.max(1000, windowSecs * 1000);
  const clientIp = getTrustedClientIp(request);
  const safeScope = String(scope).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
  const safeIp = String(clientIp || 'unknown').replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 64);
  const idPart = identifier ? `:${(await sha256Hex(identifier)).slice(0, 16)}` : '';
  const memKey = `rl:${safeScope}:${safeIp}${idPart}`;

  // 1. Fast isolate-local window check
  pruneMemoryRateLimits(now);
  let memEntry = MEMORY_RATE_LIMITS.get(memKey);
  if (!memEntry || now >= memEntry.resetAt) {
    memEntry = { count: 1, resetAt: now + windowMs };
    MEMORY_RATE_LIMITS.set(memKey, memEntry);
  } else {
    memEntry.count += 1;
    MEMORY_RATE_LIMITS.set(memKey, memEntry);
    if (memEntry.count > maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((memEntry.resetAt - now) / 1000));
      return {
        allowed: false,
        response: createApiError(
          'Çok fazla istek gönderildi. Lütfen kısa bir süre sonra tekrar deneyin.',
          429,
          traceId,
          null,
          origin,
          { 'Retry-After': String(retryAfter) },
        ),
      };
    }
  }

  // 2. Distributed KV counter check when LEADS_KV is bound
  if (env?.LEADS_KV && typeof env.LEADS_KV.get === 'function') {
    try {
      const raw = await env.LEADS_KV.get(memKey);
      const current = parseInt(raw, 10) || 0;
      if (current >= maxRequests) {
        return {
          allowed: false,
          response: createApiError(
            'Çok fazla istek gönderildi. Lütfen kısa bir süre sonra tekrar deneyin.',
            429,
            traceId,
            null,
            origin,
            { 'Retry-After': String(windowSecs) },
          ),
        };
      }
      await env.LEADS_KV.put(memKey, String(current + 1), { expirationTtl: Math.max(60, windowSecs) });
    } catch {
      // Fall back to isolate-local enforcement above
    }
  }

  return { allowed: true };
}
