/**
 * RELAXAX Enterprise Active Cyber Defense & Deception Honeypot Engine
 * Detects, traps, logs, and strike-tracks AI harvesters, source-map cloners,
 * and automated vulnerability scanners with deterministic 403 / 451 responses.
 */

import { recordSecurityStrike, getTrustedClientIp } from './_security.js';

// AI-harvesting & agent-discovery honeypot paths -> HTTP 451 Unavailable For Legal Reasons
export const AI_HONEYPOT_PATHS = [
  '/llms.txt',
  '/llms-full.txt',
  '/.well-known/ai-plugin.json',
  '/.well-known/openai.json',
  '/.well-known/agent.json',
];

// Source-map, internal data export, and raw source probe traps -> HTTP 403 Forbidden
export const SOURCE_HONEYPOT_PATHS = [
  '/_source-map',
  '/api/v1/internal-export',
  '/api/v1/dump',
  '/api/v1/debug',
  '/api/internal',
  '/api/export',
  '/package.json',
  '/package-lock.json',
  '/vite.config.js',
  '/wrangler.toml',
  '/handoff.md',
];

// Classic exploit / admin / credential probe traps -> HTTP 403 Forbidden
export const HONEYPOT_TRAP_PATHS = [
  ...AI_HONEYPOT_PATHS,
  ...SOURCE_HONEYPOT_PATHS,
  '/.env',
  '/.env.local',
  '/.env.production',
  '/.env.development',
  '/.env.backup',
  '/.git',
  '/.git/config',
  '/.git/head',
  '/wp-admin',
  '/wp-login.php',
  '/wp-config.php',
  '/xmlrpc.php',
  '/phpmyadmin',
  '/pma',
  '/admin.php',
  '/administrator',
  '/shell.php',
  '/c99.php',
  '/r57.php',
  '/eval-stdin.php',
  '/backup.sql',
  '/dump.sql',
  '/database.sql',
  '/.aws/credentials',
  '/.ssh/id_rsa',
  '/config.json',
  '/server-status',
  '/actuator/health',
  '/console',
];

const SOURCE_MAP_EXT_RE = /\.map$/i;
const SOURCE_TREE_RE = /^\/(src|functions)(\/|$)/i;
const SENSITIVE_EXT_RE = /\.(sql|bak|swp|old|orig|dist|env)$/i;
const HIDDEN_VCS_RE = /^\/\.(git|svn|hg|env|aws|ssh)(\/|$|\.)/i;

function matchesPathList(lowerPath, list) {
  return list.some((trap) => lowerPath === trap || lowerPath.startsWith(`${trap}/`));
}

/**
 * Classifies a honeypot probe by trap category and HTTP status code.
 * @param {string} pathname
 * @returns {{ matched: boolean, category: string, status: number, code: string }}
 */
export function classifyHoneypotProbe(pathname) {
  if (!pathname || typeof pathname !== 'string') {
    return { matched: false, category: 'none', status: 200, code: '' };
  }

  const normalized = pathname.replace(/\/{2,}/g, '/').toLowerCase();

  if (matchesPathList(normalized, AI_HONEYPOT_PATHS)) {
    return {
      matched: true,
      category: 'ai_honeypot',
      status: 451,
      code: 'ERR_RLX_AI_HONEYPOT_BLOCKED',
    };
  }

  if (
    SOURCE_MAP_EXT_RE.test(normalized) ||
    SOURCE_TREE_RE.test(normalized) ||
    matchesPathList(normalized, SOURCE_HONEYPOT_PATHS)
  ) {
    return {
      matched: true,
      category: 'source_honeypot',
      status: 403,
      code: 'ERR_RLX_UNAUTHORIZED_CLONE',
    };
  }

  if (
    HIDDEN_VCS_RE.test(normalized) ||
    SENSITIVE_EXT_RE.test(normalized) ||
    matchesPathList(normalized, HONEYPOT_TRAP_PATHS)
  ) {
    return {
      matched: true,
      category: 'exploit_honeypot',
      status: 403,
      code: 'ERR_RLX_HONEYPOT_TRAP',
    };
  }

  return { matched: false, category: 'none', status: 200, code: '' };
}

/**
 * Checks if incoming request path is an adversarial scanning, source-harvesting, or AI trap probe.
 * @param {string} pathname - Request URL pathname
 * @returns {boolean} True if path matches a honeypot trap
 */
export function isHoneypotProbe(pathname) {
  return classifyHoneypotProbe(pathname).matched;
}

function createCanaryToken() {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).substring(2, 14);
  return `rlx_trap_${rand}`;
}

/**
 * Generates a deterministic 403 / 451 trap response with Canary telemetry.
 * Never returns 200 OK for honeypot endpoints.
 * @param {string} pathname - Requested probe path
 * @param {string} clientIp - Attacker's IP
 * @returns {Response} Deterministic 403 or 451 trap response
 */
export function generateDecoyResponse(pathname, clientIp = 'unknown') {
  const classification = classifyHoneypotProbe(pathname);
  const canaryToken = createCanaryToken();
  const status = classification.matched ? classification.status : 403;
  const code = classification.code || 'ERR_RLX_HONEYPOT_TRAP';
  const traceId = `RLX-TRAP-${Date.now().toString(36).toUpperCase()}`;

  const baseHeaders = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Robots-Tag': 'noindex, nofollow, noai, noimageai, noarchive',
    'X-Honeypot-Active': 'true',
    'X-RELAXAX-Shield': 'honeypot-blocked',
    'X-RELAXAX-Block-Code': code,
    'X-RELAXAX-Trace-ID': traceId,
    'X-Content-Type-Options': 'nosniff',
  };

  // Source maps & /src/* code probes get hard clone-rejection JS error payload
  if (
    classification.category === 'source_honeypot' &&
    (SOURCE_MAP_EXT_RE.test(pathname) || /\.(js|mjs|ts|tsx|jsx)$/i.test(pathname) || pathname.toLowerCase().startsWith('/_source-map'))
  ) {
    const jsBody = [
      `/* RELAXAX Anti-Clone Honeypot Trap — Canary: ${canaryToken} — Trace: ${traceId} */`,
      `(() => {`,
      `  const err = new Error("ERR_RLX_UNAUTHORIZED_CLONE");`,
      `  err.code = "ERR_RLX_UNAUTHORIZED_CLONE";`,
      `  err.canary = "${canaryToken}";`,
      `  throw err;`,
      `})();`,
    ].join('\n');

    return new Response(jsBody, {
      status: 403,
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/javascript; charset=utf-8',
      },
    });
  }

  // AI harvesting traps (/llms.txt, /llms-full.txt, /.well-known/ai-plugin.json) -> 451 Legal Denial
  if (classification.category === 'ai_honeypot') {
    return new Response(
      JSON.stringify({
        success: false,
        status: 451,
        code,
        error: 'Automated AI training, LLM ingestion, and agent harvesting are legally prohibited on relaxax.com.',
        legalNotice: 'RELAXAX explicitly opts out of all Text and Data Mining (EU Directive 2019/790 Art. 4) and AI model training.',
        canary: canaryToken,
        traceId,
        logged: true,
      }),
      {
        status: 451,
        headers: {
          ...baseHeaders,
          'Content-Type': 'application/json; charset=utf-8',
        },
      },
    );
  }

  // Exploit / internal-export / .env / wp-admin traps -> 403 Forbidden
  return new Response(
    JSON.stringify({
      success: false,
      status,
      code,
      error: 'Forbidden resource. Security honeypot triggered and strike recorded.',
      canary: canaryToken,
      traceId,
      logged: true,
      clientRef: String(clientIp || 'unknown').slice(0, 45),
    }),
    {
      status,
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json; charset=utf-8',
      },
    },
  );
}

/**
 * Logs real-time threat intelligence and increments IP strikes when a honeypot is triggered.
 */
export async function alertHoneypotTrigger(env, request, pathname, waitUntil) {
  const clientIp = getTrustedClientIp(request);
  const country = request.headers.get('CF-IPCountry') || 'UNKNOWN';
  const city = request.headers.get('CF-IPCity') || 'Unknown';
  const userAgent = request.headers.get('User-Agent') || 'Unknown';
  const cfRay = request.headers.get('CF-Ray') || 'N/A';
  const timestamp = new Date().toISOString();
  const classification = classifyHoneypotProbe(pathname);

  const incidentLog = {
    timestamp,
    attackType: `HONEYPOT_PROBE:${classification.category.toUpperCase()}`,
    pathname,
    statusServed: classification.status,
    clientIp,
    country,
    city,
    userAgent: userAgent.substring(0, 150),
    cfRay,
    action: 'HONEYPOT_BLOCKED_AND_STRIKE_RECORDED',
  };

  // Increment IP strike count (weight 2 for direct honeypot probes)
  const strikeTask = recordSecurityStrike(
    env,
    request,
    incidentLog.attackType,
    pathname,
    waitUntil,
    2,
  ).catch(() => {});

  if (env && env.LEADS_KV) {
    const key = `sec_honeypot:${Date.now()}:${clientIp.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const kvTask = env.LEADS_KV.put(key, JSON.stringify(incidentLog), {
      expirationTtl: 30 * 86400,
    }).catch(() => {});
    const combined = Promise.all([strikeTask, kvTask]);
    if (waitUntil) waitUntil(combined);
    else await combined;
  } else if (waitUntil) {
    waitUntil(strikeTask);
  } else {
    await strikeTask;
  }

  console.warn('[RELAXAX_HONEYPOT_TRAP]', incidentLog);
}
