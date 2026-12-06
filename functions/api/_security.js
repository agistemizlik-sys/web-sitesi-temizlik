/**
 * RELAXAX Security & Anti-Injection Guard
 * Tuned to block genuine SQLi/XSS/RCE/SSRF payloads WITHOUT false-positive
 * bans on legitimate addresses (e.g. "Daire #4") or natural text ("sleep", "update").
 */

const SQLI_PATTERNS = [
  /(\bunion\s+(all\s+)?select\b)/i,
  /(\bselect\b[\s\S]{1,60}\bfrom\b)/i,
  /(\binsert\s+into\b|\bdelete\s+from\b|\bdrop\s+(table|database)\b|\btruncate\s+table\b)/i,
  /(\b(into\s+(outfile|dumpfile)|load_file\s*\(|information_schema|pg_sleep\s*\(|waitfor\s+delay|benchmark\s*\()\b)/i,
  /(['"])\s*(or|and)\s*['"]?\d+['"]?\s*=\s*['"]?\d+/i,
  /(\b(or|and)\b\s+1\s*=\s*1\b)/i,
  /(\b(or|and)\b\s+true\s*=\s*true\b)/i,
  /(\/\*[\s\S]*?\*\/)/,
  /(\$where|\$regex|\$ne|\$gt|\$gte|\$lt|\$lte|\$expr)/i,
];

const PROMPT_INJECTION_PATTERNS = [
  /(ignore|disregard|forget|override)\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules|commands)/i,
  /(\b(system\s*prompt|system\s*directive|developer\s*mode|jailbreak|DAN\s*mode)\b)/i,
  /(you\s+are\s+now|act\s+as\s+an?\s+unrestricted|bypass\s+(safety|content)\s+filters)/i,
  /(\[SYSTEM\]|\[INST\]|<\|im_start\|>|<\|im_end\|>|<<SYS>>)/i,
];

// Note: NO /g flag on .test() regexes (prevents lastIndex alternating false negatives!)
const XSS_PATTERNS = [
  /<script\b[^>]*>[\s\S]*?<\/script>/i,
  /<script\b/i,
  /javascript\s*:/i,
  /data\s*:\s*text\/html/i,
  /\bon(load|error|click|mouseover|mouseenter|focus|blur|change|submit)\s*=/i,
  /\b(eval|alert|prompt|confirm)\s*\(/i,
  /document\s*\.\s*(cookie|location|domain|write)/i,
];

const PATH_TRAVERSAL_PATTERNS = [
  /(\.\.\/|\.\.\\)/,
  /(\/etc\/(passwd|shadow|hosts|group)|\/proc\/self|\/var\/log)/i,
  /(c:\\windows|boot\.ini|win\.ini)/i,
];

const RCE_PATTERNS = [
  /(\b(powershell|cmd\.exe|\/bin\/sh|\/bin\/bash|nc\s+-e|netcat|whoami)\b)/i,
  /(\||\;|\`|\$\()\s*(rm\s+-rf|del\s+\/f|shutdown|kill|reboot)/i,
];

const SSRF_PATTERNS = [
  /(169\.254\.169\.254|metadata\.google\.internal|127\.0\.0\.1|0\.0\.0\.0)/i,
  /(file:\/\/|gopher:\/\/|dict:\/\/|ldap:\/\/|tftp:\/\/)/i,
];

function matchAny(patterns, value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'object') {
    return Object.values(value).some((v) => matchAny(patterns, v));
  }
  const str = String(value).trim();
  if (!str) return false;
  return patterns.some((regex) => regex.test(str));
}

export const hasSqlInjection = (v) => matchAny(SQLI_PATTERNS, v);
export const hasPromptInjection = (v) => matchAny(PROMPT_INJECTION_PATTERNS, v);
export const hasXss = (v) => matchAny(XSS_PATTERNS, v);
export const hasPathTraversal = (v) => matchAny(PATH_TRAVERSAL_PATTERNS, v);
export const hasCommandInjection = (v) => matchAny(RCE_PATTERNS, v);
export const hasSsrf = (v) => matchAny(SSRF_PATTERNS, v);

export function scanAllPayloadThreats(obj) {
  if (!obj || typeof obj !== 'object') return { isMalicious: false };
  for (const key of Object.keys(obj)) {
    if (hasSqlInjection(key)) return { isMalicious: true, attackType: 'SQL Injection (Key)', snippet: key };
    if (hasXss(key)) return { isMalicious: true, attackType: 'XSS Vector (Key)', snippet: key };
    if (hasPathTraversal(key)) return { isMalicious: true, attackType: 'Path Traversal (Key)', snippet: key };

    const val = obj[key];
    if (typeof val === 'string') {
      if (hasSqlInjection(val)) return { isMalicious: true, attackType: 'SQL Injection', snippet: val };
      if (hasPromptInjection(val)) return { isMalicious: true, attackType: 'Prompt Injection', snippet: val };
      if (hasXss(val)) return { isMalicious: true, attackType: 'XSS Vector', snippet: val };
      if (hasPathTraversal(val)) return { isMalicious: true, attackType: 'Path Traversal', snippet: val };
      if (hasCommandInjection(val)) return { isMalicious: true, attackType: 'Command Injection', snippet: val };
      if (hasSsrf(val)) return { isMalicious: true, attackType: 'SSRF Probe', snippet: val };
    } else if (typeof val === 'object' && val !== null) {
      const nested = scanAllPayloadThreats(val);
      if (nested.isMalicious) return nested;
    }
  }
  return { isMalicious: false };
}

export function scanPayloadForInjection(obj) {
  return scanAllPayloadThreats(obj).isMalicious;
}

export function sanitizeSafeString(str, maxLen = 300) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/<[^>]*>?/gm, '')
    .replace(/\/\*|\*\//g, '')
    .trim()
    .substring(0, maxLen);
}

export function sanitizeKey(key) {
  if (typeof key !== 'string') return '';
  return key.replace(/[^a-zA-Z0-9_\-\.]/g, '').substring(0, 80);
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

export function maskErrorMessage() {
  return 'İşlem sırasında bir hata oluştu. Lütfen tekrar deneyiniz.';
}

export function getTrustedClientIp(request) {
  if (!request || !request.headers) return '127.0.0.1';
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp && typeof cfIp === 'string') {
    return cfIp.trim().substring(0, 45);
  }
  return 'unknown';
}

export function validateSafeNumber(val, min = 0, max = 1000000, defaultVal = 0) {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(min, Math.min(max, Math.round(val)));
  }
  const parsed = Number(val);
  if (Number.isFinite(parsed)) {
    return Math.max(min, Math.min(max, Math.round(parsed)));
  }
  return defaultVal;
}

export function validateSafeEmail(email) {
  if (typeof email !== 'string') return false;
  const clean = email.trim().substring(0, 120);
  if (clean.length < 5 || !clean.includes('@') || !clean.includes('.')) return false;
  return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/.test(clean);
}

export async function executeCyberLoopSentinel(env, request, payload, waitUntil) {
  const clientIp = getTrustedClientIp(request);
  const traceId = `RLX-SEC-${Date.now().toString(36).toUpperCase()}`;

  if (env?.LEADS_KV) {
    try {
      const isBlacklisted = await env.LEADS_KV.get(`sec_blacklist:${clientIp.replace(/[^a-zA-Z0-9]/g, '_')}`);
      if (isBlacklisted) {
        return {
          blocked: true,
          response: new Response(
            JSON.stringify({
              success: false,
              error: 'Access temporarily restricted due to repeated security violations.',
              traceId,
            }),
            {
              status: 403,
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
            },
          ),
        };
      }
    } catch {
      // Non-fatal KV fallback
    }
  }

  const threat = scanAllPayloadThreats(payload);
  if (!threat.isMalicious) {
    return { blocked: false, traceId };
  }

  if (env?.LEADS_KV) {
    try {
      const safeIp = clientIp.replace(/[^a-zA-Z0-9]/g, '_');
      const strikeKey = `sec_strike:${safeIp}`;
      const existing = await env.LEADS_KV.get(strikeKey);
      const strikeCount = (parseInt(existing, 10) || 0) + 1;
      await env.LEADS_KV.put(strikeKey, String(strikeCount), { expirationTtl: 3600 });

      if (strikeCount >= 5) {
        await env.LEADS_KV.put(
          `sec_blacklist:${safeIp}`,
          JSON.stringify({ clientIp, reason: threat.attackType, quarantinedAt: new Date().toISOString() }),
          { expirationTtl: 86400 },
        );
      }

      const logPromise = env.LEADS_KV.put(
        `sec_threat:${Date.now()}:${safeIp}`,
        JSON.stringify({ traceId, attackType: threat.attackType, clientIp, timestamp: new Date().toISOString() }),
        { expirationTtl: 7 * 86400 },
      ).catch(() => {});
      if (waitUntil) waitUntil(logPromise);
      else await logPromise;
    } catch {
      // Non-fatal
    }
  }

  return {
    blocked: true,
    response: new Response(
      JSON.stringify({
        success: false,
        error: 'Geçersiz veya güvenlik politikasına aykırı içerik tespit edildi.',
        traceId,
      }),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'X-RELAXAX-Trace-ID': traceId,
        },
      },
    ),
  };
}

export async function dispatchSecurityTrapAlert(env, request, attackType, payloadSnippet, waitUntil) {
  if (!env?.LEADS_KV) return;
  const clientIp = getTrustedClientIp(request);
  const key = `sec_threat:${Date.now()}:${clientIp.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const p = env.LEADS_KV.put(
    key,
    JSON.stringify({
      timestamp: new Date().toISOString(),
      attackType,
      clientIp,
      snippet: String(payloadSnippet || '').substring(0, 150),
    }),
    { expirationTtl: 7 * 86400 },
  ).catch(() => {});
  if (waitUntil) waitUntil(p);
  else await p;
}

export function createSecurityTrapResponse(traceId, attackType = 'Invalid Input') {
  return new Response(
    JSON.stringify({
      success: false,
      error: `Security Alert: ${attackType}`,
      traceId,
    }),
    {
      status: 400,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'X-RELAXAX-Trace-ID': traceId,
      },
    },
  );
}

export function validateCsrfHeader(request) {
  if (!request || !request.headers) return false;
  const token = request.headers.get('X-RELAXAX-CSRF-Token') || request.headers.get('x-csrf-token');
  return typeof token === 'string' && token.startsWith('rlx_csrf_') && token.length >= 24;
}

const VULN_SCANNER_BOT_RE = /(\b(sqlmap|nikto|acunetix|dirbuster|gobuster|masscan|zgrab|nmap|censys|shodan|wpscan|hydra|burpcollaborator|openvas|nessus)\b)/i;

export function isVulnScanner(request) {
  if (!request || !request.headers) return false;
  const ua = request.headers.get('User-Agent') || '';
  return VULN_SCANNER_BOT_RE.test(ua);
}

export async function executeRateLimitGuard(env, request, maxRequests = 40, windowSecs = 60) {
  if (!env?.LEADS_KV) return { allowed: true };
  const clientIp = getTrustedClientIp(request);
  const key = `ratelimit:${clientIp.replace(/[^a-zA-Z0-9]/g, '_')}`;
  try {
    const raw = await env.LEADS_KV.get(key);
    const current = parseInt(raw, 10) || 0;
    if (current >= maxRequests) {
      return {
        allowed: false,
        response: new Response(
          JSON.stringify({ success: false, error: 'Too many requests. Please try again shortly.' }),
          {
            status: 429,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Retry-After': String(windowSecs),
            },
          },
        ),
      };
    }
    await env.LEADS_KV.put(key, String(current + 1), { expirationTtl: windowSecs });
    return { allowed: true, remaining: maxRequests - current - 1 };
  } catch {
    return { allowed: true };
  }
}

export function applyEnterpriseSecurityHeaders(response) {
  const res = new Response(response.body, response);
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'SAMEORIGIN');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(self), payment=()');
  res.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  return res;
}
