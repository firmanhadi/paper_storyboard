// Online AI services, used only for a paper whose author chose one of them.
// This file holds the only code in the storyboard that can reach the internet, and it can reach only these hosts.
const { execFile } = require('node:child_process'), fs = require('node:fs'), path = require('node:path');
const HOSTS = new Set(['api.anthropic.com', 'api.openai.com', 'dashscope-intl.aliyuncs.com', 'dashscope.aliyuncs.com', 'cn-hongkong.dashscope.aliyuncs.com', 'api.deepseek.com']);
// Alibaba Cloud keys work only in the region where they were made.
const QWEN = { singapore: 'dashscope-intl.aliyuncs.com', beijing: 'dashscope.aliyuncs.com', hongkong: 'cn-hongkong.dashscope.aliyuncs.com' };
const WHO = ['claude', 'openai', 'qwen', 'deepseek'];
const fail = (status, code) => Object.assign(new Error(code), { status, code });

/* ---------- keys: in the macOS Keychain, or on Windows in a file only the signed-in user can decrypt; never sent back to the page ---------- */
const SERVICE = 'Paper storyboard';
const security = (args, input) => new Promise((ok, no) => { const p = execFile('/usr/bin/security', args, (e, out) => e ? no(e) : ok(out)); p.stdin.on('error', () => {}); p.stdin.end(input); });
const keychain = {
  // -i reads the command from standard input, so the key never appears in the list of running programs.
  set: (who, key) => security(['-i'], `add-generic-password -U -s "${SERVICE}" -a ${who} -w ${key}\n`),
  get: async who => { try { return (await security(['find-generic-password', '-s', SERVICE, '-a', who, '-w'])).trim(); } catch { return ''; } },
  remove: async who => { try { await security(['delete-generic-password', '-s', SERVICE, '-a', who]); } catch {} }
};

// Windows: the app hands in the encryption that Windows ties to the signed-in user. Only the encrypted form reaches the file.
const sealed = (file, { encrypt, decrypt }) => {
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
  const write = o => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.new', JSON.stringify(o), { mode: 0o600 }); fs.renameSync(file + '.new', file); };
  return {
    set: async (who, key) => write({ ...read(), [who]: encrypt(key).toString('base64') }),
    get: async who => { try { return decrypt(Buffer.from(read()[who], 'base64')); } catch { return ''; } },
    remove: async who => { const o = read(); delete o[who]; write(o); }
  };
};
// Without the Mac Keychain or the app's encryption there is nowhere safe for a key, so none is kept.
const nowhere = { set: async () => { throw fail(500, 'keychain'); }, get: async () => '', remove: async () => {} };

module.exports = ({ keys = process.platform === 'darwin' ? keychain : nowhere, net = (...a) => fetch(...a) } = {}) => {
  const out = (url, o = {}) => {
    const u = new URL(typeof url === 'string' ? url : url.url || String(url));
    if (u.protocol !== 'https:' || !HOSTS.has(u.host)) throw fail(500, 'host_refused');
    return net(u.href, { ...o, redirect: 'error' });
  };
  const post = async (url, key, body, signal) => {
    let r; try { r = await out(url, { method: 'POST', signal, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) { throw e.name === 'AbortError' || e.status ? e : fail(503, 'no_internet'); }
    const v = await r.json().catch(() => null); if (r.ok) return v;
    throw reason(r.status, v?.error);
  };
  const reason = (status, e) => {
    const t = `${e?.code || ''} ${e?.type || ''} ${e?.message || ''}`;
    if (status === 401 || status === 403) return fail(422, 'bad_key');
    if (status === 402 || /insufficient_quota|credit|spend_limit|usage_limit|quota|overdue|arrear|billing/i.test(t)) return fail(422, 'no_credit');
    if (status === 404 || /model_not_found/i.test(t)) return fail(422, 'model_unknown');
    if (status === 429 || status === 529 || status === 503) return fail(422, 'rate_limited');
    return fail(502, 'model_error');
  };

  const imgOf = i => typeof i === 'string' ? { data: i, type: 'image/jpeg' } : { data: i.data, type: /^image\/(jpeg|png|webp|gif)$/.test(i.type) ? i.type : 'image/jpeg' };
  const claude = async (key, model, prompt, images, signal) => {
    let Anthropic; try { Anthropic = require('@anthropic-ai/sdk'); Anthropic = Anthropic.default || Anthropic; } catch { throw fail(503, 'sdk_missing'); }
    const client = new Anthropic({ apiKey: key, authToken: null, baseURL: 'https://api.anthropic.com', fetch: out });
    const content = [...images.map(imgOf).map(({ data, type }) => ({ type: 'image', source: { type: 'base64', media_type: type, data } })), { type: 'text', text: prompt }];
    try {
      // If a safety check declines by mistake, "fallbacks" lets another Claude model answer the same request.
      const r = await client.beta.messages.create({ model, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', messages: [{ role: 'user', content }] }, { signal });
      if (r.stop_reason === 'refusal') throw fail(422, 'refused');
      return { text: r.content.filter(b => b.type === 'text').map(b => b.text).join(''), truncated: r.stop_reason === 'max_tokens' };
    } catch (e) {
      if (e.code === 'refused' || e.code === 'host_refused') throw e;
      if (e instanceof Anthropic.APIUserAbortError) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw fail(422, 'bad_key');
      if (e instanceof Anthropic.NotFoundError) throw fail(422, 'model_unknown');
      if (e instanceof Anthropic.APIConnectionError) throw fail(503, 'no_internet');
      if (e instanceof Anthropic.APIError) throw reason(e.status, { type: e.type, message: e.message });
      throw e;
    }
  };
  const openai = async (key, model, prompt, images, signal) => {
    const r = await post('https://api.openai.com/v1/responses', key, { model, store: false, input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }, ...images.map(imgOf).map(({ data, type }) => ({ type: 'input_image', image_url: `data:${type};base64,${data}`, detail: 'auto' }))] }] }, signal);
    const parts = (r?.output || []).filter(o => o.type === 'message').flatMap(o => o.content || []);
    if (parts.some(p => p.type === 'refusal')) throw fail(422, 'refused');
    return { text: parts.filter(p => p.type === 'output_text').map(p => p.text).join(''), truncated: r?.status === 'incomplete' };
  };
  const qwen = async (key, model, prompt, images, signal, region) => {
    const r = await post(`https://${QWEN[region] || QWEN.singapore}/compatible-mode/v1/chat/completions`, key, { model, messages: [{ role: 'user', content: images.length ? [...images.map(imgOf).map(({ data, type }) => ({ type: 'image_url', image_url: { url: `data:${type};base64,${data}` } })), { type: 'text', text: prompt }] : prompt }] }, signal);
    const c = r?.choices?.[0]; return { text: typeof c?.message?.content === 'string' ? c.message.content : '', truncated: c?.finish_reason === 'length' };
  };
  const deepseek = async (key, model, prompt, images, signal) => {
    const r = await post('https://api.deepseek.com/chat/completions', key, { model, messages: [{ role: 'user', content: images.length ? [...images.map(imgOf).map(({ data, type }) => ({ type: 'image_url', image_url: { url: `data:${type};base64,${data}` } })), { type: 'text', text: prompt }] : prompt }] }, signal);
    const c = r?.choices?.[0]; return { text: typeof c?.message?.content === 'string' ? c.message.content : '', truncated: c?.finish_reason === 'length' };
  };

  return {
    has: async () => Object.fromEntries(await Promise.all(WHO.map(async w => [w, !!(await keys.get(w))]))),
    setKey: async (who, key) => {
      if (!WHO.includes(who)) throw fail(400, 'bad_request');
      if (!key) return keys.remove(who);
      if (!/^[A-Za-z0-9_.-]{16,400}$/.test(key)) throw fail(400, 'odd_key');
      try { await keys.set(who, key); } catch { throw fail(500, 'keychain'); }
      if (await keys.get(who) !== key) throw fail(500, 'keychain');
    },
    ask: async ({ who, model, region, prompt, images }, signal) => {
      if (!WHO.includes(who) || !/^[\w.:/-]{1,100}$/.test(model || '')) throw fail(400, 'bad_request');
      const key = await keys.get(who); if (!key) throw fail(422, 'no_key');
      return { claude, openai, qwen, deepseek }[who](key, model, prompt, images, signal, region);
    }
  };
};
module.exports.keychain = keychain; module.exports.sealed = sealed;
