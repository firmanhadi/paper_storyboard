// Run: node --test server.test.js     Ollama and Zotero are played by small stand-ins.
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { ollama, lmstudio, zotero, seen } = require('./test-standins.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'storyboard-'));
const vault = new Map(), out = []; let answer; // stand-ins for the Keychain and the internet
const net = async (url, o) => { out.push({ url: String(url), headers: new Headers(o.headers), body: JSON.parse(o.body) }); const [status, body] = answer; return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-should-retry': 'false' } }); };
let port, servers = [];
const get = (p, o = {}) => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, path: p, method: o.method || 'GET', headers: { host: `127.0.0.1:${port}`, 'x-storyboard': '1', ...o.headers } }, r => { let t = ''; r.on('data', b => t += b); r.on('end', () => { let j; try { j = JSON.parse(t); } catch {} ok({ status: r.statusCode, headers: r.headers, json: j, text: t }); }); }); q.on('error', no); q.end(o.body && JSON.stringify(o.body)); });
test.before(async () => {
  const o = await ollama(0), l = await lmstudio(0), z = await zotero(0);
  Object.assign(process.env, { STORYBOARD_OLLAMA_PORT: o.address().port, STORYBOARD_LMSTUDIO_PORT: l.address().port, STORYBOARD_ZOTERO_PORT: z.address().port, STORYBOARD_DIR: dir });
  const s = await require('./server.js').start(0, { net, keys: { set: async (w, k) => void vault.set(w, k), get: async w => vault.get(w) || '', remove: async w => void vault.delete(w) } }); port = s.address().port; servers = [o, l, z, s];
});
test.after(() => { servers.forEach(s => { s.closeAllConnections(); s.close(); }); fs.rmSync(dir, { recursive: true }); });

test('page is served with a policy that forbids outside contact', async () => {
  const r = await get('/'); assert.equal(r.status, 200); assert.match(r.headers['content-security-policy'], /default-src 'none'.*connect-src 'self'/); assert.doesNotMatch(r.text, /https?:\/\//);
});
test('other websites and stray paths are refused', async () => {
  assert.equal((await get('/api/status', { headers: { host: 'evil.example' } })).status, 403);
  assert.equal((await get('/api/status', { headers: { 'x-storyboard': '' } })).status, 403);
  for (const p of ['/../server.js', '/server.js', '/%2e%2e/server.js', '/api/papers/..%2fx', '/api/papers/.ssh']) assert.ok((await get(p)).status >= 400, p);
});
test('a cloud model is never chosen, and LM Studio local models work cleanly', async () => {
  const m = (await get('/api/status')).json.model; assert.equal(m.name, 'gemma4:12b'); assert.deepEqual(m.all.map(x => x.name), ['tiny:1b', 'gemma4:12b', 'qwen3.5-14b']);
  const r = await get('/api/ask', { method: 'POST', body: { prompt: 'Hello', images: ['QUJD'], json: true } });
  assert.equal(r.status, 200); assert.equal(seen.at(-1).model, 'gemma4:12b'); assert.deepEqual(seen.at(-1).messages[0].images, ['QUJD']); assert.equal(seen.at(-1).format, 'json');
  const lm = await get('/api/ask', { method: 'POST', body: { who: 'local', model: 'qwen3.5-14b', prompt: 'Rewrite this.' } });
  assert.equal(lm.status, 200); assert.equal(lm.json.text, 'Clean local answer.'); assert.equal(seen.at(-1).model, 'qwen3.5-14b');
});
test('Zotero search, collections, groups and highlights', async () => {
  const [a] = (await get('/api/zotero?q=radar')).json; assert.equal(a.title, 'Radar & ground'); assert.equal(a.year, '2020'); assert.deepEqual(a.authors.map(x => x.last), ['Okoro', 'Lind']);
  const c = (await get('/api/zotero/collections')).json; assert.equal(c.collections[0].name, 'Subsidence paper'); assert.equal(c.groups[0].name, 'Coast Lab');
  const [colItem] = (await get('/api/zotero?collection=CCCC1111')).json; assert.equal(colItem.key, 'AAAA1111');
  const [grpItem] = (await get('/api/zotero?group=99')).json; assert.equal(grpItem.title, 'Group coast study'); assert.equal(grpItem.group, '99');
  assert.equal((await get('/api/zotero?collection=../bad')).status, 400);
  const h = (await get('/api/highlights?key=AAAA1111')).json; assert.deepEqual(h.map(x => x.page), ['3', '11']); assert.equal(h[1].comment, 'use in gap');
  assert.equal((await get('/api/highlights?key=../x')).status, 400);
});
test('papers are saved, protected against overwriting, backed up, restored and deleted safely', async () => {
  const p = { title: 'T', sections: [], slips: [] }, put = (rev, body) => get('/api/papers/one', { method: 'PUT', body, headers: { 'x-rev': rev } });
  const a = await put('', p); assert.equal(a.status, 200); assert.equal((await put('', p)).status, 409);
  await new Promise(r => setTimeout(r, 15));
  const b = await put(a.json.rev, { ...p, title: 'T2' }); assert.equal(b.status, 200); assert.equal((await get('/api/papers/one')).json.paper.title, 'T2');
  const bks = (await get('/api/papers/one/backups')).json; assert.equal(bks.length, 1);
  assert.equal((await get('/api/backups/' + bks[0].file)).json.paper.title, 'T');
  assert.equal((await get('/api/backups/..%2fone.json')).status, 400);
  assert.deepEqual((await get('/api/papers')).json.map(x => x.title), ['T2']);
  assert.equal((await put(b.json.rev, { nope: 1 })).status, 400);
  assert.equal((await get('/api/papers/one', { method: 'DELETE' })).status, 200);
  assert.equal((await get('/api/papers/one')).status, 404);
  assert.equal((await get('/api/papers/one/backups')).json.length, 2);
});

const key = 'test-key-0123456789abcdef', post = (p, body) => get('/api/' + p, { method: 'POST', body });
const REPLIES = {
  claude: { type: 'message', role: 'assistant', id: 'm', model: 'claude-opus-5-6', stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: 'Hi' }], usage: {} },
  openai: { status: 'completed', output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'Hi' }] }] },
  qwen: { choices: [{ finish_reason: 'stop', message: { content: 'Hi' } }] },
  deepseek: { choices: [{ finish_reason: 'stop', message: { content: 'Hi' } }] }
};
test('nothing goes online unless the request names a service', async () => {
  await post('ask', { prompt: 'Secret' }); await post('ask', { who: 'local', model: 'tiny:1b', prompt: 'Secret' });
  assert.equal(out.length, 0); assert.equal(seen.at(-1).model, 'tiny:1b');
  await post('ask', { who: 'local', model: 'big:cloud', prompt: 'Secret' }); assert.equal(seen.at(-1).model, 'gemma4:12b');
  assert.equal((await post('ask', { who: 'elsewhere', model: 'x', prompt: 'x' })).status, 400);
  assert.equal((await post('ask', { who: 'claude', model: 'claude-opus-5-6', prompt: 'x' })).json.code, 'no_key'); assert.equal(out.length, 0);
});
test('keys are stored, never returned, and can be removed', async () => {
  assert.equal((await post('key', { who: 'openai', key: 'has "quotes" and spaces in it' })).json.code, 'odd_key');
  for (const who of ['claude', 'openai', 'qwen', 'deepseek']) await post('key', { who, key });
  const s = await get('/api/status'); assert.deepEqual(s.json.online, { claude: true, openai: true, qwen: true, deepseek: true }); assert.ok(!s.text.includes(key));
  await post('key', { who: 'qwen', key: '' }); assert.equal((await get('/api/status')).json.online.qwen, false); await post('key', { who: 'qwen', key });
});
test('each service gets its own request shape at its own address', async () => {
  const image = 'QUJD', hosts = { claude: 'https://api.anthropic.com/v1/messages', openai: 'https://api.openai.com/v1/responses', qwen: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', deepseek: 'https://api.deepseek.com/chat/completions' };
  for (const who of Object.keys(hosts)) {
    answer = [200, REPLIES[who]]; const r = await post('ask', { who, model: who === 'deepseek' ? 'deepseek-flash' : who + '-model', region: 'beijing', prompt: 'Read', images: [image] });
    assert.deepEqual(r.json, { text: 'Hi', truncated: false }, who); const q = out.at(-1);
    assert.ok(q.url.startsWith(hosts[who]), q.url); assert.equal(q.body.model, who === 'deepseek' ? 'deepseek-flash' : who + '-model'); assert.ok(JSON.stringify(q.body).includes(image)); assert.ok((q.headers.get('authorization') || '' + q.headers.get('x-api-key')).includes(key), who);
  }
  assert.equal(out.find(q => q.url.includes('openai')).body.store, false);
  // PNG image MIME types are preserved instead of forced to JPEG.
  answer = [200, REPLIES.claude];
  await post('ask', { who: 'claude', model: 'claude-model', prompt: 'Read PNG', images: [{ data: image, type: 'image/png' }] });
  assert.equal(out.at(-1).body.messages[0].content[0].source.media_type, 'image/png');
});
test('failures are named, and never contain the key', async () => {
  const say = async (who, status, error) => { answer = [status, who === 'claude' ? { type: 'error', error } : { error }]; const r = await post('ask', { who, model: 'm', prompt: 'x' }); assert.ok(!r.text.includes(key)); return r.json.code; };
  for (const who of ['claude', 'openai', 'qwen', 'deepseek']) { assert.equal(await say(who, 401, { type: 'authentication_error', message: 'no' }), 'bad_key', who); assert.equal(await say(who, 404, { type: 'not_found_error', message: 'no' }), 'model_unknown', who); assert.equal(await say(who, 429, { type: 'rate_limit_error', message: 'slow' }), 'rate_limited', who); }
  assert.equal(await say('openai', 429, { type: 'insufficient_quota', code: 'credit_balance_exhausted' }), 'no_credit'); assert.equal(await say('claude', 402, { type: 'billing_error', message: 'x' }), 'no_credit');
  answer = [200, { ...REPLIES.claude, stop_reason: 'refusal', content: [] }]; assert.equal((await post('ask', { who: 'claude', model: 'm', prompt: 'x' })).json.code, 'refused');
});
