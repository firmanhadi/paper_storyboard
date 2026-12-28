const { test } = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.STORYBOARD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'storyboard-'));
test('the Mac app only answers its own window', async () => {
  const s = await require('./server.js').start(0, { token: 'one-time-password' }), url = 'http://127.0.0.1:' + s.address().port + '/api/papers', ask = async h => (await fetch(url, { headers: h })).status;
  assert.equal(await ask({}), 403); assert.equal(await ask({ 'x-storyboard': '1' }), 403); assert.equal(await ask({ 'x-storyboard': 'one-time-password' }), 200);
  s.closeAllConnections(); s.close();
});
test('on Windows a key reaches its file only in encrypted form', async () => {
  const file = path.join(process.env.STORYBOARD_DIR, 'profile', 'keys.json'), flip = b => Buffer.from(b).map(x => x ^ 90); // stand-in for the encryption Windows provides
  const keys = require('./online.js').sealed(file, { encrypt: k => flip(Buffer.from(k)), decrypt: b => flip(b).toString() });
  assert.equal(await keys.get('claude'), '');
  await keys.set('claude', 'sk-test-0123456789abcdef'); await keys.set('openai', 'sk-other-0123456789abcdef');
  assert.equal(await keys.get('claude'), 'sk-test-0123456789abcdef'); assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /sk-test|sk-other/);
  await keys.remove('claude'); assert.equal(await keys.get('claude'), ''); assert.equal(await keys.get('openai'), 'sk-other-0123456789abcdef');
});
