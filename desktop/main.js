// XI: Forever Offline for Windows and Linux: a window around the live web app (https://xiforever.com/app/), so it is
// always the newest version without updating this program. Links to other sites open in your normal browser.
// Offline: the web app's service worker (scripts/sw.template.js) opens the copy it keeps, once it has opened online
// one time; before that, a small page that tries again. XIFO_APP_URL=... points it somewhere else (for testing).
const { app, screen, BrowserWindow, WebContentsView, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const http = require('http');

const APP_URL = process.env.XIFO_APP_URL || 'https://xiforever.com/app/';
const ORIGIN = new URL(APP_URL).origin;

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

// (2026-12-04) kenny-wong's World monitor (http://127.0.0.1:8870, run by the launcher while the world is up) in the app's
// Wiki > World: the web app says where that section is on screen (preload.js), and the monitor's own page is shown
// there in a view of its own. Only this PC's monitor, only for the app's own pages.
const MONITOR = 'http://127.0.0.1:8870/';
let monitorView = null;
let monitorLoaded = false;

function fromApp(e) {
  try { return new URL(e.senderFrame.url).origin === ORIGIN; } catch { return false; }
}

function monitorUp() {
  return new Promise((resolve) => {
    const req = http.get(MONITOR + 'api/program', { timeout: 800 }, (res) => { res.resume(); resolve(res.statusCode === 200); });
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.on('error', () => resolve(false));
  });
}

function hideMonitor() {
  if (monitorView) monitorView.setVisible(false);
}

function monitor() {
  if (monitorView) return monitorView;
  monitorView = new WebContentsView({ webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });
  const wc = monitorView.webContents;
  wc.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!url.startsWith(MONITOR)) { e.preventDefault(); shell.openExternal(url); } });
  wc.on('did-fail-load', (_e, code, _desc, _url, isMain) => { if (isMain && code !== -3) { monitorLoaded = false; hideMonitor(); } });
  win.contentView.addChildView(monitorView);
  monitorView.setVisible(false);
  return monitorView;
}

ipcMain.handle('monitor:show', async (e, rect) => {
  if (!fromApp(e) || !win) return false;
  if (!(await monitorUp())) { hideMonitor(); monitorLoaded = false; return false; }
  const v = monitor();
  const zoom = win.webContents.getZoomFactor();
  const n = (x) => Math.max(0, Math.round((Number(x) || 0) * zoom));
  const r = rect || {};
  v.setBounds({ x: n(r.x), y: n(r.y), width: n(r.width), height: n(r.height) });
  if (!monitorLoaded) {
    monitorLoaded = true;
    v.webContents.loadURL(MONITOR).catch(() => { monitorLoaded = false; hideMonitor(); });
  }
  v.setVisible(true);
  return true;
});
ipcMain.handle('monitor:hide', (e) => { if (fromApp(e)) hideMonitor(); });
ipcMain.handle('monitor:status', async (e) => ({ running: fromApp(e) ? await monitorUp() : false }));
function create() {
  // Fit a laptop work area and keep manual resizing down to the companion's compact layout.
  const area = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1280, Math.floor(area.width * .92)), height: Math.min(940, Math.floor(area.height * .92)),
    minWidth: Math.min(380, area.width), minHeight: Math.min(540, area.height),
    title: 'XI: Forever Offline', backgroundColor: '#0A1030', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.js') },
  });
  Menu.setApplicationMenu(null);
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('file:')) return;
    if (!url.startsWith(ORIGIN)) { e.preventDefault(); shell.openExternal(url); }
  });
  win.webContents.on('did-start-navigation', (d) => { if (d.isMainFrame && !d.isSameDocument) hideMonitor(); });
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMain) => {
    if (isMain && code !== -3) win.loadFile(path.join(__dirname, 'offline.html'), { query: { u: APP_URL } });
  });
  win.loadURL(APP_URL);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
