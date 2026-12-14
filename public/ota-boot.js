'use strict';
// 앱(안드로이드 APK·컴퓨터용) 안에서만 쓰는 '스스로 업데이트' 시작 단계.
// 인터넷으로 받아 둔 더 새 게임 파일(ota.js가 받음)이 기기에 있으면, 앱에 든 파일 대신 그것으로 게임을 켠다.
// 화면 주소(앱 안 주소)는 그대로라서 저장한 세계·설정이 그대로 남는다. 받은 판이 두 번 연달아 제대로 안 켜지면 앱에 든 판으로 돌아간다.
// 웹(브라우저·홈 화면 앱)에서는 아무것도 하지 않는다. 웹은 sw.js가 늘 새 파일을 받는다.
(function () {
  if (window.__kwbOta) return; // 받아 둔 판으로 다시 쓴 화면 안: 이미 정해졌다
  var me = document.currentScript;
  var O = window.__kwbOta = { builtin: (me && me.getAttribute('data-v')) || '0', using: null, app: false, url: function (n) { return n; } };
  O.using = O.builtin;
  O.app = !!window.Capacitor || /Electron\//.test(navigator.userAgent);
  if (!O.app) return;
  O.newer = function (a, b) { a = String(a).split('.'); b = String(b).split('.'); for (var i = 0; i < Math.max(a.length, b.length); i++) { var x = +a[i] || 0, y = +b[i] || 0; if (x !== y) return x > y; } return false; };
  O.read = function () { try { return JSON.parse(localStorage.getItem('kwb-ota') || 'null'); } catch (e) { return null; } };
  O.write = function (m) { try { if (m) localStorage.setItem('kwb-ota', JSON.stringify(m)); else localStorage.removeItem('kwb-ota'); } catch (e) {} };
  O.db = function () { return new Promise(function (res, rej) { var r = indexedDB.open('kwb-ota', 1); r.onupgradeneeded = function () { r.result.createObjectStore('b'); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); };
  O.get = function (v) { return O.db().then(function (d) { return new Promise(function (res, rej) { var q = d.transaction('b', 'readonly').objectStore('b').get(v); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; }); }); };
  var m = O.read();
  if (!m || !m.v || m.bad === m.v || !O.newer(m.v, O.builtin) || /[?&]builtin=1/.test(location.search)) return;
  // 지난번에 이 판으로 켰는데 다 켜지기 전에 끝났다면 한 번 센다. 두 번이면 이 판은 버리고 앱에 든 판으로 켠다.
  if (m.try === m.v && m.ok !== m.v) { m.fails = (m.fails || 0) + 1; if (m.fails >= 2) { m.bad = m.v; O.write(m); return; } }
  m.try = m.v; O.write(m);
  O.using = m.v; O.loading = true;
  document.write('<plaintext hidden>'); // 앱에 든 판의 나머지(스크립트 포함)는 읽지 않고 멈춘다
  var TYPES = { js: 'text/javascript', css: 'text/css' };
  O.get(m.v).then(function (b) {
    var F = b && b.files; if (!F || typeof F['index.html'] !== 'string') throw new Error('받아 둔 게임 파일이 없습니다');
    var urls = {};
    Object.keys(F).forEach(function (n) { var ext = n.split('.').pop(); if (TYPES[ext]) urls[n] = URL.createObjectURL(new Blob([F[n]], { type: TYPES[ext] + ';charset=utf-8' })); });
    O.url = function (n) { return urls[n] || n; };
    var html = F['index.html'].replace(/(src|href)="([^"?#]+)"/g, function (all, at, n) { return urls[n] ? at + '="' + urls[n] + '"' : all; });
    O.loading = false;
    document.open(); document.write(html); document.close();
  }).catch(function (e) {
    console.warn('받아 둔 판으로 켜지 못해 앱에 든 판으로 켭니다', e);
    var mm = O.read() || m; mm.bad = m.v; O.write(mm); location.reload();
  });
})();
