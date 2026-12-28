// brain.mjs — minimal MCP client for the s4pc clean-core governance brain plus a
// defect-analysis grounding pre-pass. Ported from the SAP Code Reviewer's
// brain-client.js / brain-prepass.js and adapted for free-text defect tickets.
//
// DESIGN RULE: grounding is an ENHANCEMENT, never a hard dependency. If the brain
// is not configured, unreachable, slow, or errors, every function degrades to an
// empty result and the analysis proceeds exactly as it would have.
//
// Auth: the key goes in `x-api-key` (NOT Authorization) — the s4pc Istio mesh
// reserves Authorization for JWT validation, so a bearer key there is rejected.

const PROTOCOL_VERSION = '2025-06-18';

function cfg() {
  return {
    url: process.env.BRAIN_MCP_URL || '',
    apiKey: process.env.BRAIN_API_KEY || '',
    authHeader: process.env.BRAIN_AUTH_HEADER || 'x-api-key',
    authPrefix: process.env.BRAIN_AUTH_PREFIX != null ? process.env.BRAIN_AUTH_PREFIX : '',
    timeoutMs: Number(process.env.BRAIN_TIMEOUT_MS || 9000),
  };
}
export function isBrainEnabled() { const c = cfg(); return Boolean(c.url && c.apiKey); }

// ── bounds so a grounding pass never hangs or floods the brain ──────────────
const MAX_OBJECTS = 12;
const MAX_API_REFS = 8;
const MAX_VERDICT = 400;
const MAX_SEARCH = 1800;
const PREPASS_BUDGET_MS = Number(process.env.BRAIN_PREPASS_BUDGET_MS || 12000);

let sessionId = null, connected = false, idc = 0;

function headers() {
  const c = cfg();
  const h = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  h[c.authHeader] = `${c.authPrefix}${c.apiKey}`;
  if (sessionId) h['Mcp-Session-Id'] = sessionId;
  return h;
}

function parseRpc(text) {
  const out = [];
  const tr = (text || '').trimStart();
  if (tr.startsWith('{') || tr.startsWith('[')) {
    try { const p = JSON.parse(tr); Array.isArray(p) ? out.push(...p) : out.push(p); } catch { /* SSE below */ }
  }
  if (!out.length) {
    let buf = [];
    const flush = () => { if (buf.length) { try { out.push(JSON.parse(buf.join('\n'))); } catch { /* ignore */ } buf = []; } };
    for (const line of (text || '').split(/\r?\n/)) {
      if (line.startsWith('data:')) buf.push(line.slice(5).replace(/^ /, ''));
      else if (line === '') flush();
    }
    flush();
  }
  return out.find((m) => m && (m.result !== undefined || m.error !== undefined)) || out[0] || null;
}

async function rpc(method, params, { notification = false } = {}) {
  const c = cfg();
  const body = { jsonrpc: '2.0', method };
  if (!notification) body.id = ++idc;
  if (params !== undefined) body.params = params;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), c.timeoutMs);
  let res;
  try { res = await fetch(c.url, { method: 'POST', headers: headers(), body: JSON.stringify(body), signal: ctrl.signal }); }
  finally { clearTimeout(timer); }
  const sid = res.headers.get('mcp-session-id');
  if (sid) sessionId = sid;
  if (notification) return null;
  const text = await res.text();
  if (!res.ok) throw new Error(`brain ${method} HTTP ${res.status}: ${text.slice(0, 200)}`);
  const msg = parseRpc(text);
  if (!msg) throw new Error(`brain ${method}: unparseable response`);
  if (msg.error) throw new Error(`brain ${method} error: ${msg.error.message || 'unknown'}`);
  return msg.result;
}

async function connect() {
  if (connected) return;
  await rpc('initialize', { protocolVersion: PROTOCOL_VERSION, capabilities: {}, clientInfo: { name: 'defect-resolver-shim', version: '1.0.0' } });
  try { await rpc('notifications/initialized', undefined, { notification: true }); } catch { /* non-fatal */ }
  connected = true;
}
function resetSession() { sessionId = null; connected = false; }

async function callTool(name, args = {}) {
  const attempt = async () => { await connect(); return rpc('tools/call', { name, arguments: args }); };
  try { return await attempt(); }
  catch (e) {
    if (/session/i.test(String(e.message)) || /HTTP 40[04]/.test(String(e.message))) { resetSession(); return attempt(); }
    throw e;
  }
}
function toolText(result) {
  if (!result) return '';
  if (result.structuredContent && typeof result.structuredContent === 'object') {
    try { return JSON.stringify(result.structuredContent); } catch { /* fall through */ }
  }
  const blocks = Array.isArray(result.content) ? result.content : [];
  return blocks.map((b) => (b && b.type === 'text' ? b.text : typeof b === 'string' ? b : '')).filter(Boolean).join('\n').trim();
}

export async function ping() {
  if (!isBrainEnabled()) return { ok: false, reason: 'not-configured' };
  try { resetSession(); await connect(); return { ok: true, sessionId }; }
  catch (e) { return { ok: false, reason: e.message }; }
}

// ── extraction from a free-text defect ticket ───────────────────────────────
const KEYWORDS = new Set(['SELECT', 'FROM', 'WHERE', 'ERROR', 'MESSAGE', 'FIELD', 'TABLE', 'VALUE', 'CLASS', 'METHOD', 'SAPUI5', 'HTTP', 'JSON', 'NULL', 'TRUE', 'FALSE']);

function clip(s, n) { s = String(s || '').trim(); return s.length > n ? s.slice(0, n) + ' …[truncated]' : s; }

// Light extra cleaning on top of the app's own masking before anything goes to
// the brain: drop emails and long digit runs from the search query.
function cleanQuery(s) {
  return String(s || '')
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, ' ')
    .replace(/\b\d{6,}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSapObjects(text) {
  const names = new Set();
  const add = (raw) => {
    if (!raw) return;
    const n = raw.toUpperCase().replace(/[^\w/]/g, '');
    if (!n || n.length < 3 || KEYWORDS.has(n)) return;
    if (/^[ZY]/.test(n)) return; // customer custom objects — the brain grounds SAP-standard ones
    names.add(n);
  };
  // CDS views (I_/C_/P_/R_…), API services, classes/interfaces, BAPIs, table-ish tokens.
  const res = [
    /\bAPI_[A-Z0-9_]{2,}\b/gi,
    /\b[ICPR]_[A-Za-z0-9]{3,}\b/g,
    /\b(?:cl|if)_[a-z0-9_]{2,}\b/gi,
    /\bBAPI_[A-Z0-9_]{2,}\b/gi,
    /\b[A-Z]{3,5}\d?\b/g, // table-like / tx-like all-caps (VBAK, BKPF, ME21N)
  ];
  for (const re of res) { let m; while ((m = re.exec(text)) !== null) add(m[0]); }
  return [...names].slice(0, MAX_OBJECTS);
}
function extractApiRefs(text) {
  const names = new Set();
  let m;
  const reApi = /\bAPI_[A-Z0-9_]{2,}\b/gi;
  while ((m = reApi.exec(text)) !== null) names.add(m[0].toUpperCase());
  const rev2 = /\/sap\/opu\/odata4?\/sap\/([A-Za-z0-9_]+)/g;
  while ((m = rev2.exec(text)) !== null) names.add(m[1].toUpperCase());
  return [...names].slice(0, MAX_API_REFS);
}

// ── main entry: ground a defect analysis ────────────────────────────────────
// `system` = the app's analysis instructions, `userText` = the (already app-masked)
// defect text. Returns { block, stats } — block is appended to the system prompt.
export async function runDefectBrainPrepass(system, userText) {
  if (!isBrainEnabled()) return { block: '', skipped: 'not-configured' };
  const text = `${userText || ''}\n${system || ''}`;
  const query = cleanQuery(userText || system || '');
  if (query.length < 12) return { block: '', skipped: 'too-little-signal' };

  const objects = extractSapObjects(text);
  const apis = extractApiRefs(text);

  const deadline = Date.now() + PREPASS_BUDGET_MS;
  const withinBudget = () => Date.now() < deadline;

  // 1) general governance grounding (always, if there is a real query)
  // 2) release-state for referenced SAP objects
  // 3) availability for referenced API services
  const [searchRes, objRes, apiRes] = await Promise.allSettled([
    callTool('search_brain', { query: clip(query, 600) }).then(toolText),
    Promise.allSettled(objects.map((n) => (withinBudget() ? callTool('check_object_release_state', { object_name: n }).then((r) => ({ n, t: toolText(r) })) : Promise.resolve(null)))),
    Promise.allSettled(apis.map((n) => (withinBudget() ? callTool('search_released_apis', { query: n }).then((r) => ({ n, t: toolText(r) })) : Promise.resolve(null)))),
  ]);

  const search = searchRes.status === 'fulfilled' ? searchRes.value : '';
  const releases = (objRes.status === 'fulfilled' ? objRes.value : [])
    .filter((r) => r && r.status === 'fulfilled' && r.value && r.value.t).map((r) => r.value);
  const apiHits = (apiRes.status === 'fulfilled' ? apiRes.value : [])
    .filter((r) => r && r.status === 'fulfilled' && r.value && r.value.t).map((r) => r.value);

  if (!search && !releases.length && !apiHits.length) return { block: '', skipped: 'brain-returned-nothing' };

  let block =
    '\n\n===== VERIFIED S/4HANA GOVERNANCE FACTS (AUTHORITATIVE — from the s4pc clean-core governance brain) =====\n' +
    "These come from the organization's S/4HANA Public Cloud governance service (released-API catalog,\n" +
    'object release states, clean-core/extensibility guidance, SAP Best Practices and prior delivery docs).\n' +
    'Treat them as CONFIRMED ground truth and prefer them over your own assumptions when you propose a\n' +
    'root cause or resolution. Do NOT recommend a modification to an unreleased/retired object; prefer a\n' +
    'released API or a clean-core extension point. Cite the relevant fact when it changes your answer.\n';
  if (search) block += `\n## Governance knowledge (semantic search)\n${clip(search, MAX_SEARCH)}\n`;
  if (releases.length) { block += '\n## Object release states\n'; for (const r of releases) block += `- ${r.n}: ${clip(r.t, MAX_VERDICT)}\n`; }
  if (apiHits.length) { block += '\n## SAP API availability (released-API catalog)\n'; for (const a of apiHits) block += `### ${a.n}\n${clip(a.t, MAX_VERDICT)}\n`; }
  block += '===== END VERIFIED GOVERNANCE FACTS =====\n';

  const stats = `search=${search ? 'yes' : 'no'}, objects=${releases.length}/${objects.length}, apis=${apiHits.length}/${apis.length}`;
  return { block, stats };
}
