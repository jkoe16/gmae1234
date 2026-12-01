'use strict';
// 한반도 월드박스 — 컴퓨터용 앱 껍데기 (Electron)
// www/ 안의 게임 파일을 app://game/ 주소로 열어 인터넷 없이 돌아간다.
// 주소가 늘 같아서 저장한 세계(IndexedDB)가 새 버전으로 덮어 깔아도 남는다.
const { app, BrowserWindow, protocol, net, shell, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

const WWW = path.join(__dirname, 'www');
let win = null;

function create() {
  win = new BrowserWindow({ width: 1400, height: 900, minWidth: 800, minHeight: 600, backgroundColor: '#0f2a3a', title: '한반도 월드박스', autoHideMenuBar: true, icon: path.join(WWW, 'icons', 'icon-512.png'), webPreferences: { contextIsolation: true, sandbox: true } });
  // 게임 밖 주소(업데이트 받기, GitHub 등)는 평소 쓰는 브라우저로 연다
  const outside = url => !url.startsWith('app://');
  win.webContents.setWindowOpenHandler(({ url }) => { if (outside(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (outside(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL('app://game/index.html');
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', req => {
    const u = new URL(req.url); let p = decodeURIComponent(u.pathname); if (p === '/' || p === '') p = '/index.html';
    const file = path.normalize(path.join(WWW, p));
    if (!file.startsWith(WWW)) return new Response('not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  create();
});
app.on('window-all-closed', () => app.quit());
