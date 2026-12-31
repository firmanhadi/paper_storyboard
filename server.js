// Local edition of the paper storyboard. Run: node server.js   (or double-click "Start storyboard.command"; on Windows "Start storyboard.cmd")
// This file talks only to this computer (127.0.0.1), and the page is served with a policy that forbids the browser
// from contacting anything else. The one way to the internet is online.js. It is used for a paper whose author chose
// an online AI for it, and when the author asks to look up a DOI or to collect the open-access PDF of a published paper.
// Every other request stays on this computer.
const http = require('node:http'), fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os'), makeOnline = require('./online.js');

const env = (k, d) => process.env[k] || d;
const PORT = +env('STORYBOARD_PORT', 4870), OLLAMA = +env('STORYBOARD_OLLAMA_PORT', 11434), LMSTUDIO = +env('STORYBOARD_LMSTUDIO_PORT', 1234), ZOTERO = +env('STORYBOARD_ZOTERO_PORT', 23119);
const DIR = env('STORYBOARD_DIR', path.join(os.homedir(), 'PaperStoryboard')), APP = path.join(__dirname, 'prototype');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const FILES = new Set(['index.html', 'app.js', 'flow.js', 'learn.js', 'sample.js', 'fonts/fonts.css', 'fonts/nunito.woff2', 'fonts/serif.woff2']);
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src data: blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";

const fail = (status, code) => Object.assign(new Error(code), { status, code });

// Requests to other programs on this computer.
const local = (port, method, url, body, signal) => new Promise((ok, no) => {
  const data = body && JSON.stringify(body);
  const q = http.request({ host: '127.0.0.1', port, method, path: url, signal, headers: { 'Zotero-API-Version': '3', ...(data && { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }) } }, r => {
    const bits = []; r.on('data', b => bits.push(b)); r.on('error', no);
    r.on('end', () => { const text = Buffer.concat(bits).toString(); let json = null; try { json = JSON.parse(text); } catch {} ok({ status: r.statusCode, json, text }); });
  });
  q.on('error', no); q.end(data);
});

/* ---------- local AI (Ollama and LM Studio) ---------- */
// Ollama can also list models that run on its servers. Those are never used.
const remote = m => m.remote_host || m.remote_model || /[:-]cloud$/i.test(m.name);
const ollamaModels = async want => {
  let r; try { r = await local(OLLAMA, 'GET', '/api/tags'); } catch { return { on: false, list: [] }; }
  const names = (r.json?.models || []).filter(m => !remote(m)).map(m => m.name), list = [];
  for (const name of want ? names.filter(n => n === want || n === want + ':latest') : names) {
    const s = await local(OLLAMA, 'POST', '/api/show', { model: name }), can = s.json?.capabilities || [];
    if (!s.json?.remote_host && can.includes('completion')) list.push({ name, eyes: can.includes('vision'), via: 'ollama' });
  }
  return { on: true, list };
};
const lmStudioModels = async want => {
  if (!LMSTUDIO) return { on: false, list: [] };
  let r; try { r = await local(LMSTUDIO, 'GET', '/api/v0/models'); } catch { return { on: false, list: [] }; }
  if (r.status !== 200 || !Array.isArray(r.json?.data)) {
    try { r = await local(LMSTUDIO, 'GET', '/v1/models'); } catch { return { on: false, list: [] }; }
    if (r.status !== 200 || !Array.isArray(r.json?.data)) return { on: false, list: [] };
  }
  const items = r.json.data.filter(m => m?.id && m.type !== 'embeddings' && (m.type || !/embed/i.test(m.id)));
  const filtered = want ? items.filter(m => m.id === want) : items;
  const list = filtered.map(m => ({ name: m.id, eyes: m.type === 'vlm' || (!m.type && /vl|vision/i.test(m.id)), via: 'lmstudio', loaded: m.state === 'loaded' }))
    .sort((a, b) => Number(b.loaded) - Number(a.loaded));
  return { on: true, list };
};
const model = async wanted => {
  const want = process.env.STORYBOARD_MODEL;
  const [ol, lm] = await Promise.all([ollamaModels(want), lmStudioModels(want)]);
  if (!ol.on && !lm.on) return { state: 'off' };
  const list = [...ol.list, ...lm.list];
  const best = list.find(m => m.name === wanted) || list.find(m => m.loaded && m.eyes) || list.find(m => m.eyes) || list.find(m => m.loaded) || list[0];
  return best ? { state: 'on', ...best, all: list } : { state: 'none' };
};
const cleanImage = i => {
  if (typeof i === 'string' && /^[A-Za-z0-9+/=]+$/.test(i)) return i;
  if (i && typeof i.data === 'string' && /^[A-Za-z0-9+/=]+$/.test(i.data)) return { data: i.data, type: /^image\/(jpeg|png|webp|gif)$/.test(i.type) ? i.type : 'image/jpeg' };
  return null;
};
const ask = async (b, signal) => {
  if (typeof b?.prompt !== 'string' || !b.prompt) throw fail(400, 'bad_request');
  const images = Array.isArray(b.images) ? b.images.map(cleanImage).filter(Boolean) : [];
  if (b.who && b.who !== 'local') return online.ask({ ...b, images }, signal);
  const m = await model(b.model); if (m.state !== 'on') throw fail(503, 'model_' + m.state);
  if (images.length && !m.eyes) throw fail(422, 'no_eyes');
  if (m.via === 'lmstudio') {
    const content = images.length
      ? [...images.map(i => ({ type: 'image_url', image_url: { url: `data:${typeof i === 'string' ? 'image/jpeg' : i.type};base64,${typeof i === 'string' ? i : i.data}` } })), { type: 'text', text: b.prompt }]
      : b.prompt;
    const sys = b.json ? 'Return only valid JSON matching the requested schema, with no markdown fences or commentary.' : 'Return only the requested text with no preamble, analysis, or markdown commentary.';
    const r = await local(LMSTUDIO, 'POST', '/v1/chat/completions', { model: m.name, temperature: 0.2, messages: [{ role: 'system', content: sys }, { role: 'user', content }] }, signal);
    const c = r.json?.choices?.[0];
    if (r.status !== 200 || typeof c?.message?.content !== 'string') throw fail(502, 'model_error');
    return { text: c.message.content.replace(/^<think>[\s\S]*?<\/think>\s*/i, ''), truncated: c.finish_reason === 'length' };
  }
  const raw = images.map(i => typeof i === 'string' ? i : i.data);
  const r = await local(OLLAMA, 'POST', '/api/chat', { model: m.name, stream: false, think: false, ...(b.json && { format: 'json' }), options: { temperature: 0.2, num_ctx: 8192 }, messages: [{ role: 'user', content: b.prompt, ...(raw.length && { images: raw }) }] }, signal);
  if (r.status !== 200 || typeof r.json?.message?.content !== 'string') throw fail(502, 'model_error');
  return { text: r.json.message.content, truncated: r.json.done_reason === 'length' };
};

/* ---------- Zotero on this computer ---------- */
const zraw = async url => {
  let r; try { r = await local(ZOTERO, 'GET', '/api' + url); } catch { throw fail(503, 'zotero_off'); }
  if (r.status === 403) throw fail(503, 'zotero_locked');
  if (r.status !== 200 || !Array.isArray(r.json)) throw fail(502, 'zotero_error');
  return r.json.map(i => ({ key: i.key ?? i.id, ...i.data }));
};
const zbase = group => {
  if (!group) return '/users/0';
  if (!/^\d{1,12}$/.test(group)) throw fail(400, 'bad_request');
  return '/groups/' + group;
};
const zget = (url, group = '') => zraw(zbase(group) + url);
const NOT_WORKS = new Set(['attachment', 'note', 'annotation']);
const reference = (d, group = '') => ({
  key: d.key, group, title: d.title || '', year: (String(d.date || '').match(/\b(1[5-9]|20)\d\d\b/) || [''])[0],
  authors: (() => { const c = d.creators || [], a = c.filter(x => x.creatorType === 'author'); return (a.length ? a : c).map(x => ({ last: x.lastName || x.name || '', first: x.firstName || '' })); })(),
  where: d.publicationTitle || d.proceedingsTitle || d.bookTitle || d.publisher || d.university || d.repository || '', volume: d.volume || '', issue: d.issue || '', pages: d.pages || '', doi: d.DOI || ''
});
const collections = async () => {
  const cols = (await zget('/collections?limit=100')).map(c => ({ key: c.key, name: c.name || 'Collection', parent: c.parentCollection || '' })).sort((a, b) => a.name.localeCompare(b.name));
  let groups = [];
  try { groups = (await zraw('/users/0/groups')).map(g => ({ id: String(g.id ?? g.key), name: g.name || 'Group' })).sort((a, b) => a.name.localeCompare(b.name)); } catch {}
  return { collections: cols, groups };
};
const search = async (q, col = '', group = '') => {
  if (col && !/^[A-Z0-9]{8}$/.test(col)) throw fail(400, 'bad_request');
  const scope = col ? `/collections/${col}/items/top` : '/items/top';
  return (await zget(`${scope}?limit=25&sort=dateModified&direction=desc${q ? `&qmode=titleCreatorYear&q=${encodeURIComponent(q)}` : ''}`, group)).filter(d => !NOT_WORKS.has(d.itemType)).map(d => reference(d, group));
};
const highlights = async (key, group = '') => {
  if (!/^[A-Z0-9]{8}$/.test(key)) throw fail(400, 'bad_request');
  const files = (await zget(`/items/${key}/children?limit=100`, group)).filter(d => d.itemType === 'attachment'), out = [];
  for (const f of files) for (const a of await zget(`/items/${f.key}/children?limit=100`, group))
    if (a.itemType === 'annotation' && (a.annotationText || a.annotationComment)) out.push({ text: a.annotationText || '', comment: a.annotationComment || '', page: a.annotationPageLabel || '', order: a.annotationSortIndex || '' });
  return out.sort((a, b) => a.order < b.order ? -1 : 1);
};

/* ---------- papers, saved as files ---------- */
const NAME = /^[a-z0-9-]{1,60}$/;
const file = n => { if (!NAME.test(n)) throw fail(400, 'bad_request'); return path.join(DIR, n + '.json'); };
const revOf = async f => { try { return String((await fs.stat(f)).mtimeMs); } catch { return ''; } };
const papers = async () => {
  let names = []; try { names = (await fs.readdir(DIR)).filter(n => n.endsWith('.json') && NAME.test(n.slice(0, -5))); } catch {}
  const out = [];
  for (const n of names) try { const f = path.join(DIR, n), o = JSON.parse(await fs.readFile(f, 'utf8')); out.push({ file: n.slice(0, -5), title: String(o.title || ''), changed: (await fs.stat(f)).mtimeMs }); } catch {}
  return out.sort((a, b) => b.changed - a.changed);
};
const savePaper = async (n, base, body) => {
  const f = file(n), now = await revOf(f); if (now !== base) throw fail(409, 'changed_elsewhere');
  if (!Array.isArray(body?.sections) || !Array.isArray(body?.slips)) throw fail(400, 'bad_request');
  await fs.mkdir(path.join(DIR, 'backups'), { recursive: true, mode: 0o700 });
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // Once a day, keep the version from before today's first change.
  if (now) await fs.copyFile(f, path.join(DIR, 'backups', `${n}.${day}.json`), 1 /* never overwrite */).catch(() => {});
  await fs.writeFile(f + '.tmp', JSON.stringify(body, null, 1), { mode: 0o600 }); await fs.rename(f + '.tmp', f);
  return { rev: await revOf(f) };
};

/* ---------- published papers: looked up by DOI, their open-access PDFs kept beside the papers ---------- */
const PDFS = path.join(DIR, 'pdfs');
const doiOf = v => { const d = online.paper.tidy(v); if (!d) throw fail(400, 'doi_odd'); return d; };
const pdfFile = doi => path.join(PDFS, doi.replace(/[^a-z0-9.-]+/g, '_').slice(0, 150) + '.pdf');
const hasPdf = async doi => !!doi && !!(await revOf(pdfFile(doi)));
const lookupDoi = async (id, signal) => { const doi = doiOf(id), ref = await online.paper.lookup(doi, signal); if (!ref) throw fail(404, 'doi_unknown'); return { ref, pdf: await hasPdf(doi) }; };
const findDoi = async (q, signal) => { const ref = await online.paper.find(q, signal); return { ref, pdf: await hasPdf(ref?.doi) }; };
const getPdf = async (id, signal) => {
  const doi = doiOf(id), f = pdfFile(doi); if (await revOf(f)) return { saved: true };
  const v = await online.paper.pdf(doi, signal); if (!v) throw fail(404, 'pdf_none');
  await fs.mkdir(PDFS, { recursive: true, mode: 0o700 });
  await fs.writeFile(f + '.tmp', v.bytes, { mode: 0o600 }); await fs.rename(f + '.tmp', f);
  return { saved: true, from: v.from, size: v.bytes.length };
};
// Opens a saved PDF in the reader of this computer, or shows it in its folder. The app replaces this with its own way.
let show = (f, inFolder) => {
  const [cmd, args] = process.platform === 'darwin' ? ['open', inFolder ? ['-R', f] : [f]] : process.platform === 'win32' ? ['explorer.exe', [inFolder ? '/select,' + f : f]] : ['xdg-open', [inFolder ? path.dirname(f) : f]];
  require('node:child_process').spawn(cmd, args, { stdio: 'ignore' }).on('error', () => {});
};
const showPdf = async (id, inFolder) => { const f = pdfFile(doiOf(id)); if (!(await revOf(f))) throw fail(404, 'not_found'); show(f, !!inFolder); return { ok: true }; };

const BACKUP = /^[a-z0-9-]{1,60}\.(?:\d{4}-\d{2}-\d{2}|deleted-\d+)\.json$/;
const deletePaper = async n => {
  const f = file(n), now = await revOf(f); if (!now) throw fail(404, 'not_found');
  await fs.mkdir(path.join(DIR, 'backups'), { recursive: true, mode: 0o700 });
  await fs.copyFile(f, path.join(DIR, 'backups', `${n}.deleted-${Date.now()}.json`));
  await fs.unlink(f);
  return { ok: true };
};
const listBackups = async n => {
  if (!NAME.test(n)) throw fail(400, 'bad_request');
  const bdir = path.join(DIR, 'backups');
  let names = []; try { names = (await fs.readdir(bdir)).filter(x => x.startsWith(n + '.') && BACKUP.test(x)); } catch {}
  const out = [];
  for (const x of names) try { const st = await fs.stat(path.join(bdir, x)); out.push({ file: x, label: x.slice(n.length + 1, -5), changed: st.mtimeMs }); } catch {}
  return out.sort((a, b) => b.changed - a.changed);
};
const readBackup = async name => {
  if (!BACKUP.test(name)) throw fail(400, 'bad_request');
  const f = path.join(DIR, 'backups', name);
  if (!(await revOf(f))) throw fail(404, 'not_found');
  return { paper: JSON.parse(await fs.readFile(f, 'utf8')) };
};

/* ---------- requests from the page ---------- */
const read = req => new Promise((ok, no) => { const bits = []; let n = 0; req.on('data', b => { n += b.length; if (n > 60e6) { no(fail(413, 'too_large')); req.destroy(); } else bits.push(b); }); req.on('error', no); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(bits).toString())); } catch { no(fail(400, 'bad_request')); } }); });
const api = async (req, url, signal) => {
  const p = url.pathname.slice(5), one = p.match(/^papers\/([^/]+)$/), bks = p.match(/^papers\/([^/]+)\/backups$/), bk = p.match(/^backups\/([^/]+)$/);
  if (req.method === 'GET' && p === 'status') return { folder: DIR, pdfs: PDFS, model: await model(), online: await online.has() };
  if (req.method === 'POST' && p === 'key') { const b = await read(req); await online.setKey(b?.who, String(b?.key || '').trim()); return { online: await online.has() }; }
  if (req.method === 'POST' && p === 'ask') return ask(await read(req), signal);
  if (req.method === 'GET' && p === 'zotero/collections') return collections();
  if (req.method === 'GET' && p === 'zotero') return search((url.searchParams.get('q') || '').slice(0, 200), url.searchParams.get('collection') || '', url.searchParams.get('group') || '');
  if (req.method === 'GET' && p === 'highlights') return highlights(url.searchParams.get('key') || '', url.searchParams.get('group') || '');
  if (req.method === 'GET' && p === 'doi') return lookupDoi(url.searchParams.get('id'), signal);
  if (req.method === 'GET' && p === 'doi/find') return findDoi(url.searchParams.get('q'), signal);
  if (req.method === 'POST' && p === 'pdf') return getPdf((await read(req))?.doi, signal);
  if (req.method === 'POST' && p === 'pdf/show') { const b = await read(req); return showPdf(b?.doi, b?.folder); }
  if (req.method === 'POST' && p === 'pdf/have') { const b = await read(req); return { have: await Promise.all((Array.isArray(b?.dois) ? b.dois : []).slice(0, 500).map(d => hasPdf(online.paper.tidy(d)))) }; }
  if (req.method === 'GET' && p === 'papers') return papers();
  if (req.method === 'GET' && one) { const f = file(one[1]), rev = await revOf(f); if (!rev) throw fail(404, 'not_found'); return { rev, paper: JSON.parse(await fs.readFile(f, 'utf8')) }; }
  if (req.method === 'PUT' && one) return savePaper(one[1], String(req.headers['x-rev'] || ''), await read(req));
  if (req.method === 'DELETE' && one) return deletePaper(one[1]);
  if (req.method === 'GET' && bks) return listBackups(bks[1]);
  if (req.method === 'GET' && bk) return readBackup(bk[1]);
  throw fail(404, 'not_found');
};
let online = makeOnline(), secret = '1'; // the Mac app replaces this with a new password at every start
let queue = Promise.resolve(); // saves run one after another
const server = http.createServer(async (req, res) => {
  const send = (status, type, body) => { if (!res.destroyed) { res.writeHead(status, { 'Content-Type': type, 'Content-Security-Policy': POLICY, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' }); res.end(body); } };
  try {
    // Only this page may talk to this server: other websites open in the browser are refused.
    if (![`127.0.0.1:${server.address().port}`, `localhost:${server.address().port}`].includes(req.headers.host)) throw fail(403, 'forbidden');
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) {
      if (req.headers['x-storyboard'] !== secret) throw fail(403, 'forbidden');
      const stop = new AbortController(); res.on('close', () => stop.abort());
      const run = () => api(req, url, stop.signal), job = req.method === 'PUT' || req.method === 'DELETE' ? (queue = queue.catch(() => {}).then(run)) : run();
      return send(200, 'application/json', JSON.stringify(await job));
    }
    const f = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (req.method !== 'GET' || !FILES.has(f)) throw fail(404, 'not_found');
    send(200, TYPES[path.extname(f)], await fs.readFile(path.join(APP, f)));
  } catch (e) { send(e.status || 500, 'application/json', JSON.stringify({ code: e.status ? e.code : 'server_error' })); if (!e.status && e.name !== 'AbortError') console.error(e); }
});
const start = (port, parts) => new Promise((ok, no) => { if (parts) online = makeOnline(parts); if (parts?.token) secret = parts.token; if (parts?.show) show = parts.show; server.once('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
module.exports = { start };

if (require.main === module) {
  const opener = { darwin: ['open', []], win32: ['cmd', ['/c', 'start', '""']] }[process.platform] || ['xdg-open', []];
  const show = u => process.argv.includes('--open') && require('node:child_process').spawn(opener[0], [...opener[1], u], { stdio: 'ignore' }).on('error', () => {});
  const u = `http://127.0.0.1:${PORT}/`;
  start(PORT).then(() => { console.log(`Paper storyboard: ${u}\nPapers are saved in ${DIR}\nLeave this window open while you write. Close it to stop.`); show(u); })
    .catch(e => { if (e.code === 'EADDRINUSE') { console.log(`Already running at ${u}`); show(u); } else { console.error(e.message); process.exit(1); } });
}
