// Run: node --test server.test.js     Ollama and Zotero are played by small stand-ins.
const test = require('node:test'), assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { ollama, lmstudio, zotero, seen } = require('./test-standins.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'storyboard-'));
const vault = new Map(), out = []; let answer; // stand-ins for the Keychain and the internet
const asked = [], opened = []; let web = () => new Response('', { status: 404 }); // stand-ins for the websites asked about published papers, and for the PDF reader
const net = async (url, o) => { if (o.method !== 'POST') { asked.push({ url: String(url), headers: new Headers(o.headers), body: o.body, redirect: o.redirect }); return web(String(url)); } out.push({ url: String(url), headers: new Headers(o.headers), body: JSON.parse(o.body) }); const [status, body] = answer; return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-should-retry': 'false' } }); };
let port, servers = [];
const get = (p, o = {}) => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, path: p, method: o.method || 'GET', headers: { host: `127.0.0.1:${port}`, 'x-storyboard': '1', ...o.headers } }, r => { let t = ''; r.on('data', b => t += b); r.on('end', () => { let j; try { j = JSON.parse(t); } catch {} ok({ status: r.statusCode, headers: r.headers, json: j, text: t }); }); }); q.on('error', no); q.end(o.body && JSON.stringify(o.body)); });
test.before(async () => {
  const o = await ollama(0), l = await lmstudio(0), z = await zotero(0);
  Object.assign(process.env, { STORYBOARD_OLLAMA_PORT: o.address().port, STORYBOARD_LMSTUDIO_PORT: l.address().port, STORYBOARD_ZOTERO_PORT: z.address().port, STORYBOARD_DIR: dir });
  const s = await require('./server.js').start(0, { net, show: (f, folder) => opened.push([f, folder]), lookup: async h => { if (h === 'gone.example.org') throw new Error('ENOTFOUND'); return [{ address: h === 'internal.example.org' ? '10.0.0.5' : '93.184.216.34', family: 4 }]; }, keys: { set: async (w, k) => void vault.set(w, k), get: async w => vault.get(w) || '', remove: async w => void vault.delete(w) } }); port = s.address().port; servers = [o, l, z, s];
});
test.after(() => { servers.forEach(s => { s.closeAllConnections(); s.close(); }); fs.rmSync(dir, { recursive: true }); });

test('page is served with a policy that forbids outside contact', async () => {
  const r = await get('/'); assert.equal(r.status, 200); assert.match(r.headers['content-security-policy'], /default-src 'none'.*connect-src 'self'/); assert.doesNotMatch(r.text, /https?:\/\//);
});
test('every script the page loads is served', async () => {
  for (const [, f] of (await get('/')).text.matchAll(/<script src="([^"]+)"/g)) assert.equal((await get('/' + f)).status, 200, f);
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

/* ---------- published papers by DOI ---------- */
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(3000, 32)]);
const page = (body, o = {}) => new Response(body, { status: 200, headers: { 'content-type': 'text/html' }, ...o }), data = v => new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } });
const to = url => new Response('', { status: 302, headers: { location: url } });
const WORK = { DOI: '10.1234/OPEN.1', title: ['Radar &amp; <i>ground</i>'], author: [{ family: 'Okoro', given: 'Ada B.' }, { family: 'Lind', given: 'Cy' }], issued: { 'date-parts': [[2020, 5]] }, 'container-title': ['Journal of Ground'], volume: '4', page: '1-9', abstract: '<jats:p>Abstract The ground sinks.</jats:p>' };
const SITES = [
  ['api.crossref.org/works/10.1234/open.1', () => data({ message: WORK })],
  ['api.crossref.org/works?rows=3&select=DOI,title,author,issued,container-title,volume,issue,page,type,publisher,abstract&query.bibliographic=', () => data({ message: { items: [{ ...WORK, DOI: '10.1234/other', title: ['Something else entirely about rivers'] }, WORK] } })],
  ['api.datacite.org/dois/10.5281/zenodo.7', () => data({ data: { attributes: { doi: '10.5281/zenodo.7', titles: [{ title: 'Port levelling data' }], creators: [{ familyName: 'Sato', givenName: 'Kei' }], publicationYear: 2021, publisher: 'Zenodo' } } })],
  ['api.openalex.org/works/doi:10.1234/open.1', () => data({ best_oa_location: { pdf_url: 'https://repo.example.org/files/a.pdf' }, locations: [], open_access: {} })],
  ['https://repo.example.org/files/a.pdf', () => new Response(PDF, { headers: { 'content-type': 'application/pdf' } })],
  ['https://doi.org/10.1234/page.2', () => to('http://journal.example.org/view/2')],
  ['https://journal.example.org/view/2', () => page('<html><head><meta content="/download/2.pdf?a=1&amp;b=2" name="citation_pdf_url"></head></html>')],
  ['https://journal.example.org/download/2.pdf?a=1&b=2', () => new Response(PDF, { headers: { 'content-type': 'application/octet-stream' } })],
  ['https://doi.org/10.1234/closed.3', () => page('<html><head><meta name="citation_pdf_url" content="https://journal.example.org/paywall.pdf"></head><body>Sign in</body></html>')],
  ['https://journal.example.org/paywall.pdf', () => new Response('<html>Please sign in to read this PDF</html>', { headers: { 'content-type': 'application/pdf' } })],
  ['api.openalex.org/works/doi:10.1234/trap.4', () => data({ locations: ['https://127.0.0.1/x.pdf', 'https://internal.example.org/x.pdf', 'https://gone.example.org/x.pdf', 'https://user:pw@repo.example.org/files/a.pdf', 'https://repo.example.org:8443/files/a.pdf', 'ftp://repo.example.org/files/a.pdf', 'file:///etc/passwd', 'https://hop.example.org/r'].map(pdf_url => ({ is_oa: true, pdf_url })) })],
  ['https://hop.example.org/r', () => to('https://localhost/x.pdf')]
];
const sites = url => (SITES.find(([k]) => url.includes(k)) || [0, () => new Response('', { status: 404 })])[1]();
const pdfs = path.join(dir, 'pdfs');
test('a DOI gives the reference, cleaned, from Crossref or DataCite', async () => {
  web = sites; asked.length = 0;
  const r = await get('/api/doi?id=' + encodeURIComponent('See https://doi.org/10.1234/OPEN.1.')); assert.equal(r.status, 200);
  assert.deepEqual(r.json, { ref: { doi: '10.1234/open.1', title: 'Radar & ground', year: '2020', authors: [{ last: 'Okoro', first: 'Ada B.' }, { last: 'Lind', first: 'Cy' }], where: 'Journal of Ground', volume: '4', issue: '', pages: '1-9', abstract: 'The ground sinks.' }, pdf: false });
  const z = (await get('/api/doi?id=10.5281/zenodo.7')).json.ref; assert.equal(z.title, 'Port levelling data'); assert.equal(z.year, '2021'); assert.equal(z.authors[0].last, 'Sato');
  assert.equal((await get('/api/doi?id=10.9999/nothing')).json.code, 'doi_unknown'); assert.equal((await get('/api/doi?id=hello')).json.code, 'doi_odd'); assert.equal((await post('pdf', { doi: '../../x' })).json.code, 'doi_odd');
});
test('a reference without a DOI is matched only when author, year and title agree', async () => {
  const good = (await get('/api/doi/find?q=' + encodeURIComponent('Okoro, A. B., & Lind, C. (2020). Radar and ground. Journal of Ground, 4, 1-9.'))).json; assert.equal(good.ref.doi, '10.1234/open.1');
  assert.equal((await get('/api/doi/find?q=' + encodeURIComponent('Okoro, A. B. (2020). Tide gauges of the northern coast. Coast Notes.'))).json.ref, null);
  assert.equal((await get('/api/doi/find?q=short')).json.ref, null);
});
test('an open-access PDF is found, checked and saved beside the papers, once', async () => {
  asked.length = 0; const r = await post('pdf', { doi: '10.1234/Open.1' }); assert.deepEqual(r.json, { saved: true, from: 'repo.example.org', size: PDF.length });
  assert.deepEqual(fs.readdirSync(pdfs), ['10.1234_open.1.pdf']); assert.ok(fs.readFileSync(path.join(pdfs, '10.1234_open.1.pdf')).equals(PDF));
  const n = asked.length; assert.deepEqual((await post('pdf', { doi: '10.1234/open.1' })).json, { saved: true }); assert.equal(asked.length, n);
  assert.deepEqual((await post('pdf/have', { dois: ['10.1234/open.1', 'https://doi.org/10.1234/OPEN.1', '10.1234/page.2', 'x'] })).json, { have: [true, true, false, false] });
  assert.equal((await get('/api/doi?id=10.1234/open.1')).json.pdf, true); assert.equal((await get('/api/status')).json.pdfs, pdfs);
});
test('the PDF named on the article page is followed, also through redirects', async () => {
  const r = await post('pdf', { doi: '10.1234/page.2' }); assert.deepEqual(r.json, { saved: true, from: 'journal.example.org', size: PDF.length }); assert.ok(fs.existsSync(path.join(pdfs, '10.1234_page.2.pdf')));
});
test('a paper behind a sign-in is not saved, and a web page is never kept as a PDF', async () => {
  const r = await post('pdf', { doi: '10.1234/closed.3' }); assert.equal(r.status, 404); assert.equal(r.json.code, 'pdf_none'); assert.equal(fs.readdirSync(pdfs).length, 2);
});
test('addresses on this computer or its network, sign-ins and odd ports are never fetched', async () => {
  asked.length = 0; assert.equal((await post('pdf', { doi: '10.1234/trap.4' })).json.code, 'pdf_none');
  const hosts = asked.map(q => new URL(q.url).host); assert.ok(hosts.includes('hop.example.org'));
  for (const bad of ['127.0.0.1', 'localhost', 'internal.example.org', 'gone.example.org', 'repo.example.org', 'repo.example.org:8443']) assert.ok(!hosts.includes(bad), bad);
});
test('a lookup sends the DOI and nothing about the author or the paper', async () => {
  assert.ok(asked.length > 3 && out.every(q => !/crossref|openalex|doi\.org/.test(q.url)));
  for (const q of asked) { assert.equal(q.body, undefined); assert.match(q.headers.get('user-agent'), /^PaperStoryboard \(/); assert.ok(!q.headers.get('cookie') && !q.headers.get('authorization') && !q.headers.get('referer')); assert.ok(q.url.startsWith('https://')); assert.notEqual(q.redirect, 'follow'); }
  assert.doesNotMatch(asked.map(q => q.url + q.headers.get('user-agent')).join(' '), /@|mailto|storyboard-[A-Za-z0-9]{6}/);
});
test('a saved PDF opens in the reader or shows in its folder; without internet the failure is named', async () => {
  assert.equal((await post('pdf/show', { doi: '10.1234/open.1' })).status, 200); assert.equal((await post('pdf/show', { doi: '10.1234/open.1', folder: true })).status, 200);
  assert.deepEqual(opened, [[path.join(pdfs, '10.1234_open.1.pdf'), false], [path.join(pdfs, '10.1234_open.1.pdf'), true]]);
  assert.equal((await post('pdf/show', { doi: '10.1234/closed.3' })).status, 404);
  web = () => { throw new TypeError('fetch failed'); };
  assert.equal((await get('/api/doi?id=10.1234/open.1')).json.code, 'no_internet'); assert.equal((await post('pdf', { doi: '10.1234/new.5' })).json.code, 'no_internet'); assert.equal((await get('/api/doi/find?q=' + encodeURIComponent('Okoro and Lind 2020 Radar and ground'))).json.code, 'no_internet');
  web = sites;
});
