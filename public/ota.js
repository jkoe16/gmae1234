'use strict';
// 앱(안드로이드 APK·컴퓨터용) 안에서만: 인터넷이 되면 GitHub Pages에 올라간 새 게임 파일을 받아 기기에 넣어 둔다.
// 받은 판은 다음에 켤 때 ota-boot.js가 쓴다. 새 앱을 다시 깔지 않아도 게임이 새 버전으로 바뀐다.
// 받을 파일 목록과 버전은 Pages의 sw.js(CORE 목록·VERSION)를 그대로 쓴다. 저장한 세계는 건드리지 않는다.
(function () {
  const O = window.__kwbOta; if (!O || !O.app) return;
  const BASE = 'https://jkoe16.github.io/gmae1234/public/';
  const TEXT = /\.(js|css|html|webmanifest)$/, SKIP = { 'sw.js': 1, 'ota-boot.js': 1 };
  const put = (v, b) => O.db().then(d => new Promise((res, rej) => { const t = d.transaction('b', 'readwrite'), s = t.objectStore('b'); s.clear(); s.put(b, v); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }));
  const drop = () => O.db().then(d => new Promise(res => { const t = d.transaction('b', 'readwrite'); t.objectStore('b').clear(); t.oncomplete = t.onerror = () => res(); })).catch(() => {});
  const booted = () => typeof Sim !== 'undefined' && Sim.S && !document.getElementById('boot');
  const when = (ok, ms) => new Promise(res => { const t0 = Date.now(); const k = setInterval(() => { if (ok() || Date.now() - t0 > ms) { clearInterval(k); res(ok()); } }, 500); });

  // 새 앱을 깔아 앱에 든 판이 받아 둔 판보다 새것(또는 같은 것)이면 받아 둔 판은 지운다
  let m = O.read();
  if (m && m.v && !O.newer(m.v, O.builtin)) { O.write(null); drop(); m = null; }

  async function check() {
    if (!navigator.onLine) return;
    const get = async (n, kind) => { const r = await fetch(BASE + n, { cache: 'no-cache' }); if (!r.ok) throw new Error(n + ' ' + r.status); return kind === 'text' ? r.text() : r; };
    const sw = await get('sw.js', 'text');
    const vm = /VERSION\s*=\s*'kwb-([\d.]+)'/.exec(sw), cm = /CORE\s*=\s*\[([\s\S]*?)\]/.exec(sw);
    if (!vm || !cm) return;
    const v = vm[1], cur = O.read() || {};
    if (!O.newer(v, O.using)) return; // 지금 켠 판이 이미 최신
    if (cur.v === v) return; // 이미 받아 두었거나(다음에 켤 때 바뀜) 안 켜져서 버린 판
    const names = (cm[1].match(/'([^']+)'/g) || []).map(s => s.slice(1, -1)).filter(n => TEXT.test(n) && !SKIP[n]);
    if (names.indexOf('index.html') < 0 || names.indexOf('ui.js') < 0) return;
    const files = {};
    for (const n of names) files[n] = await get(n, 'text');
    if (files['index.html'].indexOf('ui.js') < 0) return;
    // 받는 사이 Pages가 또 바뀌었으면 섞인 판일 수 있으니 이번엔 넣지 않는다 (다음에 켤 때 다시 받는다)
    const sw2 = await get('sw.js', 'text'); if (sw2 !== sw) return;
    await put(v, { v, files, at: Date.now() });
    O.write({ v });
    bar(v);
  }

  function bar(v) {
    const b = document.createElement('div'); b.className = 'updbar'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>🆕 새 버전(v' + v + ')을 받았어요. 다음에 켤 때 바뀌어요.</span><button type="button" class="upd-go">지금 바꾸기</button><button type="button" class="upd-x" aria-label="나중에">×</button>';
    b.querySelector('.upd-x').addEventListener('click', () => b.remove());
    b.querySelector('.upd-go').addEventListener('click', async () => {
      // 지금 세계를 자동 저장 칸에 넣고 다시 켠다. 다시 켜지면 '이어하기'로 이어서 할 수 있다
      try { if (window.KWB && Sim.S && Sim.S.year > 0) await window.KWB.saveTo('auto', true); } catch (e) {}
      location.reload();
    });
    document.body.appendChild(b);
  }

  (async () => {
    if (!(await when(booted, 120000))) return;
    // 받아 둔 판으로 다 켜졌으면 '잘 켜짐'을 적는다 (ota-boot.js가 실패를 셀 때 씀)
    if (O.using !== O.builtin) { const c = O.read(); if (c && c.v === O.using) { c.ok = O.using; c.fails = 0; O.write(c); } }
    await new Promise(r => setTimeout(r, 4000)); // 켜자마자 받으면 처음 화면이 느려지므로 조금 기다린다
    try { await check(); } catch (e) { /* 인터넷이 끊겼거나 Pages가 답하지 않으면 다음에 켤 때 다시 본다 */ }
  })();
})();
