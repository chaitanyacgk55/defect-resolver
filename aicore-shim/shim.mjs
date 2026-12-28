// aicore-shim — one sidecar, two listeners, so the prebuilt Defect Resolver
// bundle (which we cannot edit) works behind XSUAA and on SAP AI Core.
//
//  (A) INGRESS  http://0.0.0.0:INGRESS_PORT  (approuter -> here -> app on loopback)
//      The bundle refuses every request without a RESOLVER_TOKEN. The approuter
//      already did the interactive XSUAA login, so here we simply INJECT
//      `Authorization: Bearer <RESOLVER_TOKEN>` on every forwarded request. The
//      browser app then works through the Work Zone tile with no second sign-in
//      and no token to paste — exactly like the (auth-less) SAP Code Reviewer app.
//
//  (B) EGRESS   https://0.0.0.0:443  presenting a cert for `api.anthropic.com`
//      The bundle hard-codes `fetch("https://api.anthropic.com/v1/messages")`
//      with no base-URL override. A pod `hostAliases` entry points
//      api.anthropic.com -> 127.0.0.1, so that call lands here. We translate the
//      Anthropic Messages request into a SAP AI Core `/invoke` call (the SAME
//      deployment + resource group the SAP Code Reviewer uses) and stream back a
//      synthetic SSE response the bundle's reader understands. No model traffic
//      ever leaves AI Core; the app's ANTHROPIC_API_KEY is a dummy we ignore.
//
// No external npm deps — Node built-ins only.

import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';
import { runDefectBrainPrepass, isBrainEnabled } from './brain.mjs';
import { logLlmCall } from './hana.mjs';

const INGRESS_PORT = Number(process.env.INGRESS_PORT || 8080);
const EGRESS_PORT  = Number(process.env.EGRESS_PORT || 443);
const APP_HOST     = process.env.APP_HOST || '127.0.0.1';
const APP_PORT     = Number(process.env.APP_PORT || 8787);
const RESOLVER_TOKEN = process.env.RESOLVER_TOKEN || '';
const TLS_CERT = process.env.TLS_CERT || '/certs/tls.crt';
const TLS_KEY  = process.env.TLS_KEY  || '/certs/tls.key';

// SAP AI Core (SAP Generative AI Hub) — same contract the Code Reviewer uses.
const AICORE_AUTH_URL       = process.env.AICORE_AUTH_URL;
const AICORE_CLIENT_ID      = process.env.AICORE_CLIENT_ID;
const AICORE_CLIENT_SECRET  = process.env.AICORE_CLIENT_SECRET;
const AICORE_BASE_URL       = process.env.AICORE_BASE_URL;
const AICORE_DEPLOYMENT_ID  = process.env.AICORE_DEPLOYMENT_ID;
const AICORE_RESOURCE_GROUP = process.env.AICORE_RESOURCE_GROUP || 'default';
const ANTHROPIC_VERSION     = process.env.AICORE_ANTHROPIC_VERSION || 'bedrock-2023-05-31';
const MAX_TOKENS_CAP        = Number(process.env.AICORE_MAX_TOKENS || 32000);
// Governance-brain grounding of each analysis (best-effort). On by default when
// BRAIN_MCP_URL + BRAIN_API_KEY are set (from the brain-access secret).
const BRAIN_GROUNDING = !/^(off|false|0|no)$/i.test(String(process.env.BRAIN_GROUNDING || '').trim());

const log = (...a) => console.log('[shim]', ...a);

// ---------------------------------------------------------------- AI Core auth
let cachedToken = null;
let tokenExpiry = 0;
async function aicoreToken() {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  if (!AICORE_AUTH_URL || !AICORE_CLIENT_ID || !AICORE_CLIENT_SECRET) {
    throw new Error('AI Core credentials missing (AICORE_AUTH_URL / AICORE_CLIENT_ID / AICORE_CLIENT_SECRET)');
  }
  const basic = Buffer.from(`${AICORE_CLIENT_ID}:${AICORE_CLIENT_SECRET}`).toString('base64');
  const r = await fetch(`${AICORE_AUTH_URL}/oauth/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!r.ok) throw new Error(`AI Core auth failed: HTTP ${r.status} — ${(await r.text()).slice(0, 300)}`);
  const d = await r.json();
  cachedToken = d.access_token;
  tokenExpiry = Date.now() + (Number(d.expires_in) - 60) * 1000; // refresh 1 min early
  return cachedToken;
}

// ------------------------------------------------- Anthropic Messages -> AI Core
function normaliseContent(content) {
  // The bundle sends content as a plain string; AI Core accepts the string too.
  // If an array of blocks ever arrives, keep only text blocks' text.
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((b) => (typeof b === 'string' ? b : b && b.type === 'text' ? b.text : '')).join('');
  }
  return String(content ?? '');
}

async function callAiCore(body) {
  const token = await aicoreToken();
  const messages = (Array.isArray(body.messages) ? body.messages : []).map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: normaliseContent(m.content),
  }));
  // Best-effort governance-brain grounding: append verified facts to the system
  // prompt before the AI Core call. Any failure/timeout -> analysis proceeds as-is.
  let system = typeof body.system === 'string' ? body.system : '';
  let brainUsed = false;
  if (BRAIN_GROUNDING && isBrainEnabled()) {
    try {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      const { block, stats, skipped } = await runDefectBrainPrepass(system, lastUser ? lastUser.content : '');
      if (block) { system += block; brainUsed = true; log(`[brain] facts injected — ${stats}`); }
      else log(`[brain] skipped — ${skipped || 'none'}`);
    } catch (e) { log(`[brain] skipped — ${e.message}`); }
  }

  const payload = {
    anthropic_version: ANTHROPIC_VERSION,
    max_tokens: Math.min(Number(body.max_tokens) || 8192, MAX_TOKENS_CAP),
    messages,
  };
  if (system) payload.system = system;
  // NOTE: model / stream / thinking / output_config are intentionally dropped —
  // the AI Core deployment pins the model (claude-opus-4-8 via deccb24b09f3721c)
  // and `/invoke` is non-streaming; we re-stream the result as SSE below.

  const url = `${AICORE_BASE_URL}/v2/inference/deployments/${AICORE_DEPLOYMENT_ID}/invoke`;
  // Timing + outcome captured for the HDI audit row (LLM_GATEWAY_CALLS).
  const started = Date.now();
  let status = 0, usage = null, model = 'claude-opus-4-8', errorType = null;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'AI-Resource-Group': AICORE_RESOURCE_GROUP,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    status = r.status;
    const txt = await r.text();
    if (!r.ok) {
      try { errorType = JSON.parse(txt)?.error?.type || null; } catch { /* ignore */ }
      errorType = errorType || `http_${r.status}`;
      const err = new Error(`AI Core inference failed: HTTP ${r.status} — ${txt.slice(0, 500)}`);
      err.status = r.status;
      throw err;
    }
    let data;
    try { data = JSON.parse(txt); } catch { errorType = 'non_json_response'; throw new Error('AI Core returned non-JSON: ' + txt.slice(0, 300)); }
    usage = data.usage || null;
    model = data.model || model;
    const text = (data.content || []).filter((b) => b && b.type === 'text').map((b) => b.text).join('');
    return { text, model, stopReason: data.stop_reason || 'end_turn', usage, brainUsed };
  } catch (e) {
    if (!errorType) errorType = e.name || 'network_error';
    if (!status) status = e.status || 0;
    throw e;
  } finally {
    // Best-effort audit row; fire-and-forget so it never delays or breaks the call.
    logLlmCall({ calledAt: started, status, errorType, model, usage, durationMs: Date.now() - started })
      .then((r) => { if (r && r.ok) log('[audit] LLM_GATEWAY_CALLS +1'); else if (r && r.error) log(`[audit] skipped — ${r.error}`); })
      .catch(() => {});
  }
}

// --------------------------------------------------- SSE the bundle can parse
// The bundle's reader only looks at `data:` lines and switches on `event.type`
// (message_start -> model, content_block_delta/text_delta -> text, message_delta
// -> stop_reason, error -> throw). We emit exactly those frames.
function writeSse(res, obj) {
  res.write(`event: ${obj.type}\n`);
  res.write(`data: ${JSON.stringify(obj)}\n\n`);
}
function streamAnthropicSse(res, { text, model, stopReason }) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  });
  writeSse(res, { type: 'message_start', message: { model, role: 'assistant' } });
  writeSse(res, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
  writeSse(res, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } });
  writeSse(res, { type: 'content_block_stop', index: 0 });
  writeSse(res, { type: 'message_delta', delta: { stop_reason: stopReason } });
  writeSse(res, { type: 'message_stop' });
  res.end();
}

// ------------------------------------------------------------- (A) ingress
const ingress = http.createServer((req, res) => {
  const headers = { ...req.headers };
  delete headers.authorization;
  delete headers['x-resolver-token'];
  if (RESOLVER_TOKEN) headers.authorization = `Bearer ${RESOLVER_TOKEN}`;
  headers.host = `${APP_HOST}:${APP_PORT}`;
  const up = http.request({ host: APP_HOST, port: APP_PORT, method: req.method, path: req.url, headers }, (ur) => {
    res.writeHead(ur.statusCode || 502, ur.headers);
    ur.pipe(res);
  });
  up.on('error', (e) => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: `shim ingress -> app: ${e.message}` }));
  });
  req.pipe(up);
});

// ------------------------------------------------------------- (B) egress
const egress = https.createServer(
  { cert: readFileSync(TLS_CERT), key: readFileSync(TLS_KEY) },
  async (req, res) => {
    if (!/\/v1\/messages\/?$/.test((req.url || '').split('?')[0])) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ type: 'error', error: { type: 'not_found', message: `shim: no route for ${req.url}` } }));
    }
    let raw = '';
    try { for await (const c of req) raw += c; } catch { /* ignore */ }
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'shim: body is not JSON' } }));
    }
    try {
      const result = await callAiCore(body);
      // The bundle always sends stream:true; emit SSE. (Fallback: plain JSON.)
      if (body.stream) return streamAnthropicSse(res, result);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        id: 'msg_shim', type: 'message', role: 'assistant', model: result.model,
        content: [{ type: 'text', text: result.text }], stop_reason: result.stopReason, usage: result.usage,
      }));
    } catch (e) {
      log('egress error:', e.message);
      // Surface the error through the bundle: a non-2xx body is read as `detail`.
      res.writeHead(e.status && e.status >= 400 && e.status < 600 ? e.status : 502, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ type: 'error', error: { type: 'api_error', message: e.message } }));
    }
  }
);

ingress.listen(INGRESS_PORT, '0.0.0.0', () =>
  log(`ingress http on :${INGRESS_PORT} -> ${APP_HOST}:${APP_PORT} (RESOLVER_TOKEN injected: ${RESOLVER_TOKEN ? 'yes' : 'NO — set RESOLVER_TOKEN!'})`)
);
egress.listen(EGRESS_PORT, '0.0.0.0', () =>
  log(`egress https on :${EGRESS_PORT} for api.anthropic.com -> AI Core deployment=${AICORE_DEPLOYMENT_ID} group=${AICORE_RESOURCE_GROUP}`)
);

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { ingress.close(); egress.close(); process.exit(0); });
