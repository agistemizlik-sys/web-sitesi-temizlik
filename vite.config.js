import crypto from 'node:crypto';
import { defineConfig } from 'vite';
import { parseSync, minifySync } from 'rolldown/utils';

const ALLOWED_HOST_HASHES = [0x165859ae, 0x5f9fbb83, 0x83ac41af, 0x03e263cb, 0x965c6577];
const PAGES_APEX_HASH = 0x83ac41af;

const SENSITIVE_STRING_RE =
  /^(?:\/api\/|\/videos\/|\/images\/|\/sw\.js|https?:\/\/|ERR_RLX_|X-RLX-|RLX-|rlx#|rlx_test_|relaxax_|__RLX_|__playwright|__puppeteer|__nightmare|__pw_|__webdriver|__driver_|__selenium|callPhantom|_phantom|domAutomation|HeadlessChrome|PhantomJS|company_website_url|data-rlx-|data-single-file|data-savepage|application\/json|Content-Type|web-v2|info@relaxax\.com|bookingForm|vipForm|orderTrackForm|siteBottomBar|bottomBarPriceBadge|rlxSecurityLockScreen)/;

function shouldVaultString(val) {
  if (typeof val !== 'string') return false;
  if (val.length < 4 || val.length > 220) return false;
  if (val === 'use strict' || val === 'use asm') return false;
  if (SENSITIVE_STRING_RE.test(val)) return true;
  if (val.length >= 6 && val.length <= 120 && /[/:_.-]/.test(val)) return true;
  return false;
}

function collectSafeStringNodes(root) {
  const matches = [];

  function walk(node, parent, propKey) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        walk(node[i], parent, propKey);
      }
      return;
    }

    const t = node.type;

    if (t === 'Literal' && typeof node.value === 'string') {
      const unsafe =
        (parent?.type === 'ImportDeclaration' && propKey === 'source') ||
        (parent?.type === 'ExportNamedDeclaration' && propKey === 'source') ||
        (parent?.type === 'ExportAllDeclaration' && propKey === 'source') ||
        (parent?.type === 'ImportExpression' && propKey === 'source') ||
        (parent?.type === 'ImportSpecifier' && (propKey === 'imported' || propKey === 'local')) ||
        (parent?.type === 'ExportSpecifier' && (propKey === 'exported' || propKey === 'local')) ||
        (parent?.type === 'ImportAttribute' && (propKey === 'key' || propKey === 'value')) ||
        (parent?.type === 'Property' && propKey === 'key' && !parent.computed) ||
        (parent?.type === 'MethodDefinition' && propKey === 'key' && !parent.computed) ||
        (parent?.type === 'PropertyDefinition' && propKey === 'key' && !parent.computed) ||
        (parent?.type === 'ExpressionStatement' && typeof parent.directive === 'string');

      if (!unsafe && shouldVaultString(node.value)) {
        matches.push({ start: node.start, end: node.end, value: node.value });
      }
      return;
    }

    if (
      t === 'TemplateLiteral' &&
      Array.isArray(node.expressions) &&
      node.expressions.length === 0 &&
      Array.isArray(node.quasis) &&
      node.quasis.length === 1 &&
      parent?.type !== 'TaggedTemplateExpression'
    ) {
      const cooked = node.quasis[0]?.value?.cooked;
      if (typeof cooked === 'string' && shouldVaultString(cooked)) {
        matches.push({ start: node.start, end: node.end, value: cooked });
        return;
      }
    }

    for (const key of Object.keys(node)) {
      if (key === 'type' || key === 'start' || key === 'end' || key === 'raw') continue;
      const child = node[key];
      if (child && typeof child === 'object') {
        walk(child, node, key);
      }
    }
  }

  walk(root, null, null);
  return matches;
}

function encodeVaultEntry(str, keyBytes, idx) {
  const utf8 = Buffer.from(str, 'utf8');
  const out = Buffer.allocUnsafe(utf8.length);
  for (let i = 0; i < utf8.length; i += 1) {
    out[i] = utf8[i] ^ keyBytes[(i + idx) & 15] ^ ((i * 29 + idx * 17 + 90) & 255);
  }
  return out.toString('base64');
}

function stripHtmlCommentsOutsideScripts(html) {
  const blocks = [];
  const placeholderHtml = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (match) => {
    const id = blocks.length;
    blocks.push(match);
    return `__RLX_SCRIPT_BLOCK_${id}__`;
  });

  const cleaned = placeholderHtml
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r?\n\s*\r?\n+/g, '\n')
    .replace(/>\s+\n\s+</g, '><');

  return cleaned.replace(/__RLX_SCRIPT_BLOCK_(\d+)__/g, (_, idx) => blocks[Number(idx)] || '');
}

function relaxaxFortressBuildPlugin() {
  return {
    name: 'relaxax-fortress-obfuscator',
    apply: 'build',
    enforce: 'post',

    transformIndexHtml(html) {
      return stripHtmlCommentsOutsideScripts(html);
    },

    renderChunk(code, chunk) {
      if (!chunk.fileName.endsWith('.js')) return null;

      const parsed = parseSync(chunk.fileName, code, { sourceType: 'module' });
      if (parsed.errors && parsed.errors.length > 0) {
        throw new Error(`AST parse failed for ${chunk.fileName}: ${parsed.errors[0].message}`);
      }

      const candidates = collectSafeStringNodes(parsed.program);
      const keyBytes = Array.from(crypto.randomBytes(16));
      const vaultIndex = new Map();
      const encodedVault = [];
      const replacements = [];

      for (let i = 0; i < candidates.length; i += 1) {
        const item = candidates[i];
        let idx = vaultIndex.get(item.value);
        if (idx === undefined) {
          if (encodedVault.length >= 360 && !SENSITIVE_STRING_RE.test(item.value)) {
            continue;
          }
          idx = encodedVault.length;
          vaultIndex.set(item.value, idx);
          encodedVault.push(encodeVaultEntry(item.value, keyBytes, idx));
        }
        replacements.push({ start: item.start, end: item.end, idx });
      }

      replacements.sort((a, b) => b.start - a.start);
      let transformed = code;
      for (let i = 0; i < replacements.length; i += 1) {
        const r = replacements[i];
        transformed = `${transformed.slice(0, r.start)}__rlxV(${r.idx})${transformed.slice(r.end)}`;
      }

      let integrityTrailer = '';
      if (chunk.isEntry) {
        const addVaultLiteral = (val) => {
          let idx = vaultIndex.get(val);
          if (idx === undefined) {
            idx = encodedVault.length;
            vaultIndex.set(val, idx);
            encodedVault.push(encodeVaultEntry(val, keyBytes, idx));
          }
          return idx;
        };
        const saltIdx = addVaultLiteral('rlx#2026:');
        const errIdx = addVaultLiteral('ERR_RLX_INTEGRITY_LOCK');
        const lockKeyIdx = addVaultLiteral('__RLX_FORTRESS_LOCKED__');
        const sealKeyIdx = addVaultLiteral('__RLX_INTEGRITY__');
        const mainSelIdx = addVaultLiteral('main');
        const fallbackHtmlIdx = addVaultLiteral(
          '<section class="rx-sec rx-calc-dark" id="rlxSecurityLockScreen" data-rlx-error="ERR_RLX_INTEGRITY_LOCK"><div class="rx-wrap"><div class="rx-calc-head"><p class="rx-mono rx-calc-gold">ERR_RLX_INTEGRITY_LOCK</p></div></div></section>',
        );

        integrityTrailer = `\nPromise.resolve().then(()=>{if(typeof window==='undefined'||window[__rlxV(${lockKeyIdx})])return;const h=String(window.location?.hostname||'').trim().toLowerCase().replace(/\\.$/,'');const f=s=>{let x=0x811c9dc5,t=__rlxV(${saltIdx})+s;for(let i=0;i<t.length;i++){x^=t.charCodeAt(i);x=Math.imul(x,0x01000193)>>>0}return x>>>0};const a=new Set(${JSON.stringify(ALLOWED_HOST_HASHES)});const p=h.split('.');const ok=a.has(f(h))||(p.length>=4&&f(p.slice(-3).join('.'))===${PAGES_APEX_HASH});const seal=window[__rlxV(${sealKeyIdx})]&&window[__rlxV(${sealKeyIdx})].ok===true;if(!ok||!seal){const m=document.querySelector(__rlxV(${mainSelIdx}));if(m)m.innerHTML=__rlxV(${fallbackHtmlIdx});throw new Error(__rlxV(${errIdx}));}});`;
      }

      let runtimeHeader = '';
      if (encodedVault.length > 0) {
        runtimeHeader = `const __rlxK=${JSON.stringify(keyBytes)},__rlxP=${JSON.stringify(encodedVault)},__rlxC=new Array(${encodedVault.length}),__rlxD=typeof TextDecoder!=='undefined'?new TextDecoder():null;function __rlxV(n){const c=__rlxC[n];if(c!==void 0)return c;const b=atob(__rlxP[n]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i)^__rlxK[(i+n)&15]^((i*29+n*17+90)&255);const s=__rlxD?__rlxD.decode(u):String.fromCharCode(...u);__rlxC[n]=s;return s;}\n`;
      }

      const combined = runtimeHeader + transformed + integrityTrailer;
      const minified = minifySync(chunk.fileName, combined, {
        module: true,
        compress: {
          dropConsole: true,
          dropDebugger: true,
          unused: true,
          joinVars: true,
          sequences: true,
        },
        mangle: {
          toplevel: true,
          keepNames: false,
        },
        codegen: {
          removeWhitespace: true,
          legalComments: 'none',
        },
      });

      if (minified.errors && minified.errors.length > 0) {
        throw new Error(`Oxc minify failed for ${chunk.fileName}: ${minified.errors[0].message}`);
      }

      if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(minified.code)) {
        throw new Error(`CSP violation detected in ${chunk.fileName}: eval/Function is forbidden.`);
      }

      return { code: minified.code, map: null };
    },

    generateBundle(_, bundle) {
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (fileName.endsWith('.map')) {
          throw new Error(`Forbidden sourcemap emitted: ${fileName}`);
        }
        if (fileName.endsWith('.css') && asset.type === 'asset' && typeof asset.source === 'string') {
          asset.source = asset.source.replace(/\/\*[\s\S]*?\*\//g, '').trim();
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [relaxaxFortressBuildPlugin()],
  server: {
    cors: true,
    hmr: {
      overlay: true,
    },
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    },
  },
  build: {
    emptyOutDir: true,
    target: 'es2020',
    sourcemap: false,
    minify: 'oxc',
    cssMinify: 'lightningcss',
    rolldownOptions: {
      output: {
        entryFileNames: 'assets/[hash].js',
        chunkFileNames: 'assets/[hash].js',
        assetFileNames: 'assets/[hash][extname]',
        minify: {
          compress: {
            dropConsole: true,
            dropDebugger: true,
            unused: true,
            joinVars: true,
            sequences: true,
          },
          mangle: {
            toplevel: true,
            keepNames: false,
          },
          codegen: {
            removeWhitespace: true,
            legalComments: 'none',
          },
        },
      },
    },
  },
});
