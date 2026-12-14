/**
 * RELAXAX Enterprise Edge WAF, Anti-Injection, Rate-Limit & Security Headers Engine
 * Tuned to block genuine SQLi/XSS/SSTI/Prototype-Pollution/Path-Traversal/RCE/SSRF/Prompt-Injection
 * payloads WITHOUT false-positive bans on legitimate Turkish/Polish/German/English addresses or text.
 */

const SQLI_PATTERNS = [
  /(\bunion\s+(all\s+)?select\b)/i,
  /(\bselect\b[\s\S]{1,60}\bfrom\b)/i,
  /(\binsert\s+into\b|\bdelete\s+from\b|\bdrop\s+(table|database|schema)\b|\btruncate\s+table\b|\balter\s+table\b)/i,
  /(\b(into\s+(outfile|dumpfile)|load_file\s*\(|information_schema|pg_sleep\s*\(|sleep\s*\(\s*\d+\s*\)|waitfor\s+delay|benchmark\s*\(|extractvalue\s*\(|updatexml\s*\(|xp_cmdshell|sp_executesql)\b)/i,
  /(['"])\s*(or|and)\s*['"]?\w+['"]?\s*=\s*['"]?\w+/i,
  /(['"])\s*(or|and)\s+\d+\s*=\s*\d+/i,
  /(['"])\s*;\s*(drop|delete|insert|update|alter|exec|execute|union|select)\b/i,
  /(\b(or|and)\b\s+1\s*=\s*1\b)/i,
  /(\b(or|and)\b\s+true\s*=\s*true\b)/i,
  /(['"]\s*--\s*$|;\s*--)/,
  /(\/\*[\s\S]*?\*\/)/,
  /(\$where|\$regex|\$ne|\$gt|\$gte|\$lt|\$lte|\$expr|\$nin)\b/i,
];

const PROMPT_INJECTION_PATTERNS = [
  /(ignore|disregard|forget|override)\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules|commands)/i,
  /(\b(system\s*prompt|system\s*directive|developer\s*mode|jailbreak|DAN\s*mode)\b)/i,
  /(you\s+are\s+now|act\s+as\s+an?\s+unrestricted|bypass\s+(safety|content)\s+filters|pretend\s+you\s+have\s+no\s+restrictions)/i,
  /(reveal|show|print|dump|leak|output)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|initial\s+prompt|secret\s+instructions)/i,
  /(\[SYSTEM\]|\[INST\]|<\|im_start\|>|<\|im_end\|>|<\|system\|>|<\|assistant\|>|<<SYS>>|<\/?system_prompt>|###\s*(SYSTEM|INSTRUCTION))/i,
];

// Note: NO /g flag on .test() regexes (prevents lastIndex alternating false negatives!)
const XSS_PATTERNS = [
  /<script\b[^>]*>[\s\S]*?<\/script>/i,
  /<script\b/i,
  /<\/script>/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
  /<(iframe|object|embed|svg|math|base|form|meta|link)\b[^>]*\b(src|href|data|action|http-equiv|on\w+)\s*=/i,
  /<img\b[^>]*\bon\w+\s*=/i,
  /\bon(load|error|click|dblclick|mouseover|mouseenter|mouseleave|focus|blur|change|submit|input|keydown|keyup|pointerdown|animationstart|toggle)\s*=/i,
  /\b(eval|alert|prompt|confirm|setTimeout|setInterval)\s*\(/i,
  /(document|window)\s*\.\s*(cookie|location|domain|write|writeln|localStorage|sessionStorage)/i,
];

const SSTI_PATTERNS = [
  /\{\{[\s\S]{1,120}\}\}/,
  /\$\{[\s\S]{1,120}\}/,
  /<%[\s\S]{1,120}%>/,
  /#\{[\s\S]{1,120}\}/,
  /\b(__class__|__mro__|__subclasses__|__globals__|__builtins__|__import__|cycler\.__init__|lipsum\.__globals__)\b/,
];

const PROTOTYPE_POLLUTION_KEY_SET = new Set(['__proto__', 'constructor', 'prototype']);

const PROTOTYPE_POLLUTION_PATTERNS = [
  /(?:^|[\s"'\[.?&/])__proto__(?:$|[\s"'\].=&/:])/i,
  /"__proto__"\s*:/i,
  /"constructor"\s*:\s*\{[\s\S]{0,120}"prototype"/i,
  /\bconstructor\s*(?:\.|\[['"])\s*prototype\b/i,
  /\b__proto__\s*(?:\.|\[|=)/i,
  /\bprototype\s*\[['"][^'"]+['"]\]\s*=/i,
];

const PATH_TRAVERSAL_PATTERNS = [
  /(\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e\/|\.\.%2f|%2e%2e%5c|\.\.%5c|%252e%252e)/i,
  /(\/etc\/(passwd|shadow|hosts|group|issue|nginx|apache2)|\/proc\/(self|version|environ)|\/var\/log|\/root\/\.ssh)/i,
  /(c:\\windows|c:\/windows|boot\.ini|win\.ini|system32\\cmd)/i,
];

const RCE_PATTERNS = [
  /(\b(powershell|pwsh|cmd\.exe|\/bin\/sh|\/bin\/bash|\/bin\/zsh|nc\s+-e|ncat|netcat|whoami|uname\s+-a|cat\s+\/etc\/)\b)/i,
  /(\||\;|\`|\$\()\s*(rm\s+-rf|del\s+\/f|shutdown|kill|reboot|chmod|chown|mkfifo|bash\s+-i|sh\s+-i|python\s+-c|perl\s+-e|php\s+-r|curl\s+https?:|wget\s+https?:)/i,
  /\$\{IFS\}/,
];

const SSRF_PATTERNS = [
  /(169\.254\.169\.254|169\.254\.170\.2|metadata\.google\.internal|metadata\.goog|100\.100\.100\.200|fd00:ec2::254|127\.0\.0\.1|0\.0\.0\.0)/i,
  /(file:\/\/|gopher:\/\/|dict:\/\/|ldap:\/\/|ldaps:\/\/|tftp:\/\/|jar:\/\/|php:\/\/|expect:\/\/|phar:\/\/)/i,
  /https?:\/\/(\[::1\]|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})(?::\d+)?(?:\/|$)/i,
];

const SSRF_REMOTE_ONLY_PATTERNS = [
  /(169\.254\.169\.254|169\.254\.170\.2|metadata\.google\.internal|metadata\.goog|100\.100\.100\.200|fd00:ec2::254|0\.0\.0\.0)/i,
  /(file:\/\/|gopher:\/\/|dict:\/\/|ldap:\/\/|ldaps:\/\/|tftp:\/\/|jar:\/\/|php:\/\/|expect:\/\/|phar:\/\/)/i,
  /https?:\/\/(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})(?::\d+)?(?:\/|$)/i,
];

const VULN_SCANNER_BOT_RE = new RegExp(
  [
    'sqlmap', 'nikto', 'acunetix', 'dirbuster', 'gobuster', 'feroxbuster',
    'ffuf', 'wfuzz', 'nuclei', 'masscan', 'zgrab', 'nmap', 'censys', 'shodan',
    'wpscan', 'hydra', 'burpcollaborator', 'openvas', 'nessus', 'qualys',
    'netsparker', 'invicti', 'appscan', 'w3af', 'arachni', 'skipfish',
    'havij', 'commix', 'xsstrike', 'dalfox', 'jaeles', 'subfinder', 'amass',
  ].join('|'),
  'i',
);

export const STRICT_CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  "connect-src 'self' https://relaxax.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

export const MAX_PAYLOAD_BYTES = 32768; // 32 KB

const ALLOWED_GLOBAL_METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
const ALLOWED_STATIC_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

// In-memory isolate sliding-window rate-limit & strike stores (works even without KV!)
const RATE_WINDOW_MAP = new Map();
const MEMORY_STRIKE_MAP = new Map();
const MEMORY_QUARANTINE_MAP = new Map();
const MAX_TRACKED_KEYS = 4000;

function pruneMapIfNeeded(map, nowMs, ttlMs) {
  if (map.size <= MAX_TRACKED_KEYS) return;
  for (const [k, v] of map.entries()) {
    if (Array.isArray(v)) {
      if (!v.length || nowMs - v[v.length - 1] > ttlMs) map.delete(k);
    } else if (v && typeof v === 'object' && v.expiresAt && v.expiresAt <= nowMs) {
      map.delete(k);
    }
    if (map.size <= MAX_TRACKED_KEYS * 0.75) break;
  }
  while (map.size > MAX_TRACKED_KEYS) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

function safeDecodeURIComponent(str) {
  if (typeof str !== 'string' || !str) return '';
  let decoded = str;
  for (let i = 0; i < 2; i++) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      break;
    }
  }
  return decoded;
}

function matchAny(patterns, value, depth = 0) {
  if (depth > 12 || value === null || value === undefined) return false;
  if (typeof value === 'object') {
    return Object.values(value).some((v) => matchAny(patterns, v, depth + 1));
  }
  const str = String(value).trim();
  if (!str) return false;
  return patterns.some((regex) => regex.test(str));
}

export const hasSqlInjection = (v) => matchAny(SQLI_PATTERNS, v);
export const hasPromptInjection = (v) => matchAny(PROMPT_INJECTION_PATTERNS, v);
export const hasXss = (v) => matchAny(XSS_PATTERNS, v);
export const hasSsti = (v) => matchAny(SSTI_PATTERNS, v);
export const hasPathTraversal = (v) => matchAny(PATH_TRAVERSAL_PATTERNS, v);
export const hasCommandInjection = (v) => matchAny(RCE_PATTERNS, v);
export const hasSsrf = (v) => matchAny(SSRF_PATTERNS, v);

export function hasPrototypePollution(value, depth = 0) {
  if (depth > 12 || value === null || value === undefined) return false;
  if (typeof value === 'string') {
    return PROTOTYPE_POLLUTION_PATTERNS.some((re) => re.test(value));
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasPrototypePollution(item, depth + 1));
  }
  if (typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (PROTOTYPE_POLLUTION_KEY_SET.has(key)) return true;
      if (hasPrototypePollution(key, depth + 1)) return true;
      if (hasPrototypePollution(value[key], depth + 1)) return true;
    }
  }
  return false;
}

export function scanStringThreats(raw, options = {}) {
  if (typeof raw !== 'string') return { isMalicious: false };
  const trimmed = raw.trim();
  if (!trimmed) return { isMalicious: false };

  const candidates = [trimmed];
  if (options.decodeUri) {
    const decoded = safeDecodeURIComponent(trimmed);
    if (decoded && decoded !== trimmed) candidates.push(decoded);
  }

  const ssrfPatterns = options.allowLocalhostOrigin ? SSRF_REMOTE_ONLY_PATTERNS : SSRF_PATTERNS;

  for (const val of candidates) {
    if (hasPrototypePollution(val)) {
      return { isMalicious: true, attackType: 'Prototype Pollution', snippet: val.slice(0, 120) };
    }
    if (hasPathTraversal(val)) {
      return { isMalicious: true, attackType: 'Path Traversal', snippet: val.slice(0, 120) };
    }
    if (hasSqlInjection(val)) {
      return { isMalicious: true, attackType: 'SQL Injection', snippet: val.slice(0, 120) };
    }
    if (hasXss(val)) {
      return { isMalicious: true, attackType: 'XSS Vector', snippet: val.slice(0, 120) };
    }
    if (hasSsti(val)) {
      return { isMalicious: true, attackType: 'SSTI Injection', snippet: val.slice(0, 120) };
    }
    if (hasCommandInjection(val)) {
      return { isMalicious: true, attackType: 'Command Injection', snippet: val.slice(0, 120) };
    }
    if (!options.skipSsrf && ssrfPatterns.some((re) => re.test(val))) {
      return { isMalicious: true, attackType: 'SSRF Probe', snippet: val.slice(0, 120) };
    }
    if (hasPromptInjection(val)) {
      return { isMalicious: true, attackType: 'Prompt Injection', snippet: val.slice(0, 120) };
    }
  }

  return { isMalicious: false };
}

export function scanAllPayloadThreats(obj, options = {}, depth = 0) {
  if (depth > 12 || !obj || typeof obj !== 'object') return { isMalicious: false };

  if (Array.isArray(obj)) {
    for (const item of obj) {
      if (typeof item === 'string') {
        const res = scanStringThreats(item, options);
        if (res.isMalicious) return res;
      } else if (typeof item === 'object' && item !== null) {
        const nested = scanAllPayloadThreats(item, options, depth + 1);
        if (nested.isMalicious) return nested;
      }
    }
    return { isMalicious: false };
  }

  for (const key of Object.keys(obj)) {
    if (PROTOTYPE_POLLUTION_KEY_SET.has(key)) {
      return { isMalicious: true, attackType: 'Prototype Pollution', snippet: key };
    }
    if (hasSqlInjection(key)) return { isMalicious: true, attackType: 'SQL Injection (Key)', snippet: key };
    if (hasXss(key)) return { isMalicious: true, attackType: 'XSS Vector (Key)', snippet: key };
    if (hasSsti(key)) return { isMalicious: true, attackType: 'SSTI Injection (Key)', snippet: key };
    if (hasPathTraversal(key)) return { isMalicious: true, attackType: 'Path Traversal (Key)', snippet: key };

    const val = obj[key];
    if (typeof val === 'string') {
      const fieldOpts =
        key === 'event_source_url' && options.allowLocalhostOrigin
          ? { ...options, allowLocalhostOrigin: true }
          : options;
      const res = scanStringThreats(val, fieldOpts);
      if (res.isMalicious) return res;
    } else if (typeof val === 'object' && val !== null) {
      const nested = scanAllPayloadThreats(val, options, depth + 1);
      if (nested.isMalicious) return nested;
    }
  }

  return { isMalicious: false };
}

export function scanPayloadForInjection(obj) {
  return scanAllPayloadThreats(obj).isMalicious;
}

export function isLocalhostHost(hostname = '') {
  const host = String(hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
}

export function isLoopbackIp(ip = '', hostname = '') {
  const clean = String(ip || '').trim().toLowerCase();
  if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost' || clean === '::ffff:127.0.0.1') {
    return true;
  }
  if ((clean === 'unknown' || !clean) && isLocalhostHost(hostname)) {
    return true;
  }
  return false;
}

export function validateHttpMethod(request, pathname = '/') {
  const method = String(request?.method || 'GET').toUpperCase();
  const isApi = pathname.startsWith('/api/');

  if (!ALLOWED_GLOBAL_METHODS.has(method)) {
    return {
      allowed: false,
      response: new Response(
        JSON.stringify({
          success: false,
          code: 'ERR_RLX_METHOD_NOT_ALLOWED',
          error: `HTTP method ${method} is not permitted.`,
        }),
        {
          status: 405,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            Allow: isApi ? 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS' : 'GET, HEAD, OPTIONS',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
          },
        },
      ),
    };
  }

  if (!isApi && !ALLOWED_STATIC_METHODS.has(method)) {
    return {
      allowed: false,
      response: new Response(
        JSON.stringify({
          success: false,
          code: 'ERR_RLX_METHOD_NOT_ALLOWED',
          error: `HTTP method ${method} is not allowed on this resource.`,
        }),
        {
          status: 405,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            Allow: 'GET, HEAD, OPTIONS',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
          },
        },
      ),
    };
  }

  return { allowed: true };
}

export async function inspectRequestWaf(request, url, options = {}) {
  const maxBodyBytes = options.maxBodyBytes ?? MAX_PAYLOAD_BYTES;
  const allowLocalhostOrigin = isLocalhostHost(url.hostname);
  const traceId = `RLX-WAF-${Date.now().toString(36).toUpperCase()}`;

  // 1. Inspect raw URL path + search BEFORE URL normalization misses encoded traversal
  const rawUrlAfterHost = (() => {
    const raw = String(request.url || '');
    const protoIdx = raw.indexOf('://');
    if (protoIdx === -1) return raw;
    const slashIdx = raw.indexOf('/', protoIdx + 3);
    return slashIdx === -1 ? '/' : raw.slice(slashIdx);
  })();

  const urlChecks = [
    rawUrlAfterHost,
    url.pathname,
    url.search,
  ];

  for (const target of urlChecks) {
    if (!target) continue;
    const res = scanStringThreats(target, {
      decodeUri: true,
      allowLocalhostOrigin,
    });
    if (res.isMalicious) {
      return {
        blocked: true,
        status: 403,
        attackType: `URL ${res.attackType}`,
        snippet: res.snippet,
        traceId,
        response: createWafBlockResponse(traceId, res.attackType, 403),
      };
    }
  }

  // Inspect individual query param keys & values
  for (const [k, v] of url.searchParams.entries()) {
    const keyThreat = scanStringThreats(k, { decodeUri: true, allowLocalhostOrigin });
    if (keyThreat.isMalicious) {
      return {
        blocked: true,
        status: 403,
        attackType: `Query Key ${keyThreat.attackType}`,
        snippet: keyThreat.snippet,
        traceId,
        response: createWafBlockResponse(traceId, keyThreat.attackType, 403),
      };
    }
    const valThreat = scanStringThreats(v, { decodeUri: true, allowLocalhostOrigin });
    if (valThreat.isMalicious) {
      return {
        blocked: true,
        status: 403,
        attackType: `Query ${valThreat.attackType}`,
        snippet: valThreat.snippet,
        traceId,
        response: createWafBlockResponse(traceId, valThreat.attackType, 403),
      };
    }
  }

  // 2. Inspect high-risk headers (skipping SSRF check on legitimate same-origin/localhost Referer)
  const inspectedHeaders = [
    'user-agent',
    'referer',
    'x-forwarded-host',
    'x-original-url',
    'x-rewrite-url',
    'x-custom-ip-authorization',
  ];
  for (const hName of inspectedHeaders) {
    const hVal = request.headers.get(hName);
    if (!hVal) continue;
    const headerThreat = scanStringThreats(hVal, {
      decodeUri: hName !== 'user-agent',
      allowLocalhostOrigin,
      skipSsrf: hName === 'referer' && allowLocalhostOrigin,
    });
    if (headerThreat.isMalicious) {
      return {
        blocked: true,
        status: 403,
        attackType: `Header(${hName}) ${headerThreat.attackType}`,
        snippet: headerThreat.snippet,
        traceId,
        response: createWafBlockResponse(traceId, headerThreat.attackType, 403),
      };
    }
  }

  // 3. Inspect body size + body payload on mutation methods (always using request.clone())
  const method = String(request.method || 'GET').toUpperCase();
  if (!options.skipBody && (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE')) {
    const contentLengthHeader = request.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredBytes = parseInt(contentLengthHeader, 10);
      if (Number.isFinite(declaredBytes) && declaredBytes > maxBodyBytes) {
        return {
          blocked: true,
          status: 413,
          attackType: 'Payload Too Large',
          snippet: `Content-Length=${declaredBytes}`,
          traceId,
          response: createPayloadTooLargeResponse(traceId, maxBodyBytes),
        };
      }
    }

    try {
      const cloned = request.clone();
      const rawText = await cloned.text();
      const byteLength = new TextEncoder().encode(rawText).byteLength;
      if (byteLength > maxBodyBytes) {
        return {
          blocked: true,
          status: 413,
          attackType: 'Payload Too Large',
          snippet: `BodyBytes=${byteLength}`,
          traceId,
          response: createPayloadTooLargeResponse(traceId, maxBodyBytes),
        };
      }

      if (rawText.trim()) {
        // Raw check catches {"__proto__": ...} even before JSON.parse / sanitizers touch it
        if (hasPrototypePollution(rawText)) {
          return {
            blocked: true,
            status: 403,
            attackType: 'Body Prototype Pollution',
            snippet: rawText.slice(0, 120),
            traceId,
            response: createWafBlockResponse(traceId, 'Prototype Pollution', 403),
          };
        }

        const contentType = (request.headers.get('content-type') || '').toLowerCase();
        if (contentType.includes('application/json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
          try {
            const parsed = JSON.parse(rawText);
            const threat = scanAllPayloadThreats(parsed, { allowLocalhostOrigin });
            if (threat.isMalicious) {
              return {
                blocked: true,
                status: 403,
                attackType: `Body ${threat.attackType}`,
                snippet: threat.snippet,
                traceId,
                response: createWafBlockResponse(traceId, threat.attackType, 403),
              };
            }
          } catch {
            // Invalid JSON will be rejected cleanly by endpoint handler; still scan raw text
            const rawThreat = scanStringThreats(rawText, { allowLocalhostOrigin });
            if (rawThreat.isMalicious) {
              return {
                blocked: true,
                status: 403,
                attackType: `Body ${rawThreat.attackType}`,
                snippet: rawThreat.snippet,
                traceId,
                response: createWafBlockResponse(traceId, rawThreat.attackType, 403),
              };
            }
          }
        } else {
          const rawThreat = scanStringThreats(rawText, { decodeUri: true, allowLocalhostOrigin });
          if (rawThreat.isMalicious) {
            return {
              blocked: true,
              status: 403,
              attackType: `Body ${rawThreat.attackType}`,
              snippet: rawThreat.snippet,
              traceId,
              response: createWafBlockResponse(traceId, rawThreat.attackType, 403),
            };
          }
        }
      }
    } catch {
      // Non-fatal stream clone fallback
    }
  }

  return { blocked: false, traceId };
}

function createWafBlockResponse(traceId, attackType, status = 403) {
  return new Response(
    JSON.stringify({
      success: false,
      code: 'ERR_RLX_WAF_BLOCKED',
      error: 'Request blocked by RELAXAX Enterprise Edge WAF.',
      reason: attackType,
      traceId,
    }),
    {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-RELAXAX-Trace-ID': traceId,
        'X-RELAXAX-WAF': 'blocked',
        'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
      },
    },
  );
}

function createPayloadTooLargeResponse(traceId, maxBytes = MAX_PAYLOAD_BYTES) {
  return new Response(
    JSON.stringify({
      success: false,
      code: 'ERR_RLX_PAYLOAD_TOO_LARGE',
      error: `Request payload exceeds maximum allowed size of ${maxBytes} bytes.`,
      maxBytes,
      traceId,
    }),
    {
      status: 413,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-RELAXAX-Trace-ID': traceId,
        'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
      },
    },
  );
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
  try {
    const host = new URL(request.url).hostname;
    if (isLocalhostHost(host)) return '127.0.0.1';
  } catch {
    // ignore URL parse failure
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

export async function isIpQuarantined(env, request) {
  const clientIp = getTrustedClientIp(request);
  let hostname = '';
  try {
    hostname = new URL(request.url).hostname;
  } catch {
    hostname = '';
  }

  // Never auto-quarantine loopback/local development traffic so local verification never self-DoSes
  if (isLoopbackIp(clientIp, hostname)) {
    return false;
  }

  const safeIp = clientIp.replace(/[^a-zA-Z0-9]/g, '_');
  const now = Date.now();
  const memEntry = MEMORY_QUARANTINE_MAP.get(safeIp);
  if (memEntry && memEntry.expiresAt > now) {
    return true;
  }
  if (memEntry && memEntry.expiresAt <= now) {
    MEMORY_QUARANTINE_MAP.delete(safeIp);
  }

  if (env?.LEADS_KV) {
    try {
      const kvVal = await env.LEADS_KV.get(`sec_blacklist:${safeIp}`);
      if (kvVal) {
        MEMORY_QUARANTINE_MAP.set(safeIp, { expiresAt: now + 5 * 60 * 1000 });
        return true;
      }
    } catch {
      // Non-fatal KV fallback
    }
  }
  return false;
}

export async function recordSecurityStrike(env, request, attackType, detail = '', waitUntil = null, weight = 1) {
  const clientIp = getTrustedClientIp(request);
  const safeIp = clientIp.replace(/[^a-zA-Z0-9]/g, '_');
  const now = Date.now();
  let hostname = '';
  try {
    hostname = new URL(request.url).hostname;
  } catch {
    hostname = '';
  }
  const loopback = isLoopbackIp(clientIp, hostname);

  pruneMapIfNeeded(MEMORY_STRIKE_MAP, now, 3600 * 1000);
  const currentMem = MEMORY_STRIKE_MAP.get(safeIp);
  const baseCount = currentMem && currentMem.expiresAt > now ? currentMem.count : 0;
  const nextCount = baseCount + Math.max(1, weight);
  MEMORY_STRIKE_MAP.set(safeIp, { count: nextCount, expiresAt: now + 3600 * 1000 });

  if (!loopback && nextCount >= 5) {
    MEMORY_QUARANTINE_MAP.set(safeIp, { expiresAt: now + 24 * 3600 * 1000 });
  }

  if (env?.LEADS_KV) {
    const task = (async () => {
      try {
        const strikeKey = `sec_strike:${safeIp}`;
        const existing = await env.LEADS_KV.get(strikeKey);
        const strikeCount = Math.max(nextCount, (parseInt(existing, 10) || 0) + Math.max(1, weight));
        await env.LEADS_KV.put(strikeKey, String(strikeCount), { expirationTtl: 3600 });

        if (!loopback && strikeCount >= 5) {
          await env.LEADS_KV.put(
            `sec_blacklist:${safeIp}`,
            JSON.stringify({
              clientIp,
              reason: attackType,
              detail: String(detail || '').slice(0, 150),
              quarantinedAt: new Date().toISOString(),
            }),
            { expirationTtl: 86400 },
          );
        }

        await env.LEADS_KV.put(
          `sec_threat:${now}:${safeIp}`,
          JSON.stringify({
            attackType,
            detail: String(detail || '').slice(0, 150),
            clientIp,
            strikeCount,
            timestamp: new Date().toISOString(),
          }),
          { expirationTtl: 7 * 86400 },
        );
      } catch {
        // Non-fatal KV failure
      }
    })();

    if (waitUntil) waitUntil(task);
    else await task;
  }

  return { strikeCount: nextCount, quarantined: !loopback && nextCount >= 5 };
}

export async function executeCyberLoopSentinel(env, request, payload, waitUntil) {
  const traceId = `RLX-SEC-${Date.now().toString(36).toUpperCase()}`;

  if (await isIpQuarantined(env, request)) {
    return {
      blocked: true,
      response: new Response(
        JSON.stringify({
          success: false,
          code: 'ERR_RLX_IP_QUARANTINED',
          error: 'Access temporarily restricted due to repeated security violations.',
          traceId,
        }),
        {
          status: 403,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-RELAXAX-Trace-ID': traceId,
            'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
          },
        },
      ),
    };
  }

  let allowLocalhostOrigin = false;
  try {
    allowLocalhostOrigin = isLocalhostHost(new URL(request.url).hostname);
  } catch {
    allowLocalhostOrigin = false;
  }

  const threat = scanAllPayloadThreats(payload, { allowLocalhostOrigin });
  if (!threat.isMalicious) {
    return { blocked: false, traceId };
  }

  await recordSecurityStrike(env, request, threat.attackType, threat.snippet, waitUntil, 1);

  return {
    blocked: true,
    response: new Response(
      JSON.stringify({
        success: false,
        code: 'ERR_RLX_SECURITY_VIOLATION',
        error: 'Geçersiz veya güvenlik politikasına aykırı içerik tespit edildi.',
        traceId,
      }),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-RELAXAX-Trace-ID': traceId,
          'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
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
      code: 'ERR_RLX_SECURITY_TRAP',
      error: `Security Alert: ${attackType}`,
      traceId,
    }),
    {
      status: 400,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-RELAXAX-Trace-ID': traceId,
        'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
      },
    },
  );
}

export function validateCsrfHeader(request) {
  if (!request || !request.headers) return false;
  const token = request.headers.get('X-RELAXAX-CSRF-Token') || request.headers.get('x-csrf-token');
  return typeof token === 'string' && token.startsWith('rlx_csrf_') && token.length >= 24;
}

export function isVulnScanner(request) {
  if (!request || !request.headers) return false;
  const ua = request.headers.get('User-Agent') || '';
  return VULN_SCANNER_BOT_RE.test(ua);
}

/**
 * Sliding-Window Per-IP Rate Limiter (isolate memory + optional KV persistence).
 * Enforces deterministic 429 Too Many Requests with Retry-After even when KV is unbound.
 */
export async function executeSlidingWindowRateLimit(
  env,
  request,
  { maxRequests = 40, windowSecs = 60, bucket = 'default', waitUntil = null } = {},
) {
  const clientIp = getTrustedClientIp(request);
  const safeIp = clientIp.replace(/[^a-zA-Z0-9]/g, '_');
  const safeBucket = sanitizeKey(bucket) || 'default';
  const memKey = `${safeBucket}:${safeIp}`;
  const now = Date.now();
  const windowMs = Math.max(1, windowSecs) * 1000;
  const cutoff = now - windowMs;

  pruneMapIfNeeded(RATE_WINDOW_MAP, now, windowMs);

  let timestamps = RATE_WINDOW_MAP.get(memKey) || [];
  timestamps = timestamps.filter((ts) => ts > cutoff);

  // If KV is bound, merge any higher distributed count across isolates
  let kvCount = 0;
  const kvKey = `ratelimit:${safeBucket}:${safeIp}:${Math.floor(now / windowMs)}`;
  if (env?.LEADS_KV) {
    try {
      const raw = await env.LEADS_KV.get(kvKey);
      kvCount = parseInt(raw, 10) || 0;
    } catch {
      kvCount = 0;
    }
  }

  const effectiveCount = Math.max(timestamps.length, kvCount);
  if (effectiveCount >= maxRequests) {
    const oldestTs = timestamps.length ? timestamps[0] : now;
    const retryAfter = Math.max(1, Math.ceil((oldestTs + windowMs - now) / 1000));
    const resetEpoch = Math.ceil((now + retryAfter * 1000) / 1000);
    const traceId = `RLX-RL-${now.toString(36).toUpperCase()}`;

    return {
      allowed: false,
      limit: maxRequests,
      remaining: 0,
      retryAfter,
      response: new Response(
        JSON.stringify({
          success: false,
          code: 'ERR_RLX_RATE_LIMITED',
          error: 'Too many requests. Please try again shortly.',
          retryAfter,
          traceId,
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'Retry-After': String(retryAfter),
            'X-RateLimit-Limit': String(maxRequests),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(resetEpoch),
            'X-RELAXAX-Trace-ID': traceId,
            'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
          },
        },
      ),
    };
  }

  timestamps.push(now);
  RATE_WINDOW_MAP.set(memKey, timestamps);

  if (env?.LEADS_KV) {
    const kvTask = env.LEADS_KV.put(kvKey, String(effectiveCount + 1), {
      expirationTtl: Math.max(60, windowSecs * 2),
    }).catch(() => {});
    if (waitUntil) waitUntil(kvTask);
    else await kvTask;
  }

  return {
    allowed: true,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - (effectiveCount + 1)),
    resetEpoch: Math.ceil((now + windowMs) / 1000),
  };
}

export async function executeRateLimitGuard(env, request, maxRequests = 40, windowSecs = 60, bucket = 'default') {
  return executeSlidingWindowRateLimit(env, request, { maxRequests, windowSecs, bucket });
}

export function applyEnterpriseSecurityHeaders(response, options = {}) {
  const body = NULL_BODY_STATUSES.has(response.status) ? null : response.body;
  const res = new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });

  res.headers.set('Content-Security-Policy', STRICT_CSP_HEADER);
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  res.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  res.headers.set('Origin-Agent-Cluster', '?1');
  res.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(self), geolocation=(self), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), interest-cohort=()',
  );
  res.headers.set('X-Permitted-Cross-Domain-Policies', 'none');

  if (options.robots) {
    res.headers.set('X-Robots-Tag', options.robots);
  } else if (!res.headers.has('X-Robots-Tag')) {
    res.headers.set('X-Robots-Tag', 'noai, noimageai, noarchive');
  }

  res.headers.delete('X-Powered-By');
  return res;
}
