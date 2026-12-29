// Builds the app. Run: npm run app      The finished files go to your Downloads folder (or OUT_DIR).
// One kind of Mac only: npm run app -- arm64 (Apple silicon) or x64 (Intel).
// Windows installer (64-bit, not signed): npm run app -- win      On a Windows PC, npm run app builds this one.
// Without Apple credentials the app works, but other Macs show a warning the first time (see PLAN.md).
// With a Developer ID certificate installed, run: SIGN=1 APPLE_KEYCHAIN_PROFILE=<name> npm run app
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { execFileSync, spawn } = require('node:child_process');
const here = __dirname, work = process.env.BUILD_DIR || path.join(process.platform === 'darwin' ? path.join(os.homedir(), 'Library/Caches') : process.env.LOCALAPPDATA || os.tmpdir(), 'paper-storyboard-build'), pkg = JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8'));
const FILES = ['desktop.js', 'server.js', 'online.js', 'doi.js', 'package-lock.json', 'prototype', 'app-files'], sign = process.env.SIGN === '1';

// Built outside this folder: it is in Dropbox, and the build tools are large.
fs.mkdirSync(work, { recursive: true });
for (const f of [...FILES, 'dist']) fs.rmSync(path.join(work, f), { recursive: true, force: true });
for (const f of FILES) fs.cpSync(path.join(here, f), path.join(work, f), { recursive: true });
// Electron files already downloaded to electron-zips are used as they are; otherwise the build downloads them.
const win = process.argv.includes('win') || process.platform !== 'darwin', os_ = win ? 'win32' : 'darwin';
const archs = win ? ['x64'] : ['arm64', 'x64'].filter(a => process.argv.length < 3 || process.argv.includes(a)), zips = path.join(work, 'electron-zips'), local = archs.every(a => fs.existsSync(path.join(zips, `electron-v45.8.2-${os_}-${a}.zip`)));
Object.assign(pkg, {
  devDependencies: { electron: '45.8.2', 'electron-builder': '26.18.0' },
  build: {
    appId: 'id.paperstoryboard.app', productName: pkg.productName, npmRebuild: false, ...(local ? { electronDist: zips } : {}),
    files: ['desktop.js', 'server.js', 'online.js', 'doi.js', 'prototype/**', '!prototype/*.test.js'],
    extraResources: [{ from: 'app-files/licenses', to: 'licenses' }],
    mac: { target: ['dmg'], category: 'public.app-category.productivity', ...(fs.existsSync(path.join(here, 'app-files/icon.png')) ? { icon: 'app-files/icon.png' } : {}), identity: sign ? undefined : '-', hardenedRuntime: sign, notarize: sign, gatekeeperAssess: false },
    win: { target: ['nsis'], ...(fs.existsSync(path.join(here, 'app-files/icon.png')) ? { icon: 'app-files/icon.png' } : {}) },
    nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, artifactName: 'Paper-Storyboard-Setup-${version}-${arch}.${ext}' },
    dmg: { title: '${productName}' }, artifactName: 'Paper-Storyboard-${version}-${arch}.${ext}',
    // Switches in Electron that would let other programs run code inside this app.
    electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, enableEmbeddedAsarIntegrityValidation: true, onlyLoadAppFromAsar: true }
  }
});
fs.writeFileSync(path.join(work, 'package.json'), JSON.stringify(pkg, null, 2));
const had = n => { try { return JSON.parse(fs.readFileSync(path.join(work, 'node_modules', n, 'package.json'), 'utf8')).version; } catch { return ''; } };
const want = { ...pkg.dependencies, ...pkg.devDependencies };
if (Object.keys(want).some(n => had(n) !== want[n])) execFileSync('npm', ['install', '--no-fund', '--no-audit'], { cwd: work, stdio: 'inherit', shell: process.platform === 'win32' });
// Each kind is built in its own folder; the two Mac kinds at the same time.
const build = arch => new Promise((ok, no) => {
  const t = Date.now(), p = spawn('node', ['node_modules/electron-builder/cli.js', win ? '--win' : '--mac', '--' + arch, '--publish', 'never', '-c.directories.output=dist/' + arch], { cwd: work, stdio: 'inherit' });
  p.on('error', no); p.on('exit', c => { console.log(arch, c ? 'failed' : 'built', 'in', Math.round((Date.now() - t) / 1000), 's'); c ? no(Error(arch)) : ok(arch); });
});
Promise.all(archs.map(build)).then(done => {
  const out = process.env.OUT_DIR || path.join(os.homedir(), 'Downloads'); fs.mkdirSync(out, { recursive: true });
  for (const arch of done) for (const f of fs.readdirSync(path.join(work, 'dist', arch)).filter(f => f.endsWith(win ? '.exe' : '.dmg'))) { fs.copyFileSync(path.join(work, 'dist', arch, f), path.join(out, f)); console.log('Ready:', path.join(out, f)); }
}).catch(() => process.exitCode = 1);
