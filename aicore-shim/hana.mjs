// hana.mjs — best-effort audit logging of each AI Core call into the shared HDI
// container's existing LLM_GATEWAY_CALLS table (growActive-tools-hdi). Ported from
// the SAP Code Reviewer's hana-logger.js; uses the pure-JS `hdb` driver (no native
// build — works on alpine). The table is NOT deployed here — it already exists and
// our binding user can insert into it (qualified by the container schema).
//
// Credentials arrive as the single JSON env var HANA_CREDENTIALS (binding secretKey
// `credentials`). If absent, or any connect/insert fails or times out, logging is
// skipped silently — it MUST never break or delay an analysis.

import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
const require = createRequire(import.meta.url);

let hdb = null;
try { hdb = require('hdb'); } catch { /* driver absent — logging disabled */ }

const CACHE_READ_WEIGHT = Number(process.env.CACHE_READ_WEIGHT || 0.1);
const AUDIT_CLIENT = process.env.AUDIT_CLIENT || 'internal';
const AUDIT_AGENT = process.env.AUDIT_AGENT || 'defect-resolver';
const AUDIT_ORIGIN = process.env.AUDIT_ORIGIN || 'aicore';

function loadCreds() {
  const raw = process.env.HANA_CREDENTIALS;
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
export function isHanaEnabled() { return Boolean(hdb && loadCreds()); }

function clientOptions(c) {
  const opts = {
    host: c.host, port: Number(c.port), user: c.user, password: c.password,
    encrypt: true, sslValidateCertificate: process.env.HANA_SSL_VALIDATE !== 'false',
  };
  if (c.certificate) opts.ca = c.certificate;
  return opts;
}
function qualify(creds, table) { return creds.schema ? `"${creds.schema}"."${table}"` : `"${table}"`; }

function str(v, max) { if (v == null) return null; const s = String(v); return s.length > max ? s.slice(0, max) : s; }
function int(v) { const n = Number(v); return Number.isFinite(n) ? Math.trunc(n) : 0; }
function bigOrNull(v) { if (v == null) return null; const n = Number(v); return Number.isFinite(n) ? Math.trunc(n) : null; }
// hdb rejects a JS Date for TIMESTAMP; bind 'YYYY-MM-DD HH:MM:SS.mmm' UTC instead.
function tsStr(v) {
  const d = v ? new Date(v) : new Date();
  if (isNaN(d.getTime())) return null;
  const p = (n, w) => String(n).padStart(w || 2, '0');
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' +
         p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + ':' + p(d.getUTCSeconds()) + '.' + p(d.getUTCMilliseconds(), 3);
}
function modelFamily(model) {
  const m = String(model || '').toLowerCase();
  if (m.includes('opus')) return 'opus';
  if (m.includes('sonnet')) return 'sonnet';
  if (m.includes('haiku')) return 'haiku';
  return null;
}

const COLS = [
  'CALL_KEY', 'CALLED_AT', 'CLIENT', 'AGENT', 'MODEL_FAMILY', 'STATUS', 'ORIGIN', 'ERROR_TYPE',
  'INPUT_TOKENS', 'OUTPUT_TOKENS', 'CACHE_WRITE_TOKENS', 'CACHE_READ_TOKENS', 'WEIGHTED_TOKENS',
  'DURATION_MS', 'RESOURCE_GROUP', 'DEPLOYMENT_ID',
];

function execInsert(creds, sql, params) {
  return new Promise((resolve) => {
    let client;
    try { client = hdb.createClient(clientOptions(creds)); }
    catch (e) { resolve({ ok: false, error: 'createClient ' + e.message }); return; }
    let settled = false;
    const done = (r) => { if (settled) return; settled = true; try { client.end(); } catch { /* ignore */ } resolve(r); };
    const timer = setTimeout(() => done({ ok: false, error: 'timeout' }), Number(process.env.HANA_TIMEOUT_MS || 8000));
    client.on('error', (e) => { clearTimeout(timer); done({ ok: false, error: 'client ' + e.message }); });
    client.connect((err) => {
      if (err) { clearTimeout(timer); done({ ok: false, error: 'connect ' + err.message }); return; }
      client.prepare(sql, (e1, stmt) => {
        if (e1) { clearTimeout(timer); done({ ok: false, error: 'prepare ' + e1.message }); return; }
        stmt.exec(params, (e2) => { clearTimeout(timer); done(e2 ? { ok: false, error: 'exec ' + e2.message } : { ok: true }); });
      });
    });
  });
}

// Log one AI Core call. ALWAYS resolves (never rejects); fire-and-forget by callers.
// rec: { calledAt, status, errorType, model, usage, durationMs }
export function logLlmCall(rec) {
  const creds = loadCreds();
  if (!hdb || !creds) return Promise.resolve({ ok: false, skipped: 'hana-not-configured' });
  const u = rec.usage || {};
  const input = bigOrNull(u.input_tokens);
  const output = bigOrNull(u.output_tokens);
  const cacheWrite = bigOrNull(u.cache_creation_input_tokens);
  const cacheRead = bigOrNull(u.cache_read_input_tokens);
  const weighted = Math.round((input || 0) + (output || 0) + (cacheWrite || 0) + CACHE_READ_WEIGHT * (cacheRead || 0));
  const params = [
    str(randomUUID().replace(/-/g, ''), 64),
    tsStr(rec.calledAt),
    str(AUDIT_CLIENT, 64),
    str(AUDIT_AGENT, 64),
    str(modelFamily(rec.model), 16),
    int(rec.status),
    str(AUDIT_ORIGIN, 16),
    str(rec.errorType, 128),
    input, output, cacheWrite, cacheRead, weighted,
    int(rec.durationMs),
    str(process.env.AICORE_RESOURCE_GROUP || null, 64),
    str(process.env.AICORE_DEPLOYMENT_ID || null, 32),
  ];
  const sql = `INSERT INTO ${qualify(creds, 'LLM_GATEWAY_CALLS')} (${COLS.map((c) => `"${c}"`).join(',')}) VALUES (${COLS.map(() => '?').join(',')})`;
  return execInsert(creds, sql, params);
}
