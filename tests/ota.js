// 한반도 월드박스 — 앱 스스로 업데이트(ota-boot.js·ota.js) 점검
// 헤드리스 Chromium에서 '안드로이드 앱 안'인 척(window.Capacitor)하고, GitHub Pages 주소는 가짜 새 판(v9.9.9)으로 바꿔 답한다.
//  1. 앱에 든 판으로 켜지고, 새 판을 받아 '새 버전을 받았어요' 띠가 뜬다
//  2. 다시 켜면 받은 판으로 켜지고, 그 전에 저장한 세계를 그대로 불러온다 (새 판에서 저장도 된다)
//  3. 인터넷이 끊겨도 받은 판으로 켜진다
//  4. 받은 판이 깨졌거나 두 번 연달아 안 켜지면 앱에 든 판으로 돌아간다
//  5. 새 앱을 깔아 앱에 든 판이 더 새것이면 받아 둔 판을 지운다
//  6. 웹(브라우저)에서는 아무것도 하지 않는다
//  7. 버전 숫자(index.html·sw.js·package.json)가 서로 같다
'use strict';
const path = require('path'), fs = require('fs');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const PORT = 3000 + Math.floor(Math.random() * 2000) + 3000;
const PUB = path.join(__dirname, '..', 'public');
const REMOTE = 'https://jkoe16.github.io/gmae1234/public/';
const NEWV = '9.9.9';
const fails = [];
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails.push(msg); };

// 가짜 Pages: public 그대로에 버전만 올리고 표시를 하나 넣는다
const remoteFile = n => {
  let t = fs.readFileSync(path.join(PUB, n), 'utf8');
  if (n === 'sw.js') t = t.replace(/VERSION = 'kwb-[\d.]+'/, "VERSION = 'kwb-" + NEWV + "'");
  if (n === 'sim/12-main.js') t += "\n;window.__REMOTE = '" + NEWV + "';\n";
  if (n === 'save-worker.js') t = t.replace("'use strict';", "'use strict';\nself.__REMOTE = 1;");
  return t;
};
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', webmanifest: 'application/manifest+json' };

(async () => {
  const pkg = require('../package.json').version;
  const sw = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8'), idx = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
  const swv = (/VERSION = 'kwb-([\d.]+)'/.exec(sw) || [])[1], idv = (/ota-boot\.js" data-v="([\d.]+)"/.exec(idx) || [])[1];
  console.log('7. 버전 숫자');
  ok(pkg === swv && pkg === idv, 'package.json ' + pkg + ' · sw.js ' + swv + ' · index.html ' + idv + ' 가 같음');

  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errs = []; let online = true, remoteHits = 0;
  const watch = p => {
    p.on('pageerror', e => errs.push('스크립트 오류: ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_(NAME|INTERNET|CONNECTION|TUNNEL|PROXY|FAILED)|status of 404/.test(m.text())) errs.push('콘솔 오류: ' + m.text()); });
  };
  const booted = p => p.waitForFunction(() => window.KWB && typeof Sim !== 'undefined' && Sim.S && Sim.S.sets.size > 0 && !document.getElementById('boot'), null, { timeout: 90000 });
  const E = () => errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : '';
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' }; });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await ctx.route(REMOTE + '**', r => {
      if (!online) return r.abort('internetdisconnected');
      remoteHits++;
      const n = r.request().url().slice(REMOTE.length).split('?')[0];
      if (!fs.existsSync(path.join(PUB, n))) return r.fulfill({ status: 404, body: 'no' });
      r.fulfill({ status: 200, headers: { 'content-type': (TYPES[n.split('.').pop()] || 'text/plain') + '; charset=utf-8', 'access-control-allow-origin': '*' }, body: remoteFile(n) });
    });
    const p = await ctx.newPage(); watch(p);
    const URL0 = 'http://localhost:' + PORT + '/#seed=20261214';
    const sig = () => { const S = Sim.S; let h = 0; for (const s of S.sets.values()) h = (h * 31 + Math.round(s.pop * 10) + s.fid * 7 + Math.round(s.x * 100)) | 0; return [S.year, S.season, S.sets.size, S.facs.size, h].join(','); };
    const st = () => p.evaluate(() => ({ app: window.__kwbOta && window.__kwbOta.app, using: window.__kwbOta && window.__kwbOta.using, builtin: window.__kwbOta && window.__kwbOta.builtin, remote: window.__REMOTE || null, meta: JSON.parse(localStorage.getItem('kwb-ota') || 'null') }));

    console.log('1. 앱에 든 판으로 켜고 새 판 받기');
    await p.goto(URL0); await booted(p);
    let s = await st();
    ok(s.app === true && s.using === pkg && !s.remote, '앱에 든 판(v' + pkg + ')으로 켜짐' + E());
    await p.evaluate(() => { for (let i = 0; i < 400; i++) Sim.update(1 / 15); });
    ok(await p.evaluate(() => KWB.saveTo('s1', true)) === true, '세계를 저장 1에 저장');
    const before = await p.evaluate(sig);
    await p.waitForSelector('.updbar', { timeout: 30000 });
    const barTxt = await p.evaluate(() => document.querySelector('.updbar').textContent);
    ok(/9\.9\.9/.test(barTxt), '띠가 뜸: ' + barTxt.trim().slice(0, 40));
    s = await st();
    ok(s.meta && s.meta.v === NEWV, '받은 판 기록: ' + JSON.stringify(s.meta));
    ok(errs.length === 0, '여기까지 오류 없음' + E());

    console.log('2. 다시 켜면 받은 판으로');
    await p.reload(); await booted(p); await p.waitForTimeout(1500);
    s = await st();
    ok(s.using === NEWV && s.remote === NEWV, '받은 판(v' + NEWV + ')으로 켜짐 (using ' + s.using + ', 표시 ' + s.remote + ')' + E());
    ok(await p.evaluate(() => !!document.getElementById('map') || document.querySelectorAll('canvas').length > 0), '화면이 그려짐');
    const loaded = await p.evaluate(() => KWB.loadFrom('s1'));
    ok(loaded === true && (await p.evaluate(sig)) === before, '전에 저장한 세계를 그대로 불러옴');
    await p.evaluate(() => { for (let i = 0; i < 200; i++) Sim.update(1 / 15); });
    ok(await p.evaluate(() => KWB.saveTo('s2', true)) === true, '받은 판에서 저장도 됨');
    const b2 = await p.evaluate(sig);
    ok(await p.evaluate(() => KWB.loadFrom('s2')) === true && (await p.evaluate(sig)) === b2, '받은 판에서 저장한 세계를 다시 불러옴');
    await p.waitForTimeout(5500);
    s = await st();
    ok(s.meta && s.meta.ok === NEWV, '잘 켜짐 표시: ' + JSON.stringify(s.meta));
    ok(!(await p.$('.updbar')), '이미 최신이라 띠가 다시 뜨지 않음');
    ok(errs.length === 0, '받은 판으로 도는 동안 오류 없음' + E());

    console.log('3. 인터넷 없이');
    online = false;
    await p.reload(); await booted(p); await p.waitForTimeout(6000);
    s = await st();
    ok(s.using === NEWV && s.remote === NEWV, '인터넷이 끊겨도 받은 판으로 켜짐' + E());
    online = true;

    console.log('4. 깨진 판·안 켜지는 판');
    await p.evaluate(() => localStorage.setItem('kwb-ota', JSON.stringify({ v: '9.9.10' }))); // 기록만 있고 파일이 없는 판
    await p.reload(); await booted(p);
    s = await st();
    ok(s.using === pkg && !s.remote && s.meta && s.meta.bad === '9.9.10', '파일이 없는 판은 버리고 앱에 든 판으로 켜짐 (' + JSON.stringify(s.meta) + ')');
    // Pages에 있는 9.9.9는 멀쩡한 새 판이므로 다시 받는다
    await p.waitForSelector('.updbar', { timeout: 30000 });
    s = await st();
    ok(s.meta && s.meta.v === NEWV && !s.meta.bad, '버린 판 대신 Pages의 새 판을 다시 받음 (' + JSON.stringify(s.meta) + ')');
    // '두 번 연달아 다 켜지기 전에 끝남'을 꾸민다
    await p.evaluate(v => localStorage.setItem('kwb-ota', JSON.stringify({ v, try: v, fails: 1 })), NEWV);
    await p.reload(); await booted(p);
    s = await st();
    ok(s.using === pkg && s.meta && s.meta.bad === NEWV, '두 번 연달아 안 켜진 판은 버리고 앱에 든 판으로 켜짐 (' + JSON.stringify(s.meta) + ')');

    console.log('5. 새 앱을 깔아 앱에 든 판이 더 새것');
    await p.evaluate(() => localStorage.setItem('kwb-ota', JSON.stringify({ v: '0.0.1' })));
    await p.reload(); await booted(p); await p.waitForTimeout(500);
    s = await st();
    ok(s.using === pkg && (!s.meta || s.meta.v !== '0.0.1'), '옛 판 기록을 지움 (' + JSON.stringify(s.meta) + ')');
    ok(errs.length === 0, '여기까지 오류 없음' + E());
    await ctx.close();

    console.log('6. 웹에서는 하지 않음');
    const ctx2 = await browser.newContext({ serviceWorkers: 'block' });
    await ctx2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    let hits2 = 0; await ctx2.route(REMOTE + '**', r => { hits2++; r.abort(); });
    const w = await ctx2.newPage(); watch(w);
    await w.goto(URL0); await booted(w); await w.waitForTimeout(6000);
    const ws = await w.evaluate(() => ({ app: window.__kwbOta && window.__kwbOta.app, bar: !!document.querySelector('.updbar') }));
    ok(ws.app === false && !ws.bar && hits2 === 0, '웹에서는 받지 않음 (Pages 요청 ' + hits2 + '번)' + E());
    await ctx2.close();
  } catch (e) {
    fails.push(String(e && e.stack || e)); console.error(e);
  } finally {
    await browser.close(); srv.kill();
  }
  console.log(fails.length ? '\n실패 ' + fails.length + '건' : '\n모두 통과');
  process.exit(fails.length ? 1 : 0);
})();
