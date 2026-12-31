// The Mac and Windows app: a window around the same program that "Start storyboard.command" runs.
const { app, BrowserWindow, Menu, shell, dialog, safeStorage } = require('electron');
const path = require('node:path'), crypto = require('node:crypto');

// A test folder for papers also gets its own settings, so that tests never touch real ones.
if (process.env.STORYBOARD_DIR) app.setPath('userData', path.join(process.env.STORYBOARD_DIR, 'profile'));
const LINKS = new Set(['ollama.com', 'lmstudio.ai', 'www.zotero.org', 'claude.ai', 'platform.claude.com', 'platform.openai.com', 'modelstudio.console.alibabacloud.com', 'platform.deepseek.com', 'doi.org']);
let win = null, home = '';
const mac = process.platform === 'darwin';

const openLink = url => { try { const u = new URL(url); if (u.protocol === 'https:' && LINKS.has(u.host)) shell.openExternal(u.href); } catch {} };
const run = code => win?.webContents.executeJavaScript(code).catch(() => {});
const press = act => run(`document.querySelector('dialog[open]') || document.querySelector('.menu [data-act="${act}"]').click()`);

const menu = () => Menu.setApplicationMenu(Menu.buildFromTemplate([
  ...(mac ? [{ role: 'appMenu' }] : []),
  { label: 'File', submenu: [
    { label: 'New Paper', accelerator: 'CmdOrCtrl+N', click: () => press('new') }, { label: 'My Papers…', accelerator: 'CmdOrCtrl+O', click: () => press('papers') }, { label: 'Take a Draft Apart…', click: () => press('import-draft') }, { label: 'Sources and PDFs…', click: () => press('sources') }, { label: 'Understand a Source…', click: () => press('learn') },
    { type: 'separator' }, { label: 'Open Project File…', click: () => press('open-file') }, { label: 'Save Project File…', accelerator: 'CmdOrCtrl+Shift+S', click: () => press('save-file') }, { label: 'Save Text as Markdown…', accelerator: 'CmdOrCtrl+E', click: () => press('save-md') }, { label: 'Save Quarto Draft (.qmd)…', click: () => press('save-qmd') }, { label: 'Save BibTeX (.bib)…', click: () => press('save-bib') },
    { type: 'separator' }, { role: mac ? 'close' : 'quit' }] },
  { role: 'editMenu' },
  { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
  { role: 'windowMenu' },
  { role: 'help', submenu: [{ label: 'Set Up AI and Zotero', click: () => press('setup') }, ...(mac ? [] : [{ type: 'separator' }, { role: 'about' }])] }
]));

const open = () => {
  if (win) { if (win.isMinimized()) win.restore(); return win.focus(); }
  win = new BrowserWindow({ width: 1360, height: 900, minWidth: 420, minHeight: 500, title: 'Paper Storyboard', backgroundColor: '#8fb0ee', webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, spellcheck: true } });
  let saved = false;
  win.on('close', e => { // finish saving before the window goes
    if (saved) return; e.preventDefault(); saved = true;
    Promise.race([run('window.saveNow?.()'), new Promise(ok => setTimeout(ok, 3000))]).finally(() => { win?.close(); if (quitting) app.quit(); });
  });
  win.on('closed', () => win = null);
  win.loadURL(home);
};

let quitting = false;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', open);
  app.on('before-quit', () => quitting = true);
  app.on('window-all-closed', () => app.quit());
  // The window shows the storyboard and nothing else. Known links open in the normal browser.
  app.on('web-contents-created', (_, w) => {
    w.setWindowOpenHandler(({ url }) => { openLink(url); return { action: 'deny' }; });
    w.on('will-navigate', (e, url) => { if (new URL(url).origin !== new URL(home).origin) { e.preventDefault(); openLink(url); } });
    w.on('will-attach-webview', e => e.preventDefault());
  });
  app.whenReady().then(async () => {
    // A new password for every start: other programs and other users of this computer cannot read papers through the port.
    const token = crypto.randomBytes(32).toString('hex'), { start } = require('./server.js');
    // Windows has no Keychain: keys are encrypted for the signed-in Windows user and kept with the app's settings.
    const parts = { token, show: (f, inFolder) => inFolder ? shell.showItemInFolder(f) : shell.openPath(f), ...(process.platform === 'win32' && safeStorage.isEncryptionAvailable() && { keys: require('./online.js').sealed(path.join(app.getPath('userData'), 'keys.json'), { encrypt: k => safeStorage.encryptString(k), decrypt: b => safeStorage.decryptString(b) }) }) };
    let s; try { s = await start(4871, parts); } catch (e) { if (e.code !== 'EADDRINUSE') throw e; s = await start(0, parts); }
    home = `http://127.0.0.1:${s.address().port}/`;
    const { session } = require('electron'), ses = session.defaultSession;
    ses.setPermissionRequestHandler((_, permission, ok) => ok(permission === 'clipboard-sanitized-write'));
    ses.webRequest.onBeforeSendHeaders({ urls: [home + 'api/*'] }, (d, ok) => ok({ requestHeaders: { ...d.requestHeaders, 'x-storyboard': token } }));
    app.setAboutPanelOptions({ applicationName: 'Paper Storyboard', applicationVersion: app.getVersion(), credits: 'Cut, arrange, join and read a scientific paper.\nFonts: Nunito and Source Serif 4, SIL Open Font License.' });
    menu(); open(); app.on('activate', open);
  }).catch(e => { dialog.showErrorBox('Paper Storyboard could not start', String(e.message || e)); app.exit(1); });
}
