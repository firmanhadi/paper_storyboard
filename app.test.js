const { test } = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.STORYBOARD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'storyboard-'));
test('the Mac app only answers its own window', async () => {
  const s = await require('./server.js').start(0, { token: 'one-time-password' }), url = 'http://127.0.0.1:' + s.address().port + '/api/papers', ask = async h => (await fetch(url, { headers: h })).status;
  assert.equal(await ask({}), 403); assert.equal(await ask({ 'x-storyboard': '1' }), 403); assert.equal(await ask({ 'x-storyboard': 'one-time-password' }), 200);
  s.closeAllConnections(); s.close();
});
