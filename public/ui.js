(function () {
'use strict';
const { W, H, K, RANKS, SEASONS, GOV } = Sim;
const CW = W * K, CH = H * K;
const $ = id => document.getElementById(id);
const cv = $('map'); const vp = $('vp');
let ctx = cv.getContext('2d'); // 고을 그림을 미리 그려 둘 때 잠시 다른 캔버스로 바꿔 끼운다 (drawSettlement 참고)
const view = { s: 1, x: 0, y: 0, dpr: 1, cw: 800, ch: 800, fit: 1, cover: 1, init: false };
// 가장 멀리 봐도 지도가 화면을 꽉 채운다 (v3.8). 예전엔 지도 크기의 절반까지 줄일 수 있어, 지도 밖 빈 바다가 화면을 차지하고 땅은 작게 보였다.
// 이름표 크기 기준(view.fit)은 그대로 두고, 가장 작은 배율만 화면을 덮는 배율(view.cover)로 바꾼다. 지도 끝도 화면 안으로 끌려 들어오지 않는다
function minScale() { return view.cover; }
function maxScale() { return Math.max(view.cover * 1.5, view.fit * 5.5 * ZS); }
function clampView() {
  view.s = clamp(view.s, minScale(), maxScale());
  const mw = CW * view.s, mh = CH * view.s;
  view.x = mw >= view.cw ? clamp(view.x, view.cw - mw, 0) : (view.cw - mw) / 2;
  view.y = mh >= view.ch ? clamp(view.y, view.ch - mh, 0) : (view.ch - mh) / 2;
}
// '전체' 단추: 가장 멀리 본 화면을 땅 한가운데(조선 반도와 만주 사이)에 맞춘다
function wholeView() { view.s = minScale(); const c = Sim.ll(128.2, 40.2); view.x = view.cw / 2 - c[0] * K * view.s; view.y = view.ch / 2 - c[1] * K * view.s; clampView(); }
function resetView() { view.s = view.fit * 2.5 * ZS; const c = Sim.ll(127.2, 37.6); view.x = view.cw / 2 - c[0] * K * view.s; view.y = view.ch / 2 - c[1] * K * view.s; clampView(); }
let IS_MOBILE = false, curTab = 'status';
let sheetOpen = false;
// 휴대폰: 상황판은 아래에서 올라오는 판. 같은 탭을 다시 누르거나 ▾를 누르면 접힌다
function setSheet(on) { sheetOpen = !!on; document.documentElement.classList.toggle('sheet-open', sheetOpen); const x = $('sheet-x'); if (x) x.hidden = !sheetOpen; if (IS_MOBILE) requestAnimationFrame(fitMap); }
// 도구 설명은 지도 위에 잠깐 띄웠다가 흐려진다
let tipT = 0; function showTip(t) { const el = document.getElementById('tool-tip'); el.textContent = t; el.classList.remove('fade'); clearTimeout(tipT); tipT = setTimeout(() => el.classList.add('fade'), 5000); }
function fitMap() { if (!IS_MOBILE) { document.documentElement.style.removeProperty('--mapH'); return; } const vp = document.getElementById('vp'), tabs = document.getElementById('mtabs'); if (!vp) return; const top = vp.getBoundingClientRect().top + scrollY, short = document.documentElement.classList.contains('short');
  // 가로로 눕힌 휴대폰: 상황판을 열면 오른쪽에 붙으므로 아래 띠만큼 뺄 필요가 없다
  const bar = (short && sheetOpen) ? 0 : (tabs ? tabs.offsetHeight + 14 : 64);
  document.documentElement.style.setProperty('--mapH', Math.max(short ? 160 : 320, Math.round(innerHeight - top - bar - 8)) + 'px'); }
function mobileTab(t, tap) { if (IS_MOBILE && t) { if (tap && t === curTab && sheetOpen) setSheet(false); else setSheet(true); } if (t) curTab = t; if (t === 'sel' && !IS_MOBILE && document.documentElement.classList.contains('drawer-off') && !document.fullscreenElement && !document.documentElement.classList.contains('fullmap')) document.documentElement.classList.remove('drawer-off'); document.querySelectorAll('#mtabs [data-mt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mt === curTab ? 'true' : 'false')); document.querySelectorAll('.side > .card').forEach(c => c.classList.toggle('on', c.dataset.pane === curTab)); }
function applyMobile() { const m = innerWidth <= 900 || (matchMedia('(pointer: coarse)').matches && innerWidth < 1100); IS_MOBILE = m; document.documentElement.classList.toggle('mobile', m);
  // 높이가 낮은 가로 화면(휴대폰을 눕힘): 위쪽 띠를 한 줄로 줄이고 상황판은 오른쪽에 연다
  document.documentElement.classList.toggle('short', m && innerHeight < 560 && innerWidth > innerHeight); if (!m) setSheet(false); mobileTab(); requestAnimationFrame(fitMap); }
// 프레임 지키기: 화면이 버거우면 그리는 해상도를 자동으로 낮췄다가, 여유가 생기면 다시 올린다 (dynScale 0.5~1)
let dynScale = 1;
function resize(force) {
  applyMobile();
  const r = vp.getBoundingClientRect(); if (r.width < 10 || r.height < 10) return;
  // 화면 크기가 바뀌면(휴대폰을 돌리거나 창 크기를 바꾸면) 보던 곳이 화면 가운데에 그대로 남게 한다.
  // 예전엔 확대 배율만 바꾸고 위치는 옛 화면 기준으로 남겨, 좁은 화면이 되면 지도가 빈 바다로 밀려났다
  const wcx = (view.cw / 2 - view.x) / view.s, wcy = (view.ch / 2 - view.y) / view.s;
  const dp = window.devicePixelRatio || 1; view.ldpr = [0.75, Math.min(1, dp), Math.min(1.5, dp), Math.min(3, dp)][cfg.res] || 1; view.dpr = view.ldpr * (cfg.auto ? dynScale : 1); view.cw = r.width; view.ch = r.height;
  cv.width = Math.round(r.width * view.dpr); cv.height = Math.round(r.height * view.dpr);
  const oldFit = view.fit; view.fit = Math.min(r.width / CW, r.height / CH); view.cover = Math.max(r.width / CW, r.height / CH);
  if (!view.init) { resetView(); view.init = true; } else { view.s *= view.fit / oldFit; view.x = view.cw / 2 - wcx * view.s; view.y = view.ch / 2 - wcy * view.s; }
  clampView();
}
function zoomAt(mx, my, f) { const ns = clamp(view.s * f, minScale(), maxScale()); const k = ns / view.s; view.x = mx - (mx - view.x) * k; view.y = my - (my - view.y) * k; view.s = ns; clampView(); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 지도 위 글자(고을·산·배·군대 이름표)는 지도와 함께 커지는데, 많이 확대하면 화면에서 세 배 가까이 커졌다 (v3.8).
// 화면에서 기본 크기의 1.3배를 넘지 않게 지도 좌표 글자 크기를 줄인다. 0.5px 단위로 끊어 이름표 그림 저장(LBL)이 불어나지 않게 한다
function lz(b) { return Math.round(b * Math.min(1, 1.3 / view.s) * 2) / 2; }
const ZS = Sim.H / 221;
const GEO = [['백두산', 128.08, 42.06, 'm'], ['관모봉', 129.2, 41.8, 'm'], ['개마고원', 127.4, 40.85, 'm'], ['묘향산', 126.2, 40.05, 'm'], ['금강산', 128.15, 38.7, 'm'], ['설악산', 128.47, 38.17, 'm'], ['오대산', 128.6, 37.85, 'm'], ['태백산', 128.92, 37.15, 'm'], ['소백산', 128.48, 37.0, 'm'], ['속리산', 127.87, 36.59, 'm'], ['덕유산', 127.75, 35.91, 'm'], ['지리산', 127.73, 35.39, 'm'], ['한라산', 126.53, 33.42, 'm'], ['압록강', 125.4, 40.48, 'r'], ['두만강', 129.6, 42.38, 'r'], ['대동강', 125.95, 39.25, 'r'], ['청천강', 125.9, 39.75, 'r'], ['한강', 127.0, 37.62, 'r'], ['임진강', 127.0, 37.95, 'r'], ['금강', 127.0, 36.32, 'r'], ['낙동강', 128.55, 35.75, 'r'], ['영산강', 126.75, 35.1, 'r'], ['섬진강', 127.55, 35.25, 'r'], ['남강', 128.05, 35.3, 'r'], ['요하', 122.6, 41.5, 'r'], ['송화강', 126.5, 44.6, 'r'], ['목단강', 129.45, 45.1, 'r'], ['혼강', 125.8, 41.65, 'r'], ['천산', 123.0, 40.65, 'm'], ['장광재령', 128.6, 44.35, 'm'], ['완다산', 131.4, 45.35, 'm'], ['만주 벌판', 124.3, 44.0, 'p'], ['요동', 122.9, 40.2, 'p'], ['연해주', 131.6, 44.6, 'p'], ['대마도', 129.36, 34.62, 'p'], ['규슈', 130.8, 33.2, 'p'], ['시코쿠', 133.6, 33.75, 'p'], ['혼슈', 139.2, 36.9, 'p'], ['기내', 135.75, 34.85, 'p'], ['에조', 142.8, 43.4, 'p'], ['가라후토', 142.6, 48.6, 'p'], ['흑룡강', 131.5, 49.6, 'p'], ['울릉도', 130.87, 37.66, 'p'], ['독도', 131.87, 37.36, 'p'], ['후지산', 138.73, 35.42, 'm'], ['대흥안령', 121.6, 49.2, 'm'], ['산동', 118.6, 36.4, 'p'], ['탐라', 126.55, 33.62, 'p'], ['태항산', 114.85, 37.6, 'm'], ['연산', 117.5, 40.75, 'm'], ['태산', 117.1, 36.4, 'm'], ['황하', 116.6, 36.55, 'r'], ['회수', 117.4, 33.15, 'r'], ['장강', 117.8, 31.15, 'r'], ['시라무렌', 119.0, 43.55, 'r'], ['화북 평원', 116.0, 37.8, 'p'], ['요서', 119.6, 41.2, 'p'], ['거란 초원', 118.3, 44.6, 'p'], ['몽골 고원', 115.8, 47.5, 'p'], ['회수 유역', 117.0, 33.6, 'p'], ['강남', 118.0, 30.9, 'p']].map(g => { const p = Sim.ll(g[1], g[2]); return [g[0], p[0], p[1], g[3]]; }).concat(Sim.GEO_LAKES.map(l => { const p = Sim.ll(l[1], l[2]); return [l[0], p[0], p[1] + 1.8, 'l']; }));
// ---------- settings ----------
const SET_ROWS = [
  ['fps', '프레임 제한', [[30, '30'], [60, '60'], [120, '120'], [240, '240'], [0, '무제한']]],
  ['res', '렌더 해상도', [[0, '낮음'], [1, '보통'], [2, '높음'], [3, '최고']]],
  ['terrain', '지형 품질', [[3, '낮음'], [4, '보통'], [6, '높음']]],
  ['fx', '전투 효과', [[0, '끔'], [1, '보통'], [2, '많이']]],
  ['detail', '병사 모습', [[0, '간단'], [1, '자세히']]],
  ['labels', '이름표', [[0, '적게'], [1, '보통'], [2, '많이']]],
  ['fire', '불·연기', [[0, '끔'], [1, '켬']]],
  ['tint', '날씨·계절 색', [[0, '끔'], [1, '켬']]],
  ['terr', '영토 색칠', [[0, '끔'], [1, '켬']]],
  ['smooth', '부드러운 확대', [[0, '끔'], [1, '켬']]],
  ['auto', '프레임 지키기', [[1, '켬'], [0, '끔']]],
  ['showFps', 'FPS 표시', [[0, '끔'], [1, '켬']]]
];
const PRESETS = {
  low: { fps: 30, res: 0, terrain: 3, fx: 0, detail: 0, labels: 0, fire: 0, tint: 0, terr: 1, smooth: 0 },
  mid: { fps: 60, res: 1, terrain: 4, fx: 1, detail: 1, labels: 1, fire: 1, tint: 1, terr: 1, smooth: 1 },
  high: { fps: 120, res: 3, terrain: 6, fx: 2, detail: 1, labels: 2, fire: 1, tint: 1, terr: 1, smooth: 1 }
};
const IS_TOUCH = matchMedia('(pointer: coarse)').matches;
function defaultCfg() { return Object.assign({ preset: IS_TOUCH ? 'mid' : 'high', showFps: 0, auto: 1, vMaster: 0.7, vBgm: 0.5, vSfx: 0.7 }, PRESETS[IS_TOUCH ? 'mid' : 'high']); }
let cfg = defaultCfg();
try { const sv = JSON.parse(localStorage.getItem('wbx-settings') || 'null'); if (sv && typeof sv === 'object') cfg = Object.assign(defaultCfg(), sv); } catch (e) {}
if (![3, 4, 6].includes(cfg.terrain)) cfg.terrain = cfg.terrain > 6 ? 6 : 4;
// 지형 그림은 칸 하나를 TK×TK 픽셀로 그린다. 지도가 넓어 그림이 너무 커지면(메모리·첫 로딩) 1,200만 픽셀 안으로 줄인다.
const tkFor = q => Math.max(3, Math.min(q, Math.floor(Math.sqrt(12e6 / (W * H)))));
let TK = tkFor(cfg.terrain);
function saveCfg() { try { localStorage.setItem('wbx-settings', JSON.stringify(cfg)); } catch (e) {} }
function matchPreset() { for (const k in PRESETS) { const p = PRESETS[k]; if (Object.keys(p).every(q => p[q] === cfg[q])) return k; } return 'custom'; }
function applyCfg(changed) {
  if (!changed || changed.includes('terrain')) { if (TK !== tkFor(cfg.terrain)) { TK = tkFor(cfg.terrain); renderTerrain(); } }
  if (changed && changed.includes('terrain') && terrF && terrF !== terrFFor()) { terrVerDrawn = -1; bgKey = ''; }
  if (changed && changed.includes('auto')) dynScale = 1;
  if (!changed || changed.includes('res') || changed.includes('auto')) resize(true);
  $('fpsbox').hidden = !cfg.showFps;
  applyVolume(); saveCfg(); renderSettings();
}
function renderSettings() {
  document.querySelectorAll('#set-preset [data-preset]').forEach(b => b.setAttribute('aria-pressed', b.dataset.preset === cfg.preset ? 'true' : 'false'));
  $('set-rows').innerHTML = SET_ROWS.map(([k, label, opts]) => '<div class="srow"><span>' + label + '</span><div class="seg" role="group" aria-label="' + label + '">' + opts.map(([v, n]) => '<button type="button" data-set="' + k + ':' + v + '" aria-pressed="' + (cfg[k] === v) + '">' + n + '</button>').join('') + '</div></div>').join('');
  for (const k of ['vMaster', 'vBgm', 'vSfx']) { const id = { vMaster: 'v-master', vBgm: 'v-bgm', vSfx: 'v-sfx' }[k]; $(id).value = Math.round(cfg[k] * 100); $(id + '-v').textContent = Math.round(cfg[k] * 100); }
}
function openSettings() { renderSettings(); $('settings').hidden = false; $('close-set').focus(); }
function closeSettings() { $('settings').hidden = true; $('open-set').focus(); }

// ---------- audio ----------
const AU = { ctx: null, nextT: 0, step: 0, bar: 0, mood: 0, deg: 0, last: {}, timer: null };
function audioInit() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const c = AU.ctx = new AC();
  AU.master = c.createGain(); AU.master.connect(c.destination);
  AU.bgm = c.createGain(); AU.bgm.connect(AU.master); AU.sfx = c.createGain(); AU.sfx.connect(AU.master);
  const len = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  AU.rev = c.createConvolver(); AU.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.32; AU.rev.connect(rg); rg.connect(AU.master);
  const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; AU.noise = nb;
  applyVolume(); AU.nextT = c.currentTime + 0.2; AU.timer = setInterval(bgmTick, 80);
}
function applyVolume() { if (!AU.ctx) return; const t = AU.ctx.currentTime; AU.master.gain.setTargetAtTime(cfg.vMaster, t, 0.05); AU.bgm.gain.setTargetAtTime(cfg.vBgm * 0.5, t, 0.05); AU.sfx.gain.setTargetAtTime(cfg.vSfx * 0.75, t, 0.05); }
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f, t, dur, peak, out, a, rev) { const c = AU.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); env(g, t, a || 0.005, peak, dur); o.connect(g); g.connect(out); if (rev) g.connect(AU.rev); o.start(t); o.stop(t + (a || 0.005) + dur + 0.05); return o; }
function noise(t, dur, peak, out, type, f, q, f2) { const c = AU.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noise; fl.type = type || 'bandpass'; fl.frequency.setValueAtTime(f || 1000, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q || 1; env(g, t, 0.004, peak, dur); s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.1); }
// --- music: 국악풍 (가야금, 대금, 장구, 아쟁) ---
const PYEONG = [0, 2, 5, 7, 9], GYEMYEON = [0, 3, 5, 7, 10], BASE = 196;
function degFreq(d, scale) { const o = Math.floor(d / 5), k = ((d % 5) + 5) % 5; return BASE * Math.pow(2, (scale[k] + 12 * o) / 12); }
function gayageum(f, t, dur, vol) { const c = AU.ctx, o = c.createOscillator(), o2 = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
  o.type = 'triangle'; o2.type = 'sine'; o.frequency.setValueAtTime(f, t); o2.frequency.setValueAtTime(f * 2.01, t);
  if (dur > 0.5 && Math.random() < 0.5) { o.frequency.setValueAtTime(f, t + 0.25); o.frequency.linearRampToValueAtTime(f * 1.035, t + 0.4); o.frequency.linearRampToValueAtTime(f, t + 0.6); o.frequency.linearRampToValueAtTime(f * 1.03, t + 0.75); o.frequency.linearRampToValueAtTime(f, t + 0.9); }
  fl.type = 'lowpass'; fl.frequency.setValueAtTime(3200, t); fl.frequency.exponentialRampToValueAtTime(700, t + dur);
  const g2 = c.createGain(); g2.gain.value = 0.35; env(g, t, 0.004, vol, dur);
  o.connect(fl); o2.connect(g2); g2.connect(fl); fl.connect(g); g.connect(AU.bgm); g.connect(AU.rev); o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1); }
function daegeum(f, t, dur, vol) { const c = AU.ctx, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(), fl = c.createBiquadFilter();
  o.type = 'sine'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.18);
  lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + dur * 0.8); lfo.connect(lg); lg.connect(o.frequency);
  fl.type = 'lowpass'; fl.frequency.value = 2400;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.2); g.gain.setValueAtTime(vol, t + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(fl); fl.connect(g); g.connect(AU.bgm); g.connect(AU.rev); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  noise(t, 0.25, vol * 0.25, AU.bgm, 'bandpass', 1400, 2); }
function ajaeng(f, t, dur, vol) { const c = AU.ctx, o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.995, t + dur); fl.type = 'lowpass'; fl.frequency.value = 480; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(fl); fl.connect(g); g.connect(AU.bgm); o.start(t); o.stop(t + dur + 0.05); }
function janggu(kind, t, vol) {
  if (kind === 'D' || kind === 'k') { const o = osc('sine', 110, t, 0.35, vol, AU.bgm); o.frequency.exponentialRampToValueAtTime(52, t + 0.3); }
  if (kind === 'D' || kind === 't') { noise(t, 0.07, vol * 0.7, AU.bgm, 'bandpass', 2600, 1.4); osc('triangle', 520, t, 0.05, vol * 0.25, AU.bgm); }
  if (kind === 'b') { const o = osc('sine', 72, t, 0.6, vol * 1.3, AU.bgm); o.frequency.exponentialRampToValueAtTime(40, t + 0.5); noise(t, 0.12, vol * 0.4, AU.bgm, 'lowpass', 300); }
}
const JUNGMORI = { 0: 'D', 3: 'k', 5: 't', 6: 'k', 9: 'k', 10: 't' }, JAJIN = { 0: 'D', 2: 't', 3: 'k', 5: 't', 6: 'D', 8: 't', 9: 'k', 11: 't' };
function warMood() { const S = Sim.S; if (!S) return 0; let w = 0; for (const f of S.facs.values()) w += Object.keys(f.war).length; let fight = 0; for (const a of S.armies) if (a.state === 'melee' || a.state === 'siege') fight++; return clamp(w / 8 + fight / 6, 0, 1); }
function bgmTick() {
  const c = AU.ctx; if (!c || c.state !== 'running') return;
  if (cfg.vBgm <= 0 || cfg.vMaster <= 0) { AU.nextT = c.currentTime + 0.1; return; }
  if (AU.step % 12 === 0) AU.mood += (warMood() - AU.mood) * 0.15;
  const war = AU.mood > 0.45, bpm = 50 + AU.mood * 52, sub = 60 / bpm / 3, scale = war ? GYEMYEON : PYEONG;
  if (AU.nextT < c.currentTime) AU.nextT = c.currentTime + 0.05;
  while (AU.nextT < c.currentTime + 0.3) {
    const t = AU.nextT, i = AU.step % 12, bar = Math.floor(AU.step / 12), phrase = bar % 4;
    const pat = war ? JAJIN : JUNGMORI; if (pat[i] && (st.speed > 0 || i === 0)) janggu(pat[i], t, war ? 0.22 : 0.16);
    if (war && i === 0 && bar % 2 === 0) janggu('b', t, 0.2);
    if (i === 0 && bar % 2 === 0) { ajaeng(BASE / 2 * (phrase === 2 ? Math.pow(2, 7 / 12) : 1), t, sub * 24, 0.045); }
    const pluckP = { 0: 0.95, 3: 0.55, 6: 0.8, 9: 0.55 }[i] || (war ? 0.25 : 0.08);
    if (Math.random() < pluckP) {
      let d = AU.deg + Math.round((Math.random() - 0.5) * 3.2); if (phrase === 3 && i >= 6) d = d > 7 ? 10 : (d > 2 ? 5 : 0); d = clamp(d, -2, 11); AU.deg = d;
      gayageum(degFreq(d, scale), t, (i % 3 === 0 ? 1.1 : 0.5) * (war ? 0.8 : 1.3), war ? 0.13 : 0.11);
      if (i === 0 && Math.random() < 0.35) gayageum(degFreq(d - 5, scale), t + 0.01, 1.2, 0.07);
    }
    if (i === 0 && (phrase === 0 || phrase === 2) && Math.random() < (war ? 0.45 : 0.7)) daegeum(degFreq(clamp(AU.deg + 5 + Math.round(Math.random() * 2), 3, 12), scale), t + sub * 0.5, sub * (war ? 9 : 16), war ? 0.05 : 0.065);
    AU.nextT += sub; AU.step++;
  }
}
// --- sound effects ---
const SFX_GAP = { clash: 0.09, bigclash: 0.4, arrow: 0.18, cannon: 0.2, crash: 0.4, thunder: 0.6, chime: 0.4, roar: 0.8, horn: 2.5, gong: 2.5 };
function playSfx(type, pan, vol) {
  const c = AU.ctx; if (!c || c.state !== 'running' || cfg.vSfx <= 0) return; const t = c.currentTime;
  if (t - (AU.last[type] || 0) < (SFX_GAP[type] || 0.2)) return; AU.last[type] = t;
  const out = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (out.pan) out.pan.value = clamp(pan, -0.9, 0.9); const g = c.createGain(); g.gain.value = vol; out.connect(g); g.connect(AU.sfx);
  const R = (a, b) => a + Math.random() * (b - a);
  if (type === 'clash') { osc('square', R(1700, 2600), t, 0.07, 0.08, out); osc('triangle', R(3000, 4200), t, 0.12, 0.05, out); noise(t, 0.05, 0.22, out, 'highpass', 3000); }
  else if (type === 'bigclash') { for (let k = 0; k < 5; k++) { const tt = t + k * R(0.04, 0.09); osc('square', R(1500, 2800), tt, 0.08, 0.07, out); noise(tt, 0.06, 0.2, out, 'highpass', 2500); } const o = osc('sine', 90, t, 0.4, 0.5, out); o.frequency.exponentialRampToValueAtTime(40, t + 0.35); noise(t, 0.5, 0.25, out, 'lowpass', 500); }
  else if (type === 'arrow') { for (let k = 0; k < 3; k++) noise(t + k * 0.05, 0.22, 0.12, out, 'bandpass', 4200, 3, 900); }
  else if (type === 'cannon') { const o = osc('sine', 85, t, 0.55, 0.8, out); o.frequency.exponentialRampToValueAtTime(32, t + 0.5); noise(t, 0.7, 0.5, out, 'lowpass', 420, 0.7, 120); }
  else if (type === 'crash') { noise(t, 0.9, 0.45, out, 'lowpass', 1100, 0.8, 200); const o = osc('sine', 70, t, 0.5, 0.5, out); o.frequency.exponentialRampToValueAtTime(35, t + 0.45); }
  else if (type === 'thunder') { noise(t, 0.12, 0.6, out, 'highpass', 2000); noise(t + 0.05, 2.6, 0.55, out, 'lowpass', 380, 0.6, 90); }
  else if (type === 'chime') { [880, 1320, 1760, 2640].forEach((f, k) => osc('sine', f, t + k * 0.06, 1.6, 0.08, out, 0.005, true)); }
  else if (type === 'roar') { const o = AU.ctx.createOscillator(), fl = AU.ctx.createBiquadFilter(), gg = AU.ctx.createGain(), l = AU.ctx.createOscillator(), lg = AU.ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(70, t + 1.2); l.frequency.value = 28; lg.gain.value = 18; l.connect(lg); lg.connect(o.frequency); fl.type = 'lowpass'; fl.frequency.value = 700; gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.35, t + 0.15); gg.gain.exponentialRampToValueAtTime(0.0001, t + 1.3); o.connect(fl); fl.connect(gg); gg.connect(out); o.start(t); l.start(t); o.stop(t + 1.4); l.stop(t + 1.4); }
  else if (type === 'horn') { const o = AU.ctx.createOscillator(), fl = AU.ctx.createBiquadFilter(), gg = AU.ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.linearRampToValueAtTime(233, t + 0.4); o.frequency.setValueAtTime(233, t + 1.2); o.frequency.linearRampToValueAtTime(208, t + 1.6); fl.type = 'lowpass'; fl.frequency.value = 900; gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.22, t + 0.3); gg.gain.setValueAtTime(0.22, t + 1.2); gg.gain.exponentialRampToValueAtTime(0.0001, t + 1.7); o.connect(fl); fl.connect(gg); gg.connect(out); gg.connect(AU.rev); o.start(t); o.stop(t + 1.8); }
  else if (type === 'gong') { [98, 196.8, 296, 412].forEach((f, k) => { const o = osc('sine', f, t, 4.2 - k * 0.7, 0.22 / (k + 1), out, 0.01, true); o.frequency.linearRampToValueAtTime(f * 0.992, t + 3); }); }
}
function drainSfx() {
  const S = Sim.S; if (!S || !S.sfx) return; const q = S.sfx; S.sfx = [];
  if (!AU.ctx || AU.ctx.state !== 'running') return;
  const vx0 = -view.x / view.s / K, vx1 = (view.cw - view.x) / view.s / K, vy0 = -view.y / view.s / K, vy1 = (view.ch - view.y) / view.s / K;
  for (const e of q) {
    const global = e.type === 'horn' || e.type === 'gong' || e.type === 'chime' || e.type === 'thunder' || e.type === 'roar';
    if (e.x == null) { if (global) playSfx(e.type, 0, 0.8); continue; }
    const onScreen = e.x > vx0 - 2 && e.x < vx1 + 2 && e.y > vy0 - 2 && e.y < vy1 + 2;
    if (!onScreen && !global) continue;
    const pan = ((e.x - vx0) / Math.max(1, vx1 - vx0)) * 2 - 1; const zoomV = clamp(view.s / (view.fit * 2 * ZS), 0.35, 1);
    playSfx(e.type, onScreen ? pan : 0, (onScreen ? zoomV : 0.35) * (global ? 0.9 : 1));
  }
}
const st = { favs: [], beast: 'tiger', tool: 'select', speed: 1, radius: 6, sel: null, hover: null, down: false, lastApply: 0, seed: 7 };
let terrainCv = null, terrCv = null, terrVerDrawn = -1, terrainMips = [], terrGen = 0;

// ---------- terrain painting ----------
let TW = W * TK, TH = H * TK;
function vh(a, b) { let n = (a * 374761393 + b * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = vh(xi, yi), b = vh(xi + 1, yi), c = vh(xi, yi + 1), d = vh(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y) { return vnoise(x, y) * 0.5 + vnoise(x * 2.3, y * 2.3) * 0.3 + vnoise(x * 5.1, y * 5.1) * 0.2; }
function renderTerrain() {
  TW = W * TK; TH = H * TK;
  const T = Sim.T; const off = document.createElement('canvas'); off.width = TW; off.height = TH;
  const oc = off.getContext('2d'); const img = oc.createImageData(TW, TH); const d = img.data;
  const g = (arr, x, y) => arr[(y < 0 ? 0 : y >= H ? H - 1 : y) * W + (x < 0 ? 0 : x >= W ? W - 1 : x)];
  const bil = (arr, gx, gy) => { gx -= 0.5; gy -= 0.5; const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0; const a = g(arr, x0, y0), b = g(arr, x0 + 1, y0), c = g(arr, x0, y0 + 1), e = g(arr, x0 + 1, y0 + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy; };
  const hanF = Float32Array.from(T.hanD, v => v < 0 ? 99 : v);
  const landF = Float32Array.from(T.land), forF = Float32Array.from(T.foreign), rivF = Float32Array.from(T.river), sdF = Float32Array.from(T.sdist, v => Math.max(0, v));
  const mix = (a, b, t) => a + (b - a) * t;
  for (let py = 0; py < TH; py++) for (let px = 0; px < TW; px++) {
    const gx = px / TK, gy = py / TK; const o = (py * TW + px) * 4;
    const n1 = fbm(gx * 2.6, gy * 2.6);
    const land = bil(landF, gx, gy) + (n1 - 0.5) * 0.7;
    let r, gg, b;
    const nz = vh(px, py) - 0.5;
    if (land < 0.5) {
      const dep = clamp(bil(sdF, gx, gy) / 14, 0, 1);
      r = mix(78, 18, dep); gg = mix(142, 54, dep); b = mix(152, 82, dep);
      const wv = vnoise(gx * 9 + 3, gy * 9) - 0.5; r += wv * 6; gg += wv * 6; b += wv * 7;
      if (land > 0.4) { const t = (land - 0.4) / 0.1; r = mix(r, 206, t * 0.85); gg = mix(gg, 228, t * 0.85); b = mix(b, 220, t * 0.85); }
    } else {
      const e = bil(T.elev, gx, gy) + (n1 - 0.5) * 0.1, f = bil(T.fert, gx, gy), fo = bil(forF, gx, gy);
      const e1 = bil(T.elev, gx - 0.6, gy - 0.6) + (fbm(gx * 2.6 - 1.5, gy * 2.6 - 1.5) - 0.5) * 0.1, e2 = bil(T.elev, gx + 0.6, gy + 0.6) + (fbm(gx * 2.6 + 1.5, gy * 2.6 + 1.5) - 0.5) * 0.1;
      const sh = clamp(1 + (e1 - e2) * 3.4, 0.62, 1.4);
      if (fo > 0.5) { const t = e - 0.2; r = 96 + t * 40; gg = 94 + t * 40; b = 88 + t * 40; }
      else {
        r = mix(160, 100, f); gg = mix(170, 152, f); b = mix(100, 72, f);
        const hf = bil(T.forest, gx, gy) + (vnoise(gx * 7, gy * 7) - 0.5) * 0.12;
        if (hf > 0.56 && e > 0.18) { const t = clamp((hf - 0.56) * 6, 0, 1); r = mix(r, 58, t); gg = mix(gg, 104, t); b = mix(b, 62, t); }
        if (e > 0.44) { const t = clamp((e - 0.44) / 0.18, 0, 1); r = mix(r, 138, t); gg = mix(gg, 122, t); b = mix(b, 90, t); }
        if (e > 0.62) { const t = clamp((e - 0.62) / 0.2, 0, 1); r = mix(r, 150, t); gg = mix(gg, 140, t); b = mix(b, 132, t); }
        if (e > 0.86) { const t = clamp((e - 0.86) / 0.1, 0, 1); r = mix(r, 232, t); gg = mix(gg, 232, t); b = mix(b, 228, t); }
      }
      r *= sh; gg *= sh; b *= sh;
      if (fo <= 0.5) {
        const rv = bil(rivF, gx + (vnoise(gx * 5, gy * 5) - 0.5) * 0.9, gy + (vnoise(gx * 5 + 9, gy * 5) - 0.5) * 0.9);
        if (rv > 0.3) { const t = clamp((rv - 0.3) * 3.5, 0, 1); r = mix(r, 62, t); gg = mix(gg, 136, t); b = mix(b, 192, t); }
        else if (land < 0.58) { const t = (0.58 - land) / 0.08; r = mix(r, 214, t * 0.6); gg = mix(gg, 206, t * 0.6); b = mix(b, 170, t * 0.6); }
      }
      const hd = bil(hanF, gx, gy); if (hd >= 0 && hd <= Sim.HAN_R + 0.5 && fo <= 0.5) { const tt = 0.16 * (1 - clamp(hd / (Sim.HAN_R + 0.5), 0, 1) * 0.5); r = mix(r, 200, tt); gg = mix(gg, 196, tt); b = mix(b, 70, tt); }
      r += nz * 6; gg += nz * 6; b += nz * 6;
    }
    const ef = Math.min(px, py, TW - 1 - px, TH - 1 - py) / (TK * 8);
    if (ef < 1) { const t = 1 - clamp(ef, 0, 1); r = mix(r, 18, t); gg = mix(gg, 54, t); b = mix(b, 80, t); }
    d[o] = clamp(r, 0, 255); d[o + 1] = clamp(gg, 0, 255); d[o + 2] = clamp(b, 0, 255); d[o + 3] = 255;
  }
  oc.putImageData(img, 0, 0);
  oc.fillStyle = 'rgba(232,190,70,.75)';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (T.hanD[i] !== Sim.HAN_R) continue; if ((x + y) % 2) continue; oc.fillRect(x * TK + 2, y * TK + 2, 3, 3); }
  terrainCv = off; terrGen++;
  // 축소본(밉맵): 큰 지형 그림을 매 프레임 고품질로 줄여 그리면 느리다. 반씩 줄인 그림을 한 번만 만들어 두고 화면 크기에 맞는 것을 고른다.
  terrainMips = [off];
  for (let src = off; src.width > 400 && src.height > 400;) {
    const m = document.createElement('canvas'); m.width = Math.ceil(src.width / 2); m.height = Math.ceil(src.height / 2);
    const mc = m.getContext('2d'); mc.imageSmoothingEnabled = true; mc.imageSmoothingQuality = 'high'; mc.drawImage(src, 0, 0, m.width, m.height);
    terrainMips.push(m); src = m;
  }
}
// 지금 확대 배율에서 화면 픽셀보다 작아지지 않는 가장 작은 축소본
function terrainFor(screenW) { let best = terrainMips[0] || terrainCv; for (const m of terrainMips) if (m.width >= screenW) best = m; return best; }
function hslToRgb(h, s, l) { h /= 360; const a = s * Math.min(l, 1 - l); const f = n => { const k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0) * 255, f(8) * 255, f(4) * 255]; }
// 영토 색칠 (v3.6.0): 칸 하나를 F×F 픽셀로 칠해 경계를 매끈하게 한다.
// 경계 근처 칸은 픽셀마다 가까운 네 칸의 주인을 거리 비율로 다수결해 계단 모양 대신 비스듬한 선과 둥근 모서리가 되게 한다.
// 경계선은 진하게, 그 안쪽 한 줄은 조금 진하게, 나머지는 옅게 칠한다.
// 새 세계거나 불러왔거나 품질(F)이 바뀌면 전체를 칠한다.
// 칠할 때마다 마지막으로 칠한 주인(terrLast)과 비교해, 바뀐 칸이 든 조각(32×32칸)만 다시 칠한다.
// (해마다 봄에 영토 전체를 다시 재도 실제로 바뀐 곳은 여기저기 조금씩이라, 큰 네모 하나로 칠하면 휴대폰에서 무거웠다)
const TT = 32; // 아래 >> 5 와 & 31 은 32칸 조각을 뜻한다
let terrF = 0, terrOwnB = null, terrEdgeB = null, terrLast = null, terrTiles = null;
const terrFFor = () => cfg.terrain >= 6 ? 3 : 2;
function terrSum(q, a, b, c, d, wa, wb, wc, wd) { return (a === q ? wa : 0) + (b === q ? wb : 0) + (c === q ? wc : 0) + (d === q ? wd : 0); }
// v3.7.0 지도 보기: 영토 색을 나라 대신 인구·민심·식량·전쟁으로 칠한다.
// 인구·식량은 고을마다(S.ownerSet), 민심·전쟁은 나라마다(S.owner) 칠한다. 색은 몇 단계로 끊어서, 단계가 바뀐 곳만 다시 칠한다.
const MAP_MODES = {
  nation: { name: '나라', src: 'owner' },
  pop: { name: '인구', src: 'ownerSet', legend: [['30 아래', [255, 240, 170]], ['80', [253, 205, 110]], ['150', [245, 150, 70]], ['300', [225, 90, 60]], ['600', [180, 40, 80]], ['600 넘음', [110, 20, 90]]] },
  mood: { name: '민심', src: 'owner', legend: [['위태', [200, 40, 40]], ['불안', [240, 130, 50]], ['보통', [235, 210, 90]], ['좋음', [140, 200, 90]], ['굳건', [40, 150, 80]]] },
  food: { name: '식량', src: 'ownerSet', legend: [['굶주림', [200, 40, 40]], ['모자람', [240, 130, 50]], ['빠듯함', [235, 210, 90]], ['넉넉함', [140, 200, 90]], ['가득', [40, 150, 80]]] },
  war: { name: '전쟁', src: 'owner', legend: [['내 나라', [255, 205, 60]], ['내 나라와 전쟁', [215, 40, 40]], ['전쟁 중', [240, 120, 50]], ['휴전', [90, 150, 220]], ['평화', [150, 170, 150]]] }
};
let mapMode = 'nation'; try { const m = localStorage.getItem('kwb-mapmode'); if (MAP_MODES[m]) mapMode = m; } catch (e) {}
let terrModeDrawn = '', terrValDrawn = -1, terrLastFill = null, terrSrc = null;
function modeLevel(mode, S, id) {
  if (mode === 'pop') { const s = S.sets.get(id); if (!s) return -1; const p = s.pop; return p < 30 ? 0 : p < 80 ? 1 : p < 150 ? 2 : p < 300 ? 3 : p < 600 ? 4 : 5; }
  if (mode === 'food') { const s = S.sets.get(id); if (!s) return -1; if (s.starve > 0) return 0; const r = s.food / Math.max(1, s.pop); return r < 1.5 ? 1 : r < 4 ? 2 : r < 8 ? 3 : 4; }
  const f = S.facs.get(id); if (!f) return -1; if (f.bandit) return -2;
  if (mode === 'mood') { const l = f.loyalty == null ? 60 : f.loyalty; return l < 25 ? 0 : l < 40 ? 1 : l < 55 ? 2 : l < 70 ? 3 : 4; }
  if (mode === 'war') {
    if (S.myFid != null && f.id === S.myFid) return 0;
    if (S.myFid != null && f.war[S.myFid]) return 1;
    for (const k in f.war) { const o = S.facs.get(+k); if (o && !o.bandit) return 2; }
    for (const k in (f.truce || {})) if (f.truce[k] > S.year) return 3;
    return 4;
  }
  return -1;
}
function terrColors(S, mode) {
  const pack = (r, g, b, a) => ((a << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
  const M = MAP_MODES[mode], n = (M.src === 'owner' ? S.fidc : S.sidc) + 2;
  const fillC = new Uint32Array(n), glowC = new Uint32Array(n), edgeC = new Uint32Array(n);
  if (mode === 'nation') {
    for (const f of S.facs.values()) { if (f.id >= n) continue; const cc = f.bandit ? [45, 40, 38] : hslToRgb(f.hue, 0.78, 0.52);
      fillC[f.id] = pack(cc[0], cc[1], cc[2], f.bandit ? 70 : 88); glowC[f.id] = pack(cc[0], cc[1], cc[2], f.bandit ? 110 : 150); edgeC[f.id] = pack(cc[0] * 0.5, cc[1] * 0.5, cc[2] * 0.5, 235); }
    return { fillC, glowC, edgeC };
  }
  const ids = M.src === 'owner' ? S.facs.keys() : S.sets.keys();
  for (const id of ids) { if (id >= n) continue; const lv = modeLevel(mode, S, id); if (lv === -1) continue;
    const cc = lv === -2 ? [45, 40, 38] : M.legend[lv][1];
    // 자료를 보는 보기라 색을 더 짙게 칠한다. 고을마다 칠하는 보기는 고을 사이 선을 옅게 해 나라 경계보다 덜 눈에 띄게 한다.
    fillC[id] = pack(cc[0], cc[1], cc[2], lv === -2 ? 80 : 150); glowC[id] = pack(cc[0], cc[1], cc[2], lv === -2 ? 110 : 180);
    edgeC[id] = M.src === 'owner' ? pack(cc[0] * 0.45, cc[1] * 0.45, cc[2] * 0.45, 235) : pack(cc[0] * 0.6, cc[1] * 0.6, cc[2] * 0.6, 160); }
  return { fillC, glowC, edgeC };
}
function setMapMode(m) { if (!MAP_MODES[m] || m === mapMode) return; mapMode = m; try { localStorage.setItem('kwb-mapmode', m); } catch (e) {} bgKey = ''; updateMapModeUI(); }
function updateMapModeUI() {
  const M = MAP_MODES[mapMode], btn = $('zmode'), lg = $('maplegend'), menu = $('mapmodes');
  if (btn) { btn.textContent = mapMode === 'nation' ? '보기' : M.name; btn.classList.toggle('on', mapMode !== 'nation'); btn.setAttribute('aria-label', '지도 보기 바꾸기 (지금: ' + M.name + ')'); }
  if (menu) for (const b of menu.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mapMode));
  if (lg) {
    if (mapMode === 'nation') { lg.hidden = true; lg.innerHTML = ''; }
    else { lg.hidden = false; lg.innerHTML = '<b>' + M.name + '</b>' + M.legend.map(L => '<span><i style="background:rgb(' + L[1].join(',') + ')"></i>' + L[0] + '</span>').join('') + (mapMode === 'pop' ? '<span class="muted">명 · 고을마다</span>' : mapMode === 'food' ? '<span class="muted">곳간 · 고을마다</span>' : ''); }
  }
}
function terrNeedsDraw(S) { return terrVerDrawn !== S.terrVer || terrModeDrawn !== mapMode || (mapMode !== 'nation' && terrValDrawn !== S.ver); }
function renderTerritory() {
  const S = Sim.S, F = terrFFor(), W = Sim.W, H = Sim.H, WH = W * H, mode = MAP_MODES[mapMode] ? mapMode : 'nation';
  const own0 = MAP_MODES[mode].src === 'owner' ? S.owner : S.ownerSet;
  // 보기만 바뀌었을 때(v3.8): 한 프레임에 지도 전체(조각 570여 개)를 다시 칠하면 휴대폰에서 화면이 한 번 멈칫했다.
  // 옛 그림은 그대로 두고, 화면에 보이는 조각부터 프레임마다 몇 ms씩 나눠 칠한다 (terrPump). 보통 두세 프레임이면 끝난다
  if (terrCv && terrF === F && terrLast && terrVerDrawn !== -1 && terrModeDrawn && terrModeDrawn !== mode) {
    terrModeDrawn = mode; terrSrc = own0; terrCol = terrColors(S, mode); terrLastFill = terrCol.fillC;
    S.terrDirty = null; terrVerDrawn = S.terrVer; terrValDrawn = S.ver; terrLast.set(own0);
    const TX = Math.ceil(W / TT), TY = Math.ceil(H / TT), q = new Int32Array(TX * TY); let n = 0;
    const vx0 = Math.floor(-view.x / view.s / K / TT), vy0 = Math.floor(-view.y / view.s / K / TT), vx1 = Math.floor((view.cw - view.x) / view.s / K / TT), vy1 = Math.floor((view.ch - view.y) / view.s / K / TT);
    const seen = new Uint8Array(TX * TY);
    for (let ty = Math.max(0, vy0); ty <= Math.min(TY - 1, vy1); ty++) for (let tx = Math.max(0, vx0); tx <= Math.min(TX - 1, vx1); tx++) { q[n++] = ty * TX + tx; seen[ty * TX + tx] = 1; }
    for (let t = 0; t < TX * TY; t++) if (!seen[t]) q[n++] = t;
    terrQ = q; terrQi = 0; terrPump(8); return;
  }
  const fresh = terrVerDrawn === -1 || !terrCv || terrF !== F || !terrLast || terrModeDrawn !== mode;
  const full = fresh; // 세력 색은 번호로 정해져 바뀌지 않으므로, 세력 수가 바뀌어도 바뀐 칸만 칠하면 된다
  if (!terrCv) terrCv = document.createElement('canvas');
  if (terrF !== F || terrCv.width !== W * F) { terrCv.width = W * F; terrCv.height = H * F; terrF = F; }
  const TX = Math.ceil(W / TT), TY = Math.ceil(H / TT);
  if (!terrLast) { terrLast = new Int32Array(W * H); terrTiles = new Uint8Array(TX * TY); }
  if (fresh) { terrLast.fill(-2); terrLastFill = null; terrQ = null; terrCv.getContext('2d').clearRect(0, 0, terrCv.width, terrCv.height); }
  terrModeDrawn = mode; terrSrc = own0;
  const col = terrColors(S, mode); terrCol = col;
  // 색이 바뀐 번호 (인구·민심·식량·전쟁 보기에서 단계가 바뀐 고을·나라)
  let chg = null;
  if (!fresh && mode !== 'nation') { const lf = terrLastFill, nf = col.fillC; for (let i = 0; i < nf.length; i++) if (nf[i] !== (lf && i < lf.length ? lf[i] : 0)) { (chg || (chg = new Uint8Array(nf.length)))[i] = 1; } }
  terrLastFill = col.fillC;
  const dbox = full || chg ? [0, 0, W - 1, H - 1] : S.terrDirty; S.terrDirty = null;
  terrVerDrawn = S.terrVer; terrValDrawn = S.ver;
  if (!dbox) return;
  // 범위 안에서 주인이 바뀌었거나 색이 바뀐 칸을 찾아, 그 칸과 이웃 한 칸이 걸친 조각에 표시한다
  const last = terrLast, tl = terrTiles; tl.fill(0); let any = false;
  if (full) { for (let i = 0; i < WH; i++) if (own0[i] !== last[i]) { any = true; break; } if (any) { last.set(own0); tl.fill(1); } }
  else for (let y = dbox[1]; y <= dbox[3]; y++) { const r = y * W, ty = y >> 5, my = y & 31; for (let x = dbox[0]; x <= dbox[2]; x++) { const i = r + x, o = own0[i];
    if (o === last[i] && !(chg && o >= 0 && chg[o])) continue; last[i] = o; any = true;
    // 바뀐 칸이 조각 가장자리면 옆 조각도 (이웃 칸의 모양·경계선이 바뀐다)
    const tx = x >> 5, mx = x & 31, ta = mx === 0 && tx > 0 ? tx - 1 : tx, tb = mx === 31 && tx < TX - 1 ? tx + 1 : tx, ua = my === 0 && ty > 0 ? ty - 1 : ty, ub = my === 31 && ty < TY - 1 ? ty + 1 : ty;
    tl[ua * TX + ta] = 1; tl[ua * TX + tb] = 1; tl[ub * TX + ta] = 1; tl[ub * TX + tb] = 1; } }
  if (any) {
    const c = terrCv.getContext('2d');
    for (let ty = 0; ty < TY; ty++) for (let tx = 0; tx < TX; tx++) if (tl[ty * TX + tx]) paintTerrRect(c, F, col.fillC, col.glowC, col.edgeC, tx * TT, ty * TT, Math.min(W, tx * TT + TT) - 1, Math.min(H, ty * TT + TT) - 1);
    terrPaintN++;
  }
}
// 나눠 칠하기: 남은 조각을 ms 동안만 칠하고 다음 프레임으로 넘긴다 (적어도 한 조각은 칠한다)
let terrQ = null, terrQi = 0, terrCol = null, terrPaintN = 0, terrMaxMs = 0;
function terrPump(ms) {
  if (!terrQ || !terrCv) { terrQ = null; return; }
  const c = terrCv.getContext('2d'), W = Sim.W, H = Sim.H, TX = Math.ceil(W / TT), t0 = performance.now(), col = terrCol;
  while (terrQi < terrQ.length) {
    const t = terrQ[terrQi++], tx = t % TX, ty = (t / TX) | 0;
    paintTerrRect(c, terrF, col.fillC, col.glowC, col.edgeC, tx * TT, ty * TT, Math.min(W, tx * TT + TT) - 1, Math.min(H, ty * TT + TT) - 1);
    if (performance.now() - t0 > ms) break;
  }
  if (terrQi >= terrQ.length) terrQ = null;
  terrPaintN++;
}
const terrImgs = new Map(); let terrWT = null;
// 칸 안 F×F 픽셀마다: 가까운 네 칸 중 왼쪽 위 칸이 (-1|0, -1|0) 어느 쪽인지와 네 칸의 거리 비율
function terrWeights(F) {
  if (terrWT && terrWT.F === F) return terrWT;
  const n = F * F, T = { F, qx: new Int8Array(n), qy: new Int8Array(n), wa: new Float32Array(n), wb: new Float32Array(n), wc: new Float32Array(n), wd: new Float32Array(n) };
  for (let sy = 0; sy < F; sy++) for (let sx = 0; sx < F; sx++) { const k = sy * F + sx;
    const fx = (sx + 0.5) / F - 0.5, fy = (sy + 0.5) / F - 0.5, t = fx < 0 ? fx + 1 : fx, u = fy < 0 ? fy + 1 : fy;
    T.qx[k] = fx < 0 ? -1 : 0; T.qy[k] = fy < 0 ? -1 : 0; T.wa[k] = (1 - t) * (1 - u); T.wb[k] = t * (1 - u); T.wc[k] = (1 - t) * u; T.wd[k] = t * u; }
  return terrWT = T;
}
function paintTerrRect(c, F, fillC, glowC, edgeC, cx0, cy0, cx1, cy1) {
  const W = Sim.W, H = Sim.H; // 바깥 W·H 대신 지역 상수로 (빈번한 바깥 변수 접근이 느렸다)
  const own = terrSrc || Sim.S.owner, NF = fillC.length, T = terrWeights(F), FF = F * F;
  // 주인 버퍼(픽셀 단위)는 이웃을 보려고 한 칸 더 넓게 만든다
  const mx0 = Math.max(0, cx0 - 1), my0 = Math.max(0, cy0 - 1), mx1 = Math.min(W - 1, cx1 + 1), my1 = Math.min(H - 1, cy1 + 1);
  const mw = mx1 - mx0 + 1, mh = my1 - my0 + 1, ow = mw * F, oh = mh * F, on = ow * oh;
  if (!terrOwnB || terrOwnB.length < on) { terrOwnB = new Int32Array(on); terrEdgeB = new Uint8Array(mw * mh * 2 + 64); }
  if (terrEdgeB.length < mw * mh) terrEdgeB = new Uint8Array(mw * mh);
  const ob = terrOwnB, bd = terrEdgeB; // bd: 칸마다 경계 칸(이웃 8칸 중 주인이 다른 칸이 있음)인지
  for (let y = my0; y <= my1; y++) {
    const r = y * W, ru = (y > 0 ? y - 1 : y) * W, rd = (y < H - 1 ? y + 1 : y) * W, br = (y - my0) * mw - mx0, by = (y - my0) * F;
    for (let x = mx0; x <= mx1; x++) {
      const xl = x > 0 ? x - 1 : x, xr = x < W - 1 ? x + 1 : x, o = own[r + x];
      const border = own[r + xl] !== o || own[r + xr] !== o || own[ru + x] !== o || own[rd + x] !== o || own[ru + xl] !== o || own[ru + xr] !== o || own[rd + xl] !== o || own[rd + xr] !== o;
      bd[br + x] = border ? 1 : 0; const bx = (x - mx0) * F;
      if (!border) { for (let sy = 0; sy < F; sy++) { const q = (by + sy) * ow + bx; for (let sx = 0; sx < F; sx++) ob[q + sx] = o; } continue; }
      // 경계 칸: 픽셀마다 가까운 네 칸의 주인을 거리 비율로 다수결 (같으면 이 칸 주인)
      for (let k = 0; k < FF; k++) {
        const ya = T.qy[k] ? ru : r, yb = T.qy[k] ? r : rd, xa = T.qx[k] ? xl : x, xb = T.qx[k] ? x : xr;
        const a = own[ya + xa], b = own[ya + xb], cc = own[yb + xa], d = own[yb + xb];
        let best = o;
        if (a !== o || b !== o || cc !== o || d !== o) {
          const wa = T.wa[k], wb = T.wb[k], wc = T.wc[k], wd = T.wd[k];
          let bw = (a === o ? wa : 0) + (b === o ? wb : 0) + (cc === o ? wc : 0) + (d === o ? wd : 0) + 1e-6, w;
          if (a !== o && (w = wa + (b === a ? wb : 0) + (cc === a ? wc : 0) + (d === a ? wd : 0)) > bw) { bw = w; best = a; }
          if (b !== o && b !== a && (w = wb + (cc === b ? wc : 0) + (d === b ? wd : 0)) > bw) { bw = w; best = b; }
          if (cc !== o && cc !== a && cc !== b && (w = wc + (d === cc ? wd : 0)) > bw) { bw = w; best = cc; }
          if (d !== o && d !== a && d !== b && d !== cc && wd > bw) best = d;
        }
        ob[(by + ((k / F) | 0)) * ow + bx + (k % F)] = best;
      }
    }
  }
  const bw = (cx1 - cx0 + 1) * F, bh = (cy1 - cy0 + 1) * F, key = bw * 10000 + bh;
  // 이미지 버퍼는 크기별로 다시 쓰고, 픽셀은 4바이트를 한 번에 쓴다 (세력 색은 번호로 바로 찾는 배열에 담는다)
  let img = terrImgs.get(key); if (!img) { img = c.createImageData(bw, bh); terrImgs.set(key, img); }
  const u32 = new Uint32Array(img.data.buffer);
  for (let y = cy0; y <= cy1; y++) { const by = (y - my0) * F, iy = (y - cy0) * F, br = (y - my0) * mw - mx0;
    for (let x = cx0; x <= cx1; x++) { const bx = (x - mx0) * F, ix = (x - cx0) * F;
      if (!bd[br + x]) { const o = own[y * W + x], col = o >= 0 && o < NF ? fillC[o] : 0; for (let sy = 0; sy < F; sy++) { const q = (iy + sy) * bw + ix; for (let sx = 0; sx < F; sx++) u32[q + sx] = col; } continue; }
      // 경계 칸: 위아래좌우 픽셀 중 주인이 다른 게 있으면 경계선, 아니면 안쪽 띠 (버퍼 끝은 같은 주인으로 본다)
      for (let sy = 0; sy < F; sy++) { const py = by + sy; for (let sx = 0; sx < F; sx++) { const px = bx + sx, i = py * ow + px, o = ob[i];
        let col = 0;
        if (o >= 0 && o < NF && fillC[o]) col = (px < ow - 1 && ob[i + 1] !== o) || (px > 0 && ob[i - 1] !== o) || (py < oh - 1 && ob[i + ow] !== o) || (py > 0 && ob[i - ow] !== o) ? edgeC[o] : glowC[o];
        u32[(iy + sy) * bw + ix + sx] = col; } }
    }
  }
  c.putImageData(img, cx0 * F, cy0 * F);
}
let terrImg = null, terrDrawT = 0, bgCv = null, bgKey = '';

// ---------- drawing ----------
const SEASON_FARM = ['#9fd36e', '#4f9a3c', '#dcb73f', '#8f7b58'];
function drawZone(z) {
  const col = { bless: '120,200,110', curse: '210,150,60', plague: '150,90,190' }[z.type];
  ctx.beginPath(); ctx.arc(z.x * K, z.y * K, z.r * K, 0, 7); ctx.fillStyle = 'rgba(' + col + ',0.14)'; ctx.fill();
  ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(' + col + ',0.8)'; ctx.stroke(); ctx.setLineDash([]);
}
function hash(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
let tierVer = -1;
function computeTiers() { const S = Sim.S; const arr = []; for (const s of S.sets.values()) { if (s.outpost) { s.tier = 0; continue; } arr.push([Sim.defend(s) + s.wealth * 0.08 + s.pop * 0.4 + (s.capital ? 60 : 0) + (s.castle ? 30 : 0), s]); } arr.sort((a, b) => b[0] - a[0]); const n = arr.length; arr.forEach(([sc, s], i) => { const q = i / Math.max(1, n); s.tier = q < 0.05 ? 3 : q < 0.2 ? 2 : q < 0.45 ? 1 : 0; }); tierVer = S.terrVer; }
function fortTier(s) { if (tierVer !== Sim.S.terrVer) computeTiers(); return s.tier || 0; }
function roofCol(c) { return { north: '#3c4048', west: '#5d6878', east: '#8a5634', gaya: '#7a5a3a', steppe: '#6b5a45', wa: '#3e4148', hua: '#3f5f52', ainu: '#8a7a52', ryu: '#b5532f' }[c] || '#5d6878'; }
function fortShape(X, Y, r, castle) { ctx.beginPath(); if (castle) ctx.rect(X - r, Y - r, r * 2, r * 2); else ctx.arc(X, Y, r, 0, 7); }
function wallStroke(X, Y, r, castle, w) { fortShape(X, Y, r, castle); ctx.lineJoin = 'round'; ctx.strokeStyle = '#2e261d'; ctx.lineWidth = w + 1.8; ctx.stroke(); ctx.strokeStyle = '#d3c9ae'; ctx.lineWidth = w; ctx.stroke(); ctx.setLineDash([1.2, 1.6]); ctx.strokeStyle = '#8f8468'; ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = 'rgba(255,250,235,.55)'; ctx.lineWidth = 0.6; ctx.stroke(); }
function curvedRoof(x, y, w, h, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w / 2 - 1.5, y - h * 0.15); ctx.quadraticCurveTo(x - w / 2 + 1, y + h * 0.1, x - w / 2 + 1.6, y - h); ctx.lineTo(x + w / 2 - 1.6, y - h); ctx.quadraticCurveTo(x + w / 2 - 1, y + h * 0.1, x + w / 2 + 1.5, y - h * 0.15); ctx.lineTo(x + w / 2, y); ctx.lineTo(x - w / 2, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 0.5; ctx.stroke(); }
function drawTower(x, y, r, rc, col, tier) {
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + 0.8, y + r * 0.9, r * 1.1, r * 0.45, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ddd5c0'; ctx.strokeStyle = '#2e261d'; ctx.lineWidth = 0.8; ctx.fillRect(x - r, y - r * 0.6, r * 2, r * 1.5); ctx.strokeRect(x - r, y - r * 0.6, r * 2, r * 1.5);
  ctx.fillStyle = '#3a3026'; ctx.fillRect(x - 0.5, y - r * 0.2, 1, 1.2);
  ctx.fillStyle = rc; ctx.beginPath(); ctx.moveTo(x - r - 1, y - r * 0.5); ctx.quadraticCurveTo(x - r * 0.4, y - r * 0.7, x, y - r - 4.5); ctx.quadraticCurveTo(x + r * 0.4, y - r * 0.7, x + r + 1, y - r * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (tier >= 3) { ctx.fillStyle = '#e8b64a'; ctx.beginPath(); ctx.arc(x, y - r - 4.8, 0.9, 0, 7); ctx.fill(); }
  if (tier >= 2) { ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x, y - r - 4.5); ctx.lineTo(x, y - r - 9); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - r - 9); ctx.lineTo(x + 4, y - r - 8); ctx.lineTo(x, y - r - 7); ctx.fill(); }
}
function drawGate(x, y, rc, col, tier, t) {
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 6, y + 2.5, 13, 2);
  ctx.fillStyle = '#ddd5c0'; ctx.strokeStyle = '#2e261d'; ctx.lineWidth = 0.8; ctx.fillRect(x - 6.5, y - 3, 13, 6); ctx.strokeRect(x - 6.5, y - 3, 13, 6);
  ctx.fillStyle = '#1e1812'; ctx.beginPath(); ctx.moveTo(x - 1.8, y + 3); ctx.lineTo(x - 1.8, y); ctx.arc(x, y, 1.8, Math.PI, 0); ctx.lineTo(x + 1.8, y + 3); ctx.fill();
  ctx.fillStyle = '#a8443a'; ctx.fillRect(x - 4.5, y - 7, 9, 4);
  curvedRoof(x, y - 3, 16, 3.2, rc); curvedRoof(x, y - 7, 11, 3, rc);
  if (tier >= 3) { ctx.fillStyle = '#e8b64a'; ctx.fillRect(x - 5, y - 10.2, 10, 0.9); }
  const wv = Math.sin(t * 3) * 1.2; ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = 0.7;
  for (const dx of [-8.5, 8.5]) { ctx.beginPath(); ctx.moveTo(x + dx, y + 3); ctx.lineTo(x + dx, y - 11); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + dx, y - 11); ctx.quadraticCurveTo(x + dx + 2, y - 8 + wv, x + dx + 1.2, y - 3 + wv); ctx.lineTo(x + dx, y - 4); ctx.closePath(); ctx.fill(); }
}
function drawPalace(x, y, rc, col, t) {
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x - 8, y + 2, 17, 2.2);
  ctx.fillStyle = '#d8cfb6'; ctx.strokeStyle = '#2e261d'; ctx.lineWidth = 0.7; ctx.fillRect(x - 9, y - 1, 18, 3.5); ctx.strokeRect(x - 9, y - 1, 18, 3.5);
  ctx.fillStyle = '#b14a3c'; ctx.fillRect(x - 7, y - 6, 14, 5); ctx.fillStyle = '#7a2a20'; for (let k = -6; k <= 6; k += 3) ctx.fillRect(x + k - 0.4, y - 6, 0.8, 5);
  curvedRoof(x, y - 6, 20, 3.4, rc); ctx.fillStyle = '#b14a3c'; ctx.fillRect(x - 4.5, y - 10.5, 9, 2.6); curvedRoof(x, y - 10, 14, 3, rc); curvedRoof(x, y - 13.4, 8, 2.6, rc);
  ctx.fillStyle = '#f0c040'; for (const dx of [-10.5, 10.5, -7.5, 7.5]) { ctx.beginPath(); ctx.arc(x + dx, y - (Math.abs(dx) > 9 ? 6.3 : 10.3), 0.9, 0, 7); ctx.fill(); } ctx.fillRect(x - 4, y - 16.3, 8, 0.9);
  const wv = Math.sin(t * 2.6); ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x, y - 27); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - 27); ctx.bezierCurveTo(x + 4, y - 27 + wv, x + 7, y - 25 - wv, x + 10, y - 26 + wv * 1.5); ctx.lineTo(x + 10, y - 22 + wv * 1.5); ctx.bezierCurveTo(x + 7, y - 21 - wv, x + 4, y - 23 + wv, x, y - 22.5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 0.5; ctx.stroke();
}
function drawFortBack(X, Y, R, tier, castle) {
  ctx.save();
  if (tier >= 3) { fortShape(X, Y, R + 11.5, castle); ctx.strokeStyle = 'rgba(32,78,124,.9)'; ctx.lineWidth = 4.2; ctx.stroke(); ctx.strokeStyle = 'rgba(160,205,235,.55)'; ctx.lineWidth = 1; ctx.stroke(); }
  fortShape(X, Y, R + (tier >= 2 ? 6 : 1), castle); ctx.fillStyle = 'rgba(150,130,95,.22)'; ctx.fill();
  if (tier >= 2) wallStroke(X, Y, R + 6, castle, 2.6);
  ctx.restore();
}
function drawFortFront(X, Y, R, tier, castle, cult, col, t) {
  ctx.save(); const rc = roofCol(cult);
  if (tier >= 1) wallStroke(X, Y, R + 1, castle, 1.9);
  const rr = tier >= 2 ? R + 6 : R + 1, nT = tier >= 3 ? 8 : tier >= 2 ? 6 : 4, tr = 2.3 + tier * 0.45;
  const spots = [];
  if (castle) { const c = [[-1, -1], [1, -1], [-1, 1], [1, 1]]; for (const [a, b] of c) spots.push([X + a * rr, Y + b * rr]); if (nT >= 6) { spots.push([X - rr, Y]); spots.push([X + rr, Y]); } if (nT >= 8) { spots.push([X, Y - rr]); spots.push([X - rr * 0.5, Y - rr]); } }
  else for (let k = 0; k < nT; k++) { const an = -Math.PI / 2 + (k + 0.5) / nT * Math.PI * 2; if (tier >= 2 && Math.abs(an - Math.PI / 2) < 0.4) continue; spots.push([X + Math.cos(an) * rr, Y + Math.sin(an) * rr]); }
  spots.sort((p, q) => p[1] - q[1]); for (const [tx, ty] of spots) drawTower(tx, ty, tr, rc, col, tier);
  if (tier >= 3) drawPalace(X, Y - 1, rc, col, t);
  if (tier >= 2) drawGate(X, Y + rr, rc, col, tier, t);
  ctx.restore();
}
function drawHouse(hx, hy, c) {
  if (c === 'steppe') { ctx.fillStyle = '#efe9dc'; ctx.beginPath(); ctx.arc(hx, hy, 2.8, 0, 7); ctx.fill(); ctx.strokeStyle = '#6b5a45'; ctx.lineWidth = 0.6; ctx.stroke(); ctx.fillStyle = '#6b5a45'; ctx.beginPath(); ctx.arc(hx, hy, 0.9, 0, 7); ctx.fill(); ctx.fillRect(hx - 0.5, hy + 1.6, 1, 1.2); return; }
  if (c === 'gaya') { ctx.strokeStyle = '#3b2616'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(hx - 2, hy + 2.8); ctx.lineTo(hx - 2, hy + 0.6); ctx.moveTo(hx + 2, hy + 2.8); ctx.lineTo(hx + 2, hy + 0.6); ctx.stroke(); ctx.fillStyle = '#9a7046'; ctx.fillRect(hx - 2.4, hy - 1.6, 4.8, 2.4); ctx.fillStyle = '#c2a15c'; ctx.beginPath(); ctx.moveTo(hx - 3.4, hy - 1.4); ctx.lineTo(hx, hy - 5.2); ctx.lineTo(hx + 3.4, hy - 1.4); ctx.fill(); return; }
  if (c === 'wa') { ctx.fillStyle = '#7a5636'; ctx.fillRect(hx - 2.3, hy - 1.2, 4.6, 3.6); ctx.fillStyle = '#a8854f'; ctx.beginPath(); ctx.moveTo(hx - 3.2, hy - 1); ctx.lineTo(hx - 0.6, hy - 5.4); ctx.lineTo(hx + 0.6, hy - 5.4); ctx.lineTo(hx + 3.2, hy - 1); ctx.fill(); ctx.strokeStyle = '#5a3f22'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(hx - 1.2, hy - 5.6); ctx.lineTo(hx + 1.2, hy - 5.6); ctx.stroke(); return; }
  if (c === 'ainu') { ctx.fillStyle = '#6e5a3a'; ctx.fillRect(hx - 2.4, hy - 0.8, 4.8, 3.4); ctx.fillStyle = '#b39a62'; ctx.beginPath(); ctx.moveTo(hx - 3.4, hy - 0.6); ctx.lineTo(hx - 1.8, hy - 4.6); ctx.lineTo(hx + 1.8, hy - 4.6); ctx.lineTo(hx + 3.4, hy - 0.6); ctx.closePath(); ctx.fill(); return; }
  const wall = { north: '#cfc6b4', west: '#ece3cf', east: '#efe2c2', ryu: '#e8dcc0' }[c] || '#e9dcc0', roof = { north: '#3c4048', west: '#5d6878', east: '#8a5634', ryu: '#b5532f' }[c] || '#7b4e30';
  ctx.fillStyle = wall; ctx.fillRect(hx - 2.5, hy - 1.5, 5, 4);
  ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(hx - 3.8, hy - 2.2); ctx.quadraticCurveTo(hx - 2.4, hy - 1.2, hx - 1.6, hy - 3.8); ctx.lineTo(hx + 1.6, hy - 3.8); ctx.quadraticCurveTo(hx + 2.4, hy - 1.2, hx + 3.8, hy - 2.2); ctx.lineTo(hx + 2.8, hy - 1.3); ctx.lineTo(hx - 2.8, hy - 1.3); ctx.closePath(); ctx.fill();
  if (c === 'east') { ctx.fillStyle = '#e2b64a'; ctx.fillRect(hx - 0.4, hy - 4.4, 0.8, 0.8); }
}
function drawKeep(X, Y, c, col) {
  if (c === 'steppe') { ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; ctx.moveTo(X + Math.cos(a) * 5, Y + Math.sin(a) * 5); ctx.lineTo(X + Math.cos(a) * 5, Y + Math.sin(a) * 5 - 2.4); } ctx.stroke(); drawHouse(X, Y, 'steppe'); ctx.fillStyle = col; ctx.fillRect(X - 1.5, Y - 1.5, 3, 3); return; }
  if (c === 'wa') { ctx.fillStyle = '#e8e4da'; ctx.fillRect(X - 4.5, Y - 2, 9, 6); ctx.fillStyle = '#3e4148'; for (let k = 0; k < 3; k++) { const w = 6 - k * 1.6, y0 = Y - 2 - k * 3; ctx.beginPath(); ctx.moveTo(X - w, y0); ctx.lineTo(X - w + 1.6, y0 - 2.2); ctx.lineTo(X + w - 1.6, y0 - 2.2); ctx.lineTo(X + w, y0); ctx.fill(); if (k < 2) { ctx.fillStyle = '#e8e4da'; ctx.fillRect(X - w + 1.8, y0 - 3.2, (w - 1.8) * 2, 1.2); ctx.fillStyle = '#3e4148'; } } ctx.fillStyle = col; ctx.fillRect(X - 1.2, Y, 2.4, 2.4); return; }
  const stone = { north: '#b9b2a2', west: '#c9ccce', east: '#d4c8a8', gaya: '#a89a86' }[c] || '#c9ccce';
  ctx.fillStyle = stone; ctx.fillRect(X - 5, Y - 5, 10, 10); ctx.fillStyle = c === 'north' ? '#4a4d52' : '#5a5f63'; for (let i = -5; i <= 3; i += 4) ctx.fillRect(X + i, Y - 7, 2.5, 2.5);
  if (c === 'east' || c === 'west' || c === 'north') { ctx.fillStyle = { north: '#3c4048', west: '#5d6878', east: '#8a5634' }[c]; ctx.beginPath(); ctx.moveTo(X - 4.2, Y - 3); ctx.quadraticCurveTo(X - 2.5, Y - 2.2, X - 2, Y - 5.4); ctx.lineTo(X + 2, Y - 5.4); ctx.quadraticCurveTo(X + 2.5, Y - 2.2, X + 4.2, Y - 3); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = col; ctx.fillRect(X - 2, Y - 1, 4, 4);
}
function drawLandmark(x, y, c) {
  ctx.save(); ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 0.6;
  if (c === 'north') { ctx.fillStyle = '#b9b2a2'; for (let k = 0; k < 4; k++) { const w = 8 - k * 1.8; ctx.fillRect(x - w / 2, y - k * 2.2, w, 2.2); ctx.strokeRect(x - w / 2, y - k * 2.2, w, 2.2); } }
  else if (c === 'west') { ctx.fillStyle = '#cfcac0'; for (let k = 0; k < 5; k++) { const w = 6.4 - k * 0.9; ctx.fillRect(x - w / 2, y - k * 2.4, w, 0.9); ctx.strokeRect(x - w / 2, y - k * 2.4, w, 0.9); ctx.fillRect(x - w / 4, y - k * 2.4 - 1.5, w / 2, 1.5); } ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 15); ctx.stroke(); }
  else if (c === 'east') { ctx.fillStyle = '#d8c7a0'; ctx.beginPath(); ctx.moveTo(x - 3.6, y + 1); ctx.quadraticCurveTo(x - 4.2, y - 6, x - 1.8, y - 9); ctx.lineTo(x + 1.8, y - 9); ctx.quadraticCurveTo(x + 4.2, y - 6, x + 3.6, y + 1); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#a58f66'; ctx.fillRect(x - 2.4, y - 10.6, 4.8, 1.6); ctx.fillStyle = '#2a2018'; ctx.fillRect(x - 0.7, y - 5, 1.4, 1.4); }
  else if (c === 'gaya') { ctx.fillStyle = '#5b3d26'; ctx.beginPath(); ctx.moveTo(x - 4, y + 1); ctx.lineTo(x - 1.6, y - 8); ctx.lineTo(x + 1.6, y - 8); ctx.lineTo(x + 4, y + 1); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,' + (120 + Math.round(Math.random() * 60)) + ',40,.95)'; ctx.beginPath(); ctx.arc(x, y - 8.5, 1.4, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(90,85,80,.45)'; ctx.beginPath(); ctx.arc(x + 1, y - 12, 2, 0, 7); ctx.fill(); }
  else if (c === 'steppe') { ctx.strokeStyle = '#4a3420'; ctx.lineWidth = 0.9; ctx.beginPath(); for (const dx of [-3, 0, 3]) { ctx.moveTo(x + dx, y + 1); ctx.lineTo(x + dx, y - 10 + Math.abs(dx) * 0.6); } ctx.stroke(); const cols = ['#3b6fc4', '#e8e4da', '#c8382c']; [-3, 0, 3].forEach((dx, k) => { ctx.fillStyle = cols[k]; ctx.fillRect(x + dx, y - 9 + Math.abs(dx) * 0.6, 2.4, 1.2); }); ctx.fillStyle = '#9a9488'; ctx.fillRect(x - 2, y, 4, 1.6); }
  else if (c === 'hua') { ctx.fillStyle = '#b3342a'; ctx.fillRect(x - 4.4, y - 7, 1.2, 8); ctx.fillRect(x + 3.2, y - 7, 1.2, 8); ctx.fillRect(x - 1.1, y - 6, 1, 7); ctx.fillRect(x + 0.1, y - 6, 1, 7); ctx.fillStyle = '#3f5f52'; ctx.beginPath(); ctx.moveTo(x - 6.2, y - 7); ctx.quadraticCurveTo(x - 3, y - 8, x - 2.4, y - 10.4); ctx.lineTo(x + 2.4, y - 10.4); ctx.quadraticCurveTo(x + 3, y - 8, x + 6.2, y - 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e2b64a'; ctx.fillRect(x - 2, y - 6.4, 4, 1.2); }
  else if (c === 'wa') { ctx.fillStyle = '#c8382c'; ctx.fillRect(x - 3.2, y - 7, 1.1, 8); ctx.fillRect(x + 2.1, y - 7, 1.1, 8); ctx.fillRect(x - 4.4, y - 8, 8.8, 1.2); ctx.fillRect(x - 3.4, y - 5.8, 6.8, 0.8); ctx.fillStyle = '#1e1e1e'; ctx.fillRect(x - 4.6, y - 8.6, 9.2, 0.6); }
  else if (c === 'ainu') { ctx.fillStyle = '#e8dcc0'; for (const dx of [-3, -1, 1, 3]) { ctx.fillRect(x + dx - 0.4, y - 8 + Math.abs(dx) * 0.5, 0.8, 9 - Math.abs(dx) * 0.5); ctx.beginPath(); ctx.arc(x + dx, y - 8 + Math.abs(dx) * 0.5, 0.9, 0, 7); ctx.fill(); } ctx.fillStyle = '#5a4630'; ctx.fillRect(x - 4, y, 8, 1.4); }
  else if (c === 'ryu') { ctx.fillStyle = '#d9cdb0'; ctx.beginPath(); ctx.moveTo(x - 5, y + 1); ctx.quadraticCurveTo(x - 5, y - 6, x, y - 7); ctx.quadraticCurveTo(x + 5, y - 6, x + 5, y + 1); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2a2018'; ctx.beginPath(); ctx.moveTo(x - 1.4, y + 1); ctx.lineTo(x - 1.4, y - 2); ctx.quadraticCurveTo(x, y - 3.6, x + 1.4, y - 2); ctx.lineTo(x + 1.4, y + 1); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#b5532f'; ctx.fillRect(x - 2, y - 8.4, 4, 1.4); }
  ctx.restore();
}
function drawStele(st) {
  const X = st.x * K, Y = st.y * K; const sel = st && window._selStele === st.id;
  ctx.save();
  if (st.down) { ctx.fillStyle = '#8f8b84'; ctx.fillRect(X - 6, Y - 1, 12, 3.4); ctx.strokeStyle = '#2b2924'; ctx.lineWidth = 0.7; ctx.strokeRect(X - 6, Y - 1, 12, 3.4); ctx.fillStyle = '#5c5952'; ctx.fillRect(X - 7, Y + 2.4, 3, 1.4); }
  else {
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(X - 2, Y + 1, 7, 2);
    ctx.fillStyle = '#6e6a62'; ctx.fillRect(X - 4, Y, 8, 2.4);
    ctx.fillStyle = '#a7a39a'; ctx.fillRect(X - 2.4, Y - 12, 4.8, 12); ctx.strokeStyle = '#2b2924'; ctx.lineWidth = 0.7; ctx.strokeRect(X - 2.4, Y - 12, 4.8, 12);
    ctx.strokeStyle = '#5c5952'; ctx.lineWidth = 0.4; ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(X - 1.5 + k, Y - 10.5); ctx.lineTo(X - 1.5 + k, Y - 1.5); } ctx.stroke();
    if (st.cult === 'north' || st.cult === 'steppe') { ctx.fillStyle = '#7f7b72'; ctx.beginPath(); ctx.moveTo(X - 2.6, Y - 12); ctx.lineTo(X, Y - 14); ctx.lineTo(X + 2.6, Y - 12); ctx.fill(); }
    else { ctx.fillStyle = '#5d5a54'; ctx.beginPath(); ctx.moveTo(X - 3.6, Y - 11.6); ctx.quadraticCurveTo(X, Y - 15.5, X + 3.6, Y - 11.6); ctx.fill(); }
  }
  if (sel) { ctx.beginPath(); ctx.arc(X, Y - 5, 10, 0, 7); ctx.setLineDash([3, 3]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]); }
  if (sel || view.s > view.fit * 1.8 * ZS) { ctx.font = '700 ' + lz(8.5) + 'px "Gowun Batang",serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(10,14,14,.8)'; ctx.fillStyle = st.down ? '#c9c4ba' : '#f3e6c4'; const lab = st.king + ' 비' + (st.down ? ' (쓰러짐)' : ''); tlabel(lab, X, Y + 11); }
  ctx.restore();
}
// --- 고을 그림 캐시 ---
// 집·성벽·망루·궁궐·깃발 같은 '잘 안 바뀌는' 부분은 고을마다 작은 캔버스에 한 번 그려 두고, 매 프레임엔 그 그림만 붙인다.
// (고을 400곳의 집과 망루를 매번 새로 그리는 일이 화면 그리기 시간의 90%를 차지했다)
// 사람·가축·불길·봉쇄 표시·건설 막대·이름표처럼 움직이거나 자주 바뀌는 것은 따로 매 프레임 그린다.
const SPR = new Map(), SPR_PAD = 30, SPR_SCALES = [0.25, 0.375, 0.5, 0.75, 1, 1.5, 2, 3, 4];
let sprPix = 0;
function sprScale() { const want = view.s * view.dpr; for (const k of SPR_SCALES) if (k >= want * 0.95) return k; return SPR_SCALES[SPR_SCALES.length - 1]; }
function settlementSprite(s, f, X, Y, R, tier, col) {
  const sc = sprScale();
  const key = sc + '|' + R.toFixed(1) + '|' + tier + '|' + (s.castle ? 1 : 0) + '|' + s.cult + '|' + col + '|' + s.wall + '|' + (s.castle ? 0 : clamp(Math.round(s.pop / 22), 2, 10)) + '|' + s.tower + '|' + s.bar + '|' + (s.landmark || '') + '|' + (s.spec || '') + '|' + (s.outpost ? s.post : '');
  let e = SPR.get(s.id);
  if (e && e.key === key) { SPR.delete(s.id); SPR.set(s.id, e); return e; } // 최근에 쓴 것을 뒤로 (오래 안 쓴 것부터 버린다)
  const half = R + SPR_PAD, px = Math.max(8, Math.ceil(half * 2 * sc));
  let cvs = e && e.cv.width === px ? e.cv : null; if (e) sprPix -= e.cv.width * e.cv.height;
  if (!cvs) { cvs = document.createElement('canvas'); cvs.width = cvs.height = px; }
  const g = cvs.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px);
  g.setTransform(sc, 0, 0, sc, -(X - half) * sc, -(Y - half) * sc);
  const saved = ctx; ctx = g;
  try { drawSettlementStatic(s, f, X, Y, R, tier, col); } finally { ctx = saved; }
  e = { key, cv: cvs, half }; SPR.delete(s.id); SPR.set(s.id, e); sprPix += px * px;
  // 메모리 한도: 그림이 너무 많아지면 오래 안 그린 고을부터 버린다
  while (SPR.size > 450 || sprPix > 30e6) { const [k0, e0] = SPR.entries().next().value; SPR.delete(k0); sprPix -= e0.cv.width * e0.cv.height; if (k0 === s.id) break; }
  return e;
}
// --- 이름표 그림 캐시 ---
// 글자 테두리(strokeText)는 무척 무겁다(화면 그리기의 4분의 1). 같은 글자·글꼴·색이면 한 번 그려 둔 작은 그림을 붙인다.
// 글꼴·색·굵기·정렬은 지금 ctx 설정을 그대로 따른다 (ctx.strokeText + ctx.fillText 한 쌍과 같은 모습).
const LBL = new Map(); let lblPix = 0; const lblMeasure = document.createElement('canvas').getContext('2d');
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { LBL.clear(); lblPix = 0; }); // 글꼴이 늦게 오면 다시 그린다
// 숫자처럼 자주 바뀌는 글자(병력 수·피해·승산·길이)는 그릴 때마다 새 그림을 만들게 되어 오히려 느리다: 바로 그린다
function dlabel(txt, x, y) { ctx.strokeText(txt, x, y); ctx.fillText(txt, x, y); }
function tlabel(txt, x, y, sc0) {
  const sc = sc0 || sprScale(), font = ctx.font, fill = ctx.fillStyle, stroke = ctx.strokeStyle, lw = ctx.lineWidth, al = ctx.textAlign;
  const key = sc + '|' + font + '|' + fill + '|' + stroke + '|' + lw + '|' + al + '|' + txt;
  let e = LBL.get(key);
  if (e) { LBL.delete(key); LBL.set(key, e); }
  else {
    lblMeasure.font = font; const mt = lblMeasure.measureText(txt);
    const asc = Math.ceil(mt.actualBoundingBoxAscent || 10), desc = Math.ceil(mt.actualBoundingBoxDescent || 3), pad = Math.ceil(lw) + 2;
    const w = Math.ceil(mt.width) + pad * 2, h = asc + desc + pad * 2;
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * sc)); c.height = Math.max(1, Math.ceil(h * sc));
    const g = c.getContext('2d'); g.scale(sc, sc); g.font = font; g.textAlign = al;
    const ox = al === 'center' ? w / 2 : al === 'right' || al === 'end' ? w - pad : pad, oy = pad + asc;
    if (lw > 0) { g.lineWidth = lw; g.strokeStyle = stroke; g.strokeText(txt, ox, oy); } g.fillStyle = fill; g.fillText(txt, ox, oy);
    e = { c, w, h, ox, oy }; LBL.set(key, e); lblPix += c.width * c.height;
    while (LBL.size > 1500 || lblPix > 16e6) { const [k0, e0] = LBL.entries().next().value; LBL.delete(k0); lblPix -= e0.c.width * e0.c.height; }
  }
  ctx.drawImage(e.c, x - e.ox, y - e.oy, e.w, e.h);
}
// --- 이름표 자리 잡기 ---
// 정적 층을 그리는 동안 이름표는 바로 그리지 않고 모아 둔다(LQ). 다 모으면 중요한 것부터 자리를 잡고,
// 이미 놓인 이름표와 겹치면 다른 자리(alts)를 해 보고 그래도 겹치면 뺀다. 늦은 판에 고을 이름이 서로 덮이던 문제.
// 모은 이름표는 화면 해상도를 낮추는 프레임 지키기(dynScale)와 상관없이 원래 해상도의 별도 캔버스에 그려 흐려지지 않게 한다.
let LQ = null;
function qlabel(txt, x, y, pri, alts) {
  if (!LQ) { tlabel(txt, x, y); return; }
  LQ.push({ txt, x, y, pri, alts, font: ctx.font, fill: ctx.fillStyle, stroke: ctx.strokeStyle, lw: ctx.lineWidth, al: ctx.textAlign });
}
function placeLabels(list) {
  list.sort((a, b) => a.pri - b.pri);
  const boxes = [], out = [];
  for (const L of list) {
    lblMeasure.font = L.font; const w = lblMeasure.measureText(L.txt).width, fs = parseFloat((L.font.match(/([\d.]+)px/) || [0, 10])[1]);
    const pad = fs * 0.15, x0 = L.al === 'center' ? -w / 2 : L.al === 'right' || L.al === 'end' ? -w : 0;
    let put = null;
    for (const [dx, dy] of [[0, 0], ...(L.alts || [])]) {
      const b = [L.x + dx + x0 - pad, L.y + dy - fs - pad, L.x + dx + x0 + w + pad, L.y + dy + fs * 0.3 + pad];
      if (L.pri <= 0 || !boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) { put = [dx, dy, b]; break; }
    }
    if (!put) continue;
    boxes.push(put[2]); out.push([L, put[0], put[1]]);
  }
  return out;
}
let lblCv = null;
function drawLabelLayer(list, sc) {
  if (!lblCv) { lblCv = document.createElement('canvas'); lblCv.className = 'mapbg'; lblCv.setAttribute('aria-hidden', 'true'); vp.insertBefore(lblCv, cv); }
  const d = view.ldpr || view.dpr, w = Math.round(view.cw * d), h = Math.round(view.ch * d);
  if (lblCv.width !== w || lblCv.height !== h) { lblCv.width = w; lblCv.height = h; }
  const g = lblCv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  g.setTransform(d * view.s, 0, 0, d * view.s, d * view.x, d * view.y); g.imageSmoothingQuality = 'high';
  const saved = ctx; ctx = g;
  try { for (const [L, dx, dy] of placeLabels(list)) { ctx.font = L.font; ctx.fillStyle = L.fill; ctx.strokeStyle = L.stroke; ctx.lineWidth = L.lw; ctx.textAlign = L.al; tlabel(L.txt, L.x + dx, L.y + dy, sc); } }
  finally { ctx = saved; }
}
// --- 병사 그림 캐시 ---
// 자세히 보기에서 병사 하나를 그리는 데 그리기 명령이 15~20번 든다. 모양(병종·나라 색·방향·걸음 단계)이 같으면 한 번 그린 그림을 붙인다.
// 걸음(bob)은 7단계로 나눈다. 그림 범위는 병사 기준 가로 -8~+9, 세로 -9~+4.
const SOLD = new Map(); const SOLD_X = 8, SOLD_Y = 9, SOLD_W = 17, SOLD_H = 13;
function drawSoldierCached(x, y, kind, col, face, bob) {
  const sc = sprScale(), bq = Math.round(clamp(bob, -1, 1) * 3) / 3, key = sc + '|' + kind + '|' + col + '|' + face + '|' + bq;
  let c = SOLD.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil(SOLD_W * sc); c.height = Math.ceil(SOLD_H * sc);
    const g = c.getContext('2d'); g.scale(sc, sc); const saved = ctx; ctx = g;
    try { drawSoldier(SOLD_X, SOLD_Y, kind, col, face, true, bq); } finally { ctx = saved; }
    SOLD.set(key, c); if (SOLD.size > 1200) SOLD.delete(SOLD.keys().next().value);
  }
  ctx.drawImage(c, x - SOLD_X, y - SOLD_Y, SOLD_W, SOLD_H);
}
function drawSettlementStatic(s, f, X, Y, R, tier, col) {
  if (tier) drawFortBack(X, Y, R, tier, s.castle);
  ctx.beginPath(); if (s.castle) ctx.rect(X - R, Y - R, R * 2, R * 2); else ctx.arc(X, Y, R, 0, 7);
  ctx.fillStyle = 'rgba(40,30,20,0.18)'; ctx.fill();
  if (s.wall > 0) {
    ctx.lineWidth = [0, 1.8, 3.2, 3.6][s.wall]; ctx.strokeStyle = ['', '#7a5530', '#946f3d', '#dfe2e4'][s.wall];
    ctx.setLineDash(s.wall === 1 ? [2.5, 2] : []); ctx.stroke(); ctx.setLineDash([]);
    if (s.wall === 3) { ctx.fillStyle = '#b9bec2'; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const ax = s.castle ? dx * R : dx * R * 0.707, ay = s.castle ? dy * R : dy * R * 0.707; ctx.fillRect(X + ax - 2.5, Y + ay - 2.5, 5, 5); } }
    if (s.wall >= 2) { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(60,45,30,.55)'; ctx.stroke(); }
  } else { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(40,30,20,.35)'; ctx.stroke(); }
  if (s.castle) {
    drawKeep(X, Y, s.cult, col); if (tier) drawFortFront(X, Y, R, tier, true, s.cult, col, 0);
  } else {
    const n = clamp(Math.round(s.pop / 22), 2, 10);
    for (let i = 0; i < n; i++) {
      const a = hash(s.id * 7 + i) * 6.283, r = (R - 4) * (0.15 + 0.7 * hash(s.id * 13 + i * 3));
      const hx = X + Math.cos(a) * r, hy = Y + Math.sin(a) * r;
      drawHouse(hx, hy, s.cult);
    }
  }
  if (s.outpost) { ctx.save(); ctx.strokeStyle = s.post === 'atk' ? '#e0553a' : '#4a8fd8'; ctx.lineWidth = 2.2; if (s.post === 'atk') ctx.setLineDash([4, 2]); ctx.strokeRect(X - R - 3, Y - R - 3, R * 2 + 6, R * 2 + 6); ctx.restore(); }
  for (let i = 0; i < s.tower; i++) { const tx = X - R + 4 + i * 7, ty = Y - R - 3; ctx.fillStyle = '#d7dadd'; ctx.strokeStyle = '#4b4f53'; ctx.lineWidth = 0.8; ctx.fillRect(tx, ty - 6, 4.5, 6); ctx.strokeRect(tx, ty - 6, 4.5, 6); ctx.fillStyle = '#e8c04a'; ctx.fillRect(tx + 1.2, ty - 4.8, 2, 1.6); }
  if (s.bar > 0) { const bx = X + R - 3, by = Y + R - 4; ctx.fillStyle = s.bar > 1 ? '#a5372b' : '#c9573f'; ctx.beginPath(); ctx.moveTo(bx - 5, by + 4); ctx.lineTo(bx, by - 5); ctx.lineTo(bx + 5, by + 4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#2b1410'; ctx.lineWidth = 0.9; ctx.stroke(); }
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X, Y - R - 1); ctx.lineTo(X, Y - R - 9); ctx.stroke();
  ctx.fillStyle = col; ctx.fillRect(X, Y - R - 9, 7, 4.5);
  if (tier && !s.castle) drawFortFront(X, Y, R, tier, false, s.cult, col, 0);
  if (s.landmark) drawLandmark(X + R + 5, Y + 1, s.landmark);
  if (s.spec) { const g = Sim.GOODS[s.spec]; const dx = X - R - 1, dy = Y + R - 1; ctx.beginPath(); ctx.moveTo(dx, dy - 3.6); ctx.lineTo(dx + 3.6, dy); ctx.lineTo(dx, dy + 3.6); ctx.lineTo(dx - 3.6, dy); ctx.closePath(); ctx.fillStyle = g.col; ctx.fill(); ctx.strokeStyle = '#1a120b'; ctx.lineWidth = 0.9; ctx.stroke(); }
}
// 고을 그리기는 두 갈래: 잘 안 바뀌는 부분(정적 층)과 움직이는 부분(매 프레임)
function setGeom(s) { const tier = fortTier(s); return [tier, s.outpost ? 7 : s.castle ? 9 + tier * 2.2 : clamp(5 + Math.sqrt(s.pop) * 0.7, 6, 17) + tier * 1.2]; }
function drawSettlementBase(s, f) {
  const X = s.x * K, Y = s.y * K; const col = f ? f.color : '#999'; const [tier, R] = setGeom(s);
  // 포구 잔교는 고을 그림 아래에 깐다 (멀리서 보면 1픽셀도 안 되므로 생략)
  if (s.port && s.dock >= 0 && view.s * view.dpr >= 0.3) {
    const DX = (s.dock % W + 0.5) * K, DY = (((s.dock / W) | 0) + 0.5) * K; ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(DX, DY); ctx.stroke(); ctx.strokeStyle = '#a77a4a'; ctx.lineWidth = 2.4; ctx.setLineDash([1.2, 0.8]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#8a6239'; ctx.fillRect(DX - 3, DY - 3, 6, 6); ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 0.8; ctx.strokeRect(DX - 3, DY - 3, 6, 6);
    if (s.yard) { const ex = DX + (DX - X) * 0.15 + 5, ey = DY + (DY - Y) * 0.15; ctx.fillStyle = '#6f5134'; ctx.fillRect(ex - 6, ey - 2.5, 12, 5); ctx.strokeStyle = '#d9c39a'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = -5; k <= 5; k += 2) { ctx.moveTo(ex + k, ey - 2.5); ctx.lineTo(ex + k, ey + 2.5); } ctx.stroke(); ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(ex + 6, ey + 2.5); ctx.lineTo(ex + 6, ey - 8); ctx.lineTo(ex + 1, ey - 6); ctx.stroke();
      if (s.shipBuild) { const pr = 1 - s.shipBuild.left / (Sim.SHIPS[s.shipBuild.type].time || 1); ctx.strokeStyle = '#c99a5c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(ex, ey, 5 * Math.max(0.3, pr), 1.8, 0, 0, 7); ctx.stroke(); } }
  }
  // 고을 그림은 이미 화면 배율에 맞춰 그려 두었으니 가벼운 보간으로 붙인다
  const spr = settlementSprite(s, f, X, Y, R, tier, col);
  const q0 = ctx.imageSmoothingQuality; ctx.imageSmoothingQuality = 'low'; ctx.drawImage(spr.cv, X - spr.half, Y - spr.half, spr.half * 2, spr.half * 2); ctx.imageSmoothingQuality = q0;
  if (s.build) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(X - 8, Y + R + 2, 16, 3); ctx.fillStyle = '#f0c24b'; ctx.fillRect(X - 8, Y + R + 2, 16 * (1 - s.build.left / ({ wall: 2 + s.wall, res: 3, bar: 3 }[s.build.kind] || 2)), 3); }
  const label = (s.capital || (st.sel && st.sel.type === 'set' && st.sel.id === s.id) || (cfg.labels === 1 && view.s > view.fit * 1.9 * ZS && (s.castle || s.pop > 90)) || (cfg.labels === 2 && view.s > view.fit * 1.4 * ZS));
  if (label) { ctx.font = '600 ' + lz(10) + 'px "Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,14,.75)'; const txt = Sim.setName(s); const ly = Y + R + 13 + (tier >= 2 ? 7 : 0) + (tier >= 3 ? 6 : 0); ctx.fillStyle = '#f2f4f1';
    // 자리 순서: 고른 고을(늘 보임) → 수도 → 성 → 인구 많은 곳
    const pri = (st.sel && st.sel.type === 'set' && st.sel.id === s.id) ? 0 : s.capital ? 2 : s.castle ? 3 + 1 / (1 + s.pop) : 4 + 1 / (1 + s.pop);
    qlabel(txt, X, ly, pri); }
}
function drawSettlementLive(s, t, ppl, liv) {
  const X = s.x * K, Y = s.y * K; const [, R] = setGeom(s);
  if (ppl) {
    const np = Math.min(14, Math.floor(s.pop / 6));
    for (let i = 0; i < np; i++) { const a = hash(s.id * 3 + i) * 6.283 + t * (0.12 + hash(i + s.id) * 0.2) * (i % 2 ? 1 : -1), r = R + 3 + hash(i * 5 + s.id) * 10; ppl.rect(X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.8, 1.8, 1.8); }
    const nl = Math.min(9, Math.floor(s.live / 5));
    for (let i = 0; i < nl; i++) { const a = hash(s.id * 11 + i) * 6.283 + t * 0.05, r = R + 10 + hash(i * 9 + s.id) * 10; liv.rect(X + Math.cos(a) * r, Y + Math.sin(a) * r, 2.4, 1.8); }
  }
  if (cfg.fire && (s.burnUntil || 0) > Sim.S.clock) { const fl = 0.5 + 0.5 * Math.sin(t * 9 + s.id); for (let k = 0; k < 4; k++) { const fx2 = X + (hash(s.id + k) - 0.5) * R * 1.4, fy2 = Y + (hash(s.id * 3 + k) - 0.5) * R; ctx.fillStyle = 'rgba(255,' + Math.round(120 + 80 * fl) + ',40,.9)'; ctx.beginPath(); ctx.moveTo(fx2 - 2, fy2); ctx.quadraticCurveTo(fx2, fy2 - 6 - fl * 3, fx2 + 2, fy2); ctx.fill(); ctx.fillStyle = 'rgba(60,55,50,' + (0.25 + 0.15 * fl) + ')'; ctx.beginPath(); ctx.arc(fx2 + Math.sin(t + k) * 2, fy2 - 9 - ((t * 6 + k * 4) % 10), 2.5 + ((t * 3 + k) % 3), 0, 7); ctx.fill(); } }
  if (s.blkUntil > Sim.S.clock) { const p = 0.5 + 0.5 * Math.sin(t * 3); ctx.strokeStyle = 'rgba(224,85,58,' + (0.45 + 0.4 * p) + ')'; ctx.lineWidth = 1.4; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(X, Y, R + 5, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}
// --- 군대 대열 그림 캐시 ---
const FORM = new Map(), FORM_R = 30;
function formationPts(n, cols, hN, lN, arcN, hx, hy, fight, phq) {
  const px = -hy, py = hx, pts = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols), c = (i % cols) - (cols - 1) / 2; let ox, oy;
    if (fight) { const th = Math.sin(phq * 2.2 + i * 2.3) * 1.2; const fw = 2 - row * 3.6 + th; ox = hx * fw + px * c * 3.6; oy = hy * fw + py * c * 3.6; }
    else { ox = -hx * (5.5 + row * 4.2) + px * c * 4; oy = -hy * (5.5 + row * 4.2) + py * c * 4; }
    pts.push([ox, oy, i < hN ? 2 : (i < hN + lN ? 3 : (i >= n - arcN ? 1 : 0)), i]);
  }
  pts.sort((p, q) => p[1] - q[1]);
  return pts;
}
function formationSprite(n, cols, hN, lN, arcN, hq, hx, hy, fight, moving, col, face, detail, pb) {
  const sc = sprScale(), anim = moving || fight, key = sc + '|' + n + '|' + cols + '|' + hN + '|' + lN + '|' + arcN + '|' + hq + '|' + (fight ? 1 : 0) + (moving ? 1 : 0) + (detail ? 1 : 0) + '|' + col + '|' + (anim ? pb : 0);
  let e = FORM.get(key);
  if (e) { FORM.delete(key); FORM.set(key, e); return e; }
  const phq = (anim ? pb : 0) / 8 * 6.2832, px = Math.ceil(FORM_R * 2 * sc);
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'); g.scale(sc, sc); const saved = ctx; ctx = g;
  try {
    for (const [sx, sy, kd, i] of formationPts(n, cols, hN, lN, arcN, hx, hy, fight, phq)) {
      const bob = moving ? Math.sin(phq + i * 1.7) : (fight ? Math.sin(phq * 2 + i) * 0.6 : 0);
      if (detail) drawSoldierCached(FORM_R + sx, FORM_R + sy, kd, col, face, bob); else drawSoldier(FORM_R + sx, FORM_R + sy, kd, col, face, false, bob);
    }
  } finally { ctx = saved; }
  e = { c }; FORM.set(key, e); if (FORM.size > 700) FORM.delete(FORM.keys().next().value);
  return e;
}
function drawArmy(a, S) {
  const f = S.facs.get(a.fid); const col = f ? f.color : '#999'; const t = S.sets.get(a.tid);
  if (a.state === 'march' && (t || a.kind === 'cut')) { ctx.setLineDash([3, 4]); ctx.strokeStyle = a.kind === 'cut' ? 'rgba(224,85,58,.6)' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x * K, a.y * K); ctx.lineTo((t ? t.x : a.tx) * K, (t ? t.y : a.ty) * K); ctx.stroke(); ctx.setLineDash([]); }
  let hx = a.hdx || 1, hy = a.hdy || 0;
  if ((a.state === 'siege' || a.state === 'blockade') && t) { const d = Math.hypot(t.x - a.x, t.y - a.y) || 1; hx = (t.x - a.x) / d; hy = (t.y - a.y) / d; }
  const X = a.x * K, Y = a.y * K, px = -hy, py = hx; const fight = a.state === 'siege' || a.state === 'melee' || a.state === 'breach';
  if (a.hidden) ctx.globalAlpha = 0.38;
  const n = clamp(Math.round(a.size / 3), 3, 30), cols = fight ? Math.min(9, Math.ceil(Math.sqrt(n * 2.2))) : Math.min(6, Math.ceil(Math.sqrt(n * 0.8)));
  const hN = Math.round(n * (a.hcav != null ? a.hcav : a.cav * 0.4)), lN = Math.round(n * (a.lcav != null ? a.lcav : a.cav * 0.6)), arcN = Math.round(n * a.arc);
  const detail = !!cfg.detail && view.s > view.fit * 1.25 * ZS, moving = a.state === 'march' || a.state === 'return';
  // 대열 그림: 방향은 16갈래, 걸음은 한 바퀴를 8단계로 나눠 군대 하나를 한 장으로 그려 두고 붙인다
  // (병사마다 따로 붙이면 군대가 많을 때 그리기 명령이 수천 번이 되어 렉의 큰 원인이었다)
  const hq = Math.round(Math.atan2(hy, hx) / (Math.PI / 8)) & 15, qa = hq * Math.PI / 8; hx = Math.cos(qa); hy = Math.sin(qa);
  const face = hx >= -1e-9 ? 1 : -1, ph = performance.now() / 150, pb = Math.floor((ph % 6.2832) / 6.2832 * 8) & 7;
  if (view.s * view.dpr < 0.45) {
    // 멀리서 보면 병사 하나가 1~2픽셀이라 생김새가 보이지 않는다: 군대 하나를 한 번에 칠한다
    ctx.fillStyle = col; ctx.beginPath(); for (const [sx, sy] of formationPts(n, cols, hN, lN, arcN, hx, hy, fight, 0)) ctx.rect(X + sx - 1.4, Y + sy - 1.8, 2.8, 3.6); ctx.fill();
  } else {
    const fs = formationSprite(n, cols, hN, lN, arcN, hq, hx, hy, fight, moving, col, face, detail, pb);
    ctx.drawImage(fs.c, X - FORM_R, Y - FORM_R, FORM_R * 2, FORM_R * 2);
  }
  if (a.state === 'melee' && detail) { ctx.fillStyle = 'rgba(120,20,10,.5)'; for (let k = 0; k < 4; k++) { const hh = hash(a.id * 31 + k + Math.floor(ph / 6)); ctx.fillRect(X + hx * 4 + (hh - 0.5) * 14, Y + hy * 4 + (hash(k + a.id) - 0.5) * 10, 2, 1.2); } }
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
  if (a.state === 'siege' || a.state === 'breach') { ctx.beginPath(); ctx.arc(X, Y, 9 + pulse * 3, 0, 7); ctx.strokeStyle = 'rgba(255,110,80,' + (0.5 + 0.4 * pulse) + ')'; ctx.lineWidth = 2; ctx.stroke(); }
  if (a.state === 'blockade' && t) {
    const TX = t.x * K, TY = t.y * K, rr = 2.6 * K; ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.85; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(TX, TY, rr, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#efe6cf'; ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = 0.8;
    for (let k = 0; k < 8; k++) { const an = k / 8 * 6.283 + a.id; const ex = TX + Math.cos(an) * rr, ey = TY + Math.sin(an) * rr; ctx.beginPath(); ctx.moveTo(ex - 3, ey + 2); ctx.lineTo(ex, ey - 3); ctx.lineTo(ex + 3, ey + 2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  if ((a.vet || 0) >= 1 && (view.s > view.fit * 1.15 * ZS || a.vet >= 6)) { const lv = a.vet; if (lv >= 6) drawStar(X - 9, Y - 13, 3.6, '#f2c23a', '#6b4c0a'); else for (let k = 0; k < lv; k++) drawStar(X - 9 - k * 4.4, Y - 13, 2.1, '#dfe4ea', '#4b5259'); }
  if (a.camp) { ctx.fillStyle = '#efe6cf'; ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = 0.7; for (let k = 0; k < 4; k++) { const an = k * 1.571 + 0.6, tx = X + Math.cos(an) * 10, ty = Y + Math.sin(an) * 7; ctx.beginPath(); ctx.moveTo(tx - 2.6, ty + 1.8); ctx.lineTo(tx, ty - 2.6); ctx.lineTo(tx + 2.6, ty + 1.8); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
  if (a.state === 'hold' && !a.camp) { ctx.beginPath(); ctx.arc(X, Y, 8, 0, 7); ctx.setLineDash([3, 3]); ctx.strokeStyle = '#e0553a'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.setLineDash([]); }
  ctx.strokeStyle = '#15110d'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X, Y + 1); ctx.lineTo(X, Y - 13); ctx.stroke();
  ctx.fillStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.rect(X, Y - 13, a.cmd.title === '왕' ? 11 : 8, 5.5); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(X, Y, 3.8, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
  if (a.cmd.title === '왕') { ctx.fillStyle = '#f0c23a'; ctx.beginPath(); ctx.moveTo(X - 4, Y - 5); ctx.lineTo(X - 2, Y - 9); ctx.lineTo(X, Y - 6); ctx.lineTo(X + 2, Y - 9); ctx.lineTo(X + 4, Y - 5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#6b4c0a'; ctx.lineWidth = 0.8; ctx.stroke(); }
  const sel = st.sel && st.sel.type === 'army' && st.sel.id === a.id;
  if (sel) { ctx.beginPath(); ctx.arc(X, Y, 13, 0, 7); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }
  const zoomed = view.s > view.fit * 1.15 * ZS || sel;
  if (zoomed) { const mw = 18; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(X - mw / 2, Y + 9.8, mw, 3.6); ctx.fillStyle = a.supply < 25 ? '#e0553a' : '#e8c04a'; ctx.fillRect(X - mw / 2, Y + 9.9, mw * clamp(a.supply / 100, 0, 1), 1.5); ctx.fillStyle = (a.eq || 100) < 60 ? '#e0553a' : '#8fb6e8'; ctx.fillRect(X - mw / 2, Y + 11.6, mw * clamp((a.eq == null ? 100 : a.eq) / 150, 0, 1), 1.5); }
  if (zoomed) { const mw = 18; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(X - mw / 2, Y + 7, mw, 2.6); ctx.fillStyle = a.morale < 30 ? '#e0553a' : (a.morale < 60 ? '#e8b64a' : '#6fcf6a'); ctx.fillRect(X - mw / 2, Y + 7, mw * clamp(a.morale / 100, 0, 1), 2.6); }
  ctx.font = '700 ' + lz(9) + 'px "Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,14,.85)'; ctx.fillStyle = '#fff';
  const lab = a.hidden ? '매복 · ' + a.cmd.name : zoomed ? a.cmd.title + ' ' + a.cmd.name + ' · ' + Math.round(a.size)  : String(Math.round(a.size));
  dlabel(lab, X, Y + 19);
  if ((a.cmd.rank || 0) >= 3 || a.cmd.king) { ctx.fillStyle = a.cmd.king ? '#f0c23a' : (a.cmd.rank >= 4 ? '#e8b64a' : '#c9ced3'); ctx.beginPath(); for (let k = 0; k < 10; k++) { const an = -1.5708 + k * 0.6283, rr = k % 2 ? 1.4 : 3.2; ctx.lineTo(X + 10 + Math.cos(an) * rr, Y - 10 + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function drawFx(e) {
  const p = e.age / e.life;
  if (e.t === 'arrow') { if (e.age < 0) return; const q = e.age / e.life; const x = e.x0 + (e.x1 - e.x0) * q, y = e.y0 + (e.y1 - e.y0) * q - Math.sin(q * Math.PI) * Math.min(1.8, Math.hypot(e.x1 - e.x0, e.y1 - e.y0) * 0.25); const dx = e.x1 - e.x0, dy = e.y1 - e.y0, l = Math.hypot(dx, dy) || 1; ctx.strokeStyle = 'rgba(250,236,200,.95)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x * K, y * K); ctx.lineTo((x - dx / l * 0.9) * K, (y - dy / l * 0.9) * K); ctx.stroke(); }
  else if (e.t === 'spark') { if (e.age < 0) return; const X = e.x * K, Y = e.y * K, r = 1.5 + p * 4; ctx.strokeStyle = 'rgba(255,' + Math.round(230 - p * 120) + ',120,' + (1 - p) + ')'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * 1.571 + e.x; ctx.moveTo(X + Math.cos(a) * r * 0.3, Y + Math.sin(a) * r * 0.3); ctx.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } ctx.stroke(); }
  else if (e.t === 'dust') { ctx.fillStyle = 'rgba(170,140,100,' + 0.3 * (1 - p) + ')'; ctx.beginPath(); ctx.arc(e.x * K, e.y * K - p * 4, (e.r + p * 1.4) * K, 0, 7); ctx.fill(); }
  else if (e.t === 'dmg') { const a = 1 - Math.max(0, p - 0.5) * 2; ctx.font = (e.big ? '800 13px' : '700 9px') + ' "Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(20,8,4,' + a + ')'; ctx.fillStyle = 'rgba(255,' + (e.big ? 210 : 120) + ',90,' + a + ')'; const tx = '-' + e.v; dlabel(tx, e.x * K, e.y * K - p * 12); }
  else if (e.t === 'shock') { ctx.beginPath(); ctx.arc(e.x * K, e.y * K, 4 + p * 34, 0, 7); ctx.strokeStyle = 'rgba(255,250,235,' + 0.8 * (1 - p) + ')'; ctx.lineWidth = 3 * (1 - p) + 0.5; ctx.stroke(); }
  else if (e.t === 'splash') { if (e.age < 0) return; const X = e.x * K, Y = e.y * K, rr = (e.big ? 10 : 4) + p * (e.big ? 26 : 12); ctx.strokeStyle = 'rgba(225,240,250,' + 0.8 * (1 - p) + ')'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(X, Y, rr, rr * 0.55, 0, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(235,245,255,' + (1 - p) + ')'; for (let k = 0; k < (e.big ? 10 : 5); k++) { const an = k * 1.3 + e.x, h = Math.sin(p * Math.PI) * (e.big ? 12 : 7); ctx.fillRect(X + Math.cos(an) * rr * 0.5, Y - h * (0.5 + (k % 3) * 0.25), 1.4, 1.4); } }
  else if (e.t === 'cannon') { if (e.age < 0) return; const X0 = e.x * K, Y0 = e.y * K, X1 = e.x1 * K, Y1 = e.y1 * K, q = Math.min(1, p * 1.6); ctx.fillStyle = 'rgba(220,220,215,' + 0.5 * (1 - p) + ')'; ctx.beginPath(); ctx.arc(X0, Y0, 3 + p * 6, 0, 7); ctx.fill(); if (q < 1) { ctx.fillStyle = '#ffcf5a'; ctx.beginPath(); ctx.arc(X0 + (X1 - X0) * q, Y0 + (Y1 - Y0) * q - Math.sin(q * Math.PI) * 6, 1.6, 0, 7); ctx.fill(); } else { ctx.fillStyle = 'rgba(255,140,50,' + (1 - p) + ')'; ctx.beginPath(); ctx.arc(X1, Y1, 4, 0, 7); ctx.fill(); } }
  else if (e.t === 'flash') { ctx.beginPath(); ctx.arc(e.x * K, e.y * K, (6 + 20 * p), 0, 7); ctx.strokeStyle = (e.win ? 'rgba(255,120,80,' : 'rgba(255,230,160,') + (1 - p) + ')'; ctx.lineWidth = 3 * (1 - p) + 1; ctx.stroke(); }
  else if (e.t === 'glow') { const g = ctx.createRadialGradient(e.x * K, e.y * K, 0, e.x * K, e.y * K, 28 * (0.4 + p)); g.addColorStop(0, 'rgba(255,245,190,' + (0.9 * (1 - p)) + ')'); g.addColorStop(1, 'rgba(255,245,190,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x * K, e.y * K, 28, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,250,220,' + (1 - p) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.x * K, e.y * K - 90 * (1 - p)); ctx.lineTo(e.x * K, e.y * K); ctx.stroke(); }
  else if (e.t === 'bolt') {
    ctx.strokeStyle = 'rgba(255,255,255,' + (1 - p) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); let x = e.x * K, y = Math.max(0, e.y * K - 160); ctx.moveTo(x + 30, y);
    for (let i = 1; i <= 7; i++) { ctx.lineTo(e.x * K + (i % 2 ? -8 : 8) * (1 - i / 8) + (hash(i + e.x) - 0.5) * 8, y + (e.y * K - y) * i / 7); } ctx.stroke();
    ctx.beginPath(); ctx.arc(e.x * K, e.y * K, e.r * K * Math.min(1, p * 2.2), 0, 7); ctx.strokeStyle = 'rgba(255,240,200,' + (0.9 * (1 - p)) + ')'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,170,' + (0.18 * (1 - p)) + ')'; ctx.fill();
  }
}
const vx0c = () => -view.x / view.s / K, vy0c = () => -view.y / view.s / K, vx1c = () => (view.cw - view.x) / view.s / K, vy1c = () => (view.ch - view.y) / view.s / K;
function wallRuns(g, S, pred, q0, q1) {
  const out = []; let cur = null, prev = -1; const cs = g.cells; q0 = q0 || 0; q1 = q1 == null ? cs.length : q1;
  for (let q = q0; q < q1; q++) {
    const i = cs[q]; if (S.wallG[i] !== g.id || !pred(S.wallHp[i])) { cur = null; prev = -1; continue; }
    const pt = [(i % W + 0.5) * K, (((i / W) | 0) + 0.5) * K];
    if (cur && Math.abs(prev % W - i % W) <= 1 && Math.abs(((prev / W) | 0) - ((i / W) | 0)) <= 1) cur.push(pt); else { cur = [pt]; out.push(cur); }
    prev = i;
  }
  return out.map(r => {
    let p = r; if (p.length < 3) return p;
    for (let it = 0; it < 4; it++) { const q = [p[0]]; for (let k = 1; k < p.length - 1; k++) q.push([(p[k - 1][0] + 2 * p[k][0] + p[k + 1][0]) / 4, (p[k - 1][1] + 2 * p[k][1] + p[k + 1][1]) / 4]); q.push(p[p.length - 1]); p = q; }
    return p;
  });
}
function strokeRuns(rs, w, col, dash, dx, dy) {
  ctx.beginPath();
  for (const r of rs) { ctx.moveTo(r[0][0] + (dx || 0), r[0][1] + (dy || 0)); if (r.length === 1) ctx.lineTo(r[0][0] + 0.01 + (dx || 0), r[0][1] + (dy || 0)); for (let k = 1; k < r.length; k++) ctx.lineTo(r[k][0] + (dx || 0), r[k][1] + (dy || 0)); }
  ctx.setLineDash(dash || []); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]);
}
function drawWalls(S, vis) {
  const WH = Sim.WALL_HP; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const selG = st.sel && st.sel.type === 'wall' ? st.sel.gid : -1;
  for (const g of S.walls.values()) {
    if (!g.bb) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const i of g.cells) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } g.bb = [x0, y0, x1, y1]; }
    if (vis && (g.bb[2] < vx0c() - 4 || g.bb[0] > vx1c() + 4 || g.bb[3] < vy0c() - 4 || g.bb[1] > vy1c() + 4)) continue;
    const planned = wallRuns(g, S, h => h < 0), up = wallRuns(g, S, h => h > 0);
    if (g.id === selG) strokeRuns(wallRuns(g, S, h => h >= 0), 12, 'rgba(255,255,255,.75)', [5, 4]);
    if (planned.length) { strokeRuns(planned, 3.2, 'rgba(120,88,52,.55)'); strokeRuns(planned, 3.2, 'rgba(70,48,26,.9)', [0.9, 2.6]); }
    if (up.length) {
      strokeRuns(up, 7.5, 'rgba(0,0,0,.32)', null, 1.2, 1.8);
      strokeRuns(up, 6.6, '#3a3026');
      strokeRuns(up, 4.8, '#cfc3a4');
      strokeRuns(up, 4.8, '#8f8468', [1.3, 2.1]);
      strokeRuns(up, 1.4, '#efe6cb');
    }
    for (const i of g.cells) {
      if (S.wallG[i] !== g.id) continue; const hp = S.wallHp[i]; const X = (i % W + 0.5) * K, Y = (((i / W) | 0) + 0.5) * K;
      if (hp === 0) { ctx.fillStyle = '#7f7563'; ctx.fillRect(X - 3, Y - 1, 2.4, 2.2); ctx.fillStyle = '#9c917b'; ctx.fillRect(X + 0.5, Y - 2.6, 2.2, 2); ctx.fillStyle = '#6a604f'; ctx.fillRect(X - 0.6, Y + 1.1, 2.6, 1.8); }
      else if (hp > 0 && hp < WH * 0.55) { ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(X - 1.8, Y - 1.4); ctx.lineTo(X - 0.2, Y + 0.2); ctx.lineTo(X + 1.6, Y - 0.4); ctx.stroke(); }
    }
    let ci = -1, prevBuilt = false;
    for (let q = 0; q < g.cells.length; q++) { const i = g.cells[q]; if (S.wallG[i] !== g.id) continue; const built = S.wallHp[i] >= 0; if (!built && prevBuilt) ci = i; prevBuilt = built; }
    if (ci >= 0) { const X = (ci % W + 0.5) * K, Y = (((ci / W) | 0) + 0.5) * K; ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(X - 3, Y + 3); ctx.lineTo(X - 3, Y - 4); ctx.moveTo(X + 3, Y + 3); ctx.lineTo(X + 3, Y - 4); ctx.moveTo(X - 3.5, Y - 2); ctx.lineTo(X + 3.5, Y - 2); ctx.moveTo(X - 3, Y + 1); ctx.lineTo(X + 3, Y - 2); ctx.stroke(); ctx.fillStyle = '#1c1712'; ctx.fillRect(X - 5, Y + 2, 1.4, 1.4); ctx.fillRect(X + 4.5, Y + 1, 1.4, 1.4); }
    for (const sid of g.segs) {
      const sg = S.segs.get(sid); if (!sg) continue; const f = S.facs.get(sg.fid);
      const mi = g.cells[(sg.i0 + sg.i1) >> 1]; if (S.wallG[mi] !== g.id || S.wallHp[mi] <= 0) continue;
      const X = (mi % W + 0.5) * K, Y = (((mi / W) | 0) + 0.5) * K;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(X - 3.6, Y - 2.6, 8.4, 7.6);
      ctx.fillStyle = '#d9cfb3'; ctx.strokeStyle = '#3a3026'; ctx.lineWidth = 0.9; ctx.fillRect(X - 4, Y - 3.6, 8, 7.2); ctx.strokeRect(X - 4, Y - 3.6, 8, 7.2);
      ctx.fillStyle = '#8f8468'; for (let k = -4; k < 4; k += 2) ctx.fillRect(X + k, Y - 3.6, 1, 1);
      ctx.fillStyle = '#3b3f46'; ctx.beginPath(); ctx.moveTo(X - 5.2, Y - 3.4); ctx.lineTo(X - 2.8, Y - 6.6); ctx.lineTo(X + 2.8, Y - 6.6); ctx.lineTo(X + 5.2, Y - 3.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1e2126'; ctx.lineWidth = 0.6; ctx.stroke();
      ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(X + 3.2, Y - 6.4); ctx.lineTo(X + 3.2, Y - 12); ctx.stroke();
      ctx.fillStyle = f ? f.color : '#6d6a64'; ctx.beginPath(); ctx.moveTo(X + 3.2, Y - 12); ctx.lineTo(X + 8.4, Y - 10.6); ctx.lineTo(X + 3.2, Y - 9.2); ctx.closePath(); ctx.fill();
    }
    if (g.id === selG || (view.s > view.fit * 1.6 * ZS && g.cells.length >= 20)) {
      ctx.font = '700 ' + lz(10) + 'px "Gowun Batang",serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,14,.8)'; ctx.fillStyle = '#f6eed6';
      const lab = g.name + (g.done ? '' : ' (공사 중)'); tlabel(lab, g.cx * K, g.cy * K - 15);
    }
  }
  ctx.restore();
}
function drawBeast(b, t) {
  const X = b.x * K, Y = b.y * K, f = (b.hdx || 1) >= 0 ? 1 : -1, bob = Math.sin(t * 6 + b.id) * 0.5;
  const sel = st.sel && st.sel.type === 'beast' && st.sel.id === b.id;
  ctx.save(); ctx.translate(X, Y);
  if (b.type === 'bulgasari') ctx.scale(b.size, b.size);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 3.2, 5, 1.4, 0, 0, 7); ctx.fill();
  if (b.type === 'tiger') {
    ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 1; ctx.beginPath(); for (const lx of [-3, -1.5, 1.5, 3]) { ctx.moveTo(lx, 0.5); ctx.lineTo(lx + bob * 0.6, 3); } ctx.stroke();
    ctx.fillStyle = '#e28a24'; ctx.beginPath(); ctx.ellipse(0, bob * 0.3, 4.6, 2.2, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.strokeStyle = '#1b1008'; ctx.lineWidth = 0.8; ctx.beginPath(); for (const sx of [-2.6, -1.2, 0.2, 1.6]) { ctx.moveTo(sx, -1.9); ctx.lineTo(sx + 0.6, 0.4); } ctx.stroke();
    ctx.fillStyle = '#f4ead8'; ctx.beginPath(); ctx.ellipse(0.2, 1.3, 2.8, 0.7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8922c'; ctx.beginPath(); ctx.arc(f * 4.6, -1.2, 1.9, 0, 7); ctx.fill(); ctx.strokeStyle = '#2a1a0c'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.fillStyle = '#2a1a0c'; ctx.beginPath(); ctx.arc(f * 4, -3, 0.6, 0, 7); ctx.arc(f * 5.4, -3, 0.6, 0, 7); ctx.fill(); ctx.fillRect(f * 5.2 - 0.3, -1.6, 0.6, 0.6);
    ctx.strokeStyle = '#e28a24'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-f * 4.4, -0.3); ctx.quadraticCurveTo(-f * 7, -1 + bob, -f * 6.4, -4); ctx.stroke();
  } else if (b.type === 'jsb') {
    ctx.strokeStyle = 'rgba(244,242,234,.95)'; ctx.lineWidth = 0.9; ctx.beginPath();
    for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283; const r1 = 2.4, r2 = 4.6 + ((k * 37) % 5) * 0.4; ctx.moveTo(Math.cos(a) * r1, -1 + Math.sin(a) * r1 * 0.9); ctx.lineTo(Math.cos(a) * r2 + bob * 0.4, -1 + Math.sin(a) * r2 * 0.9 + (Math.sin(a) > 0 ? 1.4 : 0)); }
    ctx.stroke(); ctx.fillStyle = '#f6f4ee'; ctx.beginPath(); ctx.ellipse(0, -1, 3.2, 3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#26221e'; ctx.beginPath(); ctx.ellipse(f * 1.2, -1.6, 1.2, 1.4, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffd34a'; ctx.fillRect(f * 1.2 - 0.6, -2, 0.5, 0.5); ctx.fillRect(f * 1.2 + 0.2, -2, 0.5, 0.5);
  } else if (b.type === 'dokkaebi') {
    const fire = 0.5 + 0.5 * Math.sin(t * 4 + b.id); ctx.fillStyle = 'rgba(110,180,255,' + (0.25 + 0.25 * fire) + ')'; ctx.beginPath(); ctx.arc(-f * 5, -5 - fire, 1.6, 0, 7); ctx.arc(f * 4, -7 + fire, 1.2, 0, 7); ctx.fill();
    const body = b.id % 2 ? '#c8463a' : '#3d6fb6';
    ctx.strokeStyle = '#1e1410'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-1.2, 1.5); ctx.lineTo(-1.6 + bob, 3.2); ctx.moveTo(1.2, 1.5); ctx.lineTo(1.6 - bob, 3.2); ctx.stroke();
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -0.2, 2.6, 2.4, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#1e1410'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.fillStyle = '#c9a15a'; ctx.fillRect(-2.3, 0.6, 4.6, 1.2);
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, -3.4, 1.8, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3d36b'; ctx.beginPath(); ctx.moveTo(-0.5, -4.9); ctx.lineTo(0, -6.8); ctx.lineTo(0.5, -4.9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(f * 0.5 - 0.4, -3.8, 0.8, 0.8);
    ctx.strokeStyle = '#6b4523'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(f * 2, -0.5); ctx.lineTo(f * 4.6, -3.6 + bob); ctx.stroke(); ctx.fillStyle = '#6b4523'; ctx.beginPath(); ctx.arc(f * 4.8, -3.9 + bob, 1.1, 0, 7); ctx.fill();
  } else if (b.type === 'gumiho') {
    const hid = b.state === 'court' && !b.exposed; ctx.globalAlpha = hid ? 0.55 : 1;
    for (let k = 0; k < 9; k++) { const a = -f * (0.6 + (k - 4) * 0.18) + (f > 0 ? Math.PI : 0) + Math.sin(t * 2 + k) * 0.05; ctx.save(); ctx.rotate(a); ctx.fillStyle = k % 2 ? '#f6e3bf' : '#fbf3e2'; ctx.beginPath(); ctx.ellipse(-4.6, 0, 3.6, 0.9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fffdf8'; ctx.beginPath(); ctx.ellipse(-7.6, 0, 0.9, 0.6, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#fbf6ea'; ctx.beginPath(); ctx.ellipse(0, 0, 3.2, 1.7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f * 2.4, -0.8); ctx.lineTo(f * 5.6, -1.4); ctx.lineTo(f * 3.2, -2.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f * 2.8, -2.4); ctx.lineTo(f * 3.2, -4.4); ctx.lineTo(f * 3.8, -2.6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c8325a'; ctx.fillRect(f * 3.9 - 0.3, -2, 0.7, 0.5);
    ctx.globalAlpha = 1;
  } else if (b.type === 'bulgasari') {
    const glow = 0.5 + 0.5 * Math.sin(t * 3 + b.id);
    ctx.strokeStyle = '#25282c'; ctx.lineWidth = 1.2; ctx.beginPath(); for (const lx of [-2.6, -0.9, 0.9, 2.6]) { ctx.moveTo(lx, 1); ctx.lineTo(lx + bob * 0.4, 3.1); } ctx.stroke();
    ctx.fillStyle = '#4a4f55'; ctx.beginPath(); ctx.ellipse(0, -0.4, 4, 2.7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#1c1e21'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = '#7d848c'; ctx.beginPath(); for (let k = -3; k <= 3; k++) { ctx.moveTo(k * 1.1 - 0.5, -2.6 + Math.abs(k) * 0.25); ctx.lineTo(k * 1.1, -4.6 + Math.abs(k) * 0.4); ctx.lineTo(k * 1.1 + 0.5, -2.6 + Math.abs(k) * 0.25); } ctx.fill();
    ctx.strokeStyle = '#30343a'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let k = -2; k <= 2; k++) { ctx.moveTo(k * 1.3 - 0.6, -0.8); ctx.lineTo(k * 1.3 + 0.6, 0.6); } ctx.stroke();
    ctx.fillStyle = '#555b62'; ctx.beginPath(); ctx.arc(f * 4, -1, 1.8, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,' + Math.round(90 + 60 * glow) + ',40,1)'; ctx.fillRect(f * 4.4 - 0.4, -1.7, 0.9, 0.8);
    ctx.strokeStyle = '#9aa1a8'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(f * 5.4, -0.6); ctx.lineTo(f * 6.4, 0.2); ctx.stroke();
  }
  ctx.restore();
  if (sel) { ctx.beginPath(); ctx.arc(X, Y, 10 * (b.type === 'bulgasari' ? b.size : 1), 0, 7); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }
  if (sel || view.s > view.fit * 1.3 * ZS) {
    const B = Sim.BEASTS[b.type]; const lab = (b.type === 'gumiho' && b.state === 'court' && !b.exposed) ? '수상한 여인' : B.name; const sz = b.type === 'bulgasari' ? b.size : 1;
    ctx.font = '700 ' + lz(9) + 'px "Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,14,.85)'; ctx.fillStyle = '#ffd9f0'; tlabel(lab, X, Y + 9 * sz + 6);
    const mw = 16; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(X - mw / 2, Y + 5 * sz + 4, mw, 2.2); ctx.fillStyle = '#e0553a'; ctx.fillRect(X - mw / 2, Y + 5 * sz + 4, mw * clamp(b.hp / b.maxhp, 0, 1), 2.2);
  }
}
function drawStar(x, y, r, fill, stroke) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const an = -1.5708 + k * 0.6283, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 0.6; ctx.stroke(); }
function drawSoldier(x, y, kind, col, face, detail, bob) {
  const yb = y + bob * 0.35;
  if (kind === 3) {
    if (!detail) { ctx.fillStyle = '#7a5434'; ctx.fillRect(x - 2.3, yb - 1, 4.6, 2.2); ctx.fillStyle = '#8a6a44'; ctx.fillRect(x - 0.8, yb - 2.7, 1.6, 1.8); ctx.fillStyle = col; ctx.fillRect(x - 0.4, yb - 2.5, 0.8, 1.4); return; }
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y + 2.3, 3.2, 0.7, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3b2616'; ctx.lineWidth = 0.6; ctx.beginPath(); for (const lx of [-2, -0.9, 0.9, 2]) { ctx.moveTo(x + lx, yb + 0.5); ctx.lineTo(x + lx + bob * 0.9 * (lx > 0 ? 1 : -1), y + 2.3); } ctx.stroke();
    ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.ellipse(x, yb, 2.9, 1.25, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + face * 2.3, yb - 0.6); ctx.lineTo(x + face * 4, yb - 2.2); ctx.lineTo(x + face * 4.3, yb - 1.2); ctx.lineTo(x + face * 2.7, yb + 0.4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x - face * 2.8, yb - 0.4); ctx.lineTo(x - face * 3.8, yb + 1); ctx.stroke();
    ctx.fillStyle = '#8b6b45'; ctx.fillRect(x - 0.8, yb - 3.2, 1.6, 2.2); ctx.fillStyle = col; ctx.fillRect(x - 0.3, yb - 3.1, 0.6, 2);
    ctx.fillStyle = '#d8b48c'; ctx.beginPath(); ctx.arc(x, yb - 3.8, 0.8, 0, 7); ctx.fill(); ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.arc(x, yb - 4, 0.85, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#4a2f19'; ctx.lineWidth = 0.55; ctx.beginPath(); if (face > 0) ctx.arc(x + 0.8, yb - 2.4, 1.7, -1.2, 1.2); else ctx.arc(x - 0.8, yb - 2.4, 1.7, Math.PI - 1.2, Math.PI + 1.2); ctx.stroke();
    return;
  }
  if (!detail) {
    if (kind === 2) { ctx.fillStyle = '#3d4248'; ctx.fillRect(x - 2.4, yb - 1.2, 4.8, 2.6); ctx.fillStyle = col; ctx.fillRect(x - 2.4, yb - 0.1, 4.8, 0.9); ctx.fillStyle = '#aeb6bf'; ctx.fillRect(x - 0.9, yb - 2.9, 1.8, 1.8); }
    else { ctx.fillStyle = kind === 1 ? '#6b5236' : '#4e555c'; ctx.fillRect(x - 1.3, yb - 1.4, 2.6, 2.9); ctx.fillStyle = col; ctx.fillRect(x - 0.5, yb - 1, 1, 2); ctx.fillStyle = '#b4bcc5'; ctx.fillRect(x - 1, yb - 2.9, 2, 1.6); }
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, y + 2.3, kind === 2 ? 3.6 : 1.9, 0.75, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#24272b'; ctx.lineWidth = 0.7;
  if (kind === 2) {
    ctx.beginPath(); for (const lx of [-2.2, -1, 1, 2.2]) { ctx.moveTo(x + lx, yb + 0.6); ctx.lineTo(x + lx + bob * 0.5 * (lx > 0 ? 1 : -1), y + 2.3); } ctx.stroke();
    ctx.fillStyle = '#4a5057'; ctx.beginPath(); ctx.ellipse(x, yb, 3.2, 1.5, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#1d2024'; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.strokeStyle = '#6f777f'; ctx.lineWidth = 0.4; ctx.beginPath(); for (const lx of [-1.8, -0.6, 0.6, 1.8]) { ctx.moveTo(x + lx, yb - 1.2); ctx.lineTo(x + lx, yb + 1.2); } ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(x - 2.7, yb + 0.1, 5.4, 0.8);
    ctx.fillStyle = '#5b636b'; ctx.beginPath(); ctx.moveTo(x + face * 2.5, yb - 0.9); ctx.lineTo(x + face * 4.4, yb - 2.6); ctx.lineTo(x + face * 4.8, yb - 1.3); ctx.lineTo(x + face * 3.0, yb + 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6c747d'; ctx.fillRect(x - 0.95, yb - 3.7, 1.9, 2.6); ctx.fillStyle = col; ctx.fillRect(x - 0.35, yb - 3.6, 0.7, 2.4);
    ctx.fillStyle = '#b3bcc5'; ctx.beginPath(); ctx.arc(x, yb - 4.4, 1, 0, 7); ctx.fill(); ctx.fillStyle = '#b8322a'; ctx.fillRect(x - 0.3, yb - 5.9, 0.6, 1.1);
    ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(x - face * 0.8, yb - 1.6); ctx.lineTo(x + face * 6, yb - 5.6); ctx.stroke();
    ctx.fillStyle = '#e8ecef'; ctx.beginPath(); ctx.moveTo(x + face * 6, yb - 5.6); ctx.lineTo(x + face * 7.2, yb - 6.5); ctx.lineTo(x + face * 6.3, yb - 5.1); ctx.fill();
  } else if (kind === 1) {
    ctx.beginPath(); ctx.moveTo(x - 0.6, yb + 1); ctx.lineTo(x - 0.8 - bob * 0.4, y + 2.3); ctx.moveTo(x + 0.6, yb + 1); ctx.lineTo(x + 0.8 + bob * 0.4, y + 2.3); ctx.stroke();
    ctx.fillStyle = '#6e5a3e'; ctx.fillRect(x - 1.05, yb - 1.7, 2.1, 2.8); ctx.fillStyle = col; ctx.fillRect(x - 0.35, yb - 1.6, 0.7, 2.6);
    ctx.fillStyle = '#939ba3'; ctx.beginPath(); ctx.arc(x, yb - 2.6, 0.95, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#d8b48c'; ctx.fillRect(x - 0.6, yb - 2.6, 1.2, 0.8);
    ctx.strokeStyle = '#4a2f19'; ctx.lineWidth = 0.6; ctx.beginPath(); if (face > 0) ctx.arc(x + 0.9, yb - 0.8, 2, -1.25, 1.25); else ctx.arc(x - 0.9, yb - 0.8, 2, Math.PI - 1.25, Math.PI + 1.25); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(x - 0.7, yb + 1.2); ctx.lineTo(x - 0.9 - bob * 0.4, y + 2.3); ctx.moveTo(x + 0.7, yb + 1.2); ctx.lineTo(x + 0.9 + bob * 0.4, y + 2.3); ctx.stroke();
    ctx.fillStyle = '#596067'; ctx.fillRect(x - 1.3, yb - 1.9, 2.6, 3.2); ctx.strokeStyle = '#363b40'; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(x - 1.3, yb - 0.9); ctx.lineTo(x + 1.3, yb - 0.9); ctx.moveTo(x - 1.3, yb + 0.1); ctx.lineTo(x + 1.3, yb + 0.1); ctx.stroke();
    ctx.fillStyle = col; ctx.fillRect(x - 0.4, yb - 1.8, 0.8, 3);
    ctx.fillStyle = '#b5bec7'; ctx.beginPath(); ctx.arc(x, yb - 2.8, 1.1, 0, 7); ctx.fill(); ctx.fillStyle = '#8d959e'; ctx.fillRect(x - 1.5, yb - 2.5, 3, 0.45); ctx.fillStyle = '#b8322a'; ctx.fillRect(x - 0.25, yb - 4.4, 0.5, 0.9);
    ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(x + face * 1.7, yb + 1.6); ctx.lineTo(x + face * 1.7, yb - 6.4); ctx.stroke();
    ctx.fillStyle = '#e8ecef'; ctx.beginPath(); ctx.moveTo(x + face * 1.7 - 0.5, yb - 6.2); ctx.lineTo(x + face * 1.7, yb - 7.6); ctx.lineTo(x + face * 1.7 + 0.5, yb - 6.2); ctx.fill();
    ctx.fillStyle = col; ctx.strokeStyle = '#1d2024'; ctx.lineWidth = 0.4; ctx.fillRect(x - face * 1.6 - 0.8, yb - 1.6, 1.6, 2.7); ctx.strokeRect(x - face * 1.6 - 0.8, yb - 1.6, 1.6, 2.7);
  }
}
function drawWreck(w, t) {
  const S = Sim.S, p = clamp((S.clock - w.t) / 5, 0, 1); if (p >= 1) return; const X = w.x * K, Y = w.y * K;
  ctx.save(); ctx.translate(X, Y + p * 3); ctx.rotate(w.ang + p * 0.9); ctx.globalAlpha = 1 - p;
  ctx.fillStyle = '#3e2a18'; ctx.beginPath(); ctx.moveTo(-8 * (1 - p * 0.5), -2.6); ctx.lineTo(7, -2.6 + p * 2); ctx.lineTo(7, 2.6); ctx.lineTo(-8 * (1 - p * 0.5), 2.6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(3, -9 + p * 6); ctx.stroke();
  ctx.restore(); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(60,40,25,' + (1 - p) + ')'; for (let k = 0; k < 6; k++) ctx.fillRect(X + Math.sin(k * 2.1 + w.x) * (6 + p * 10), Y + Math.cos(k * 1.7 + w.y) * (4 + p * 7), 2.4, 1.2);
  ctx.strokeStyle = 'rgba(230,240,250,' + 0.6 * (1 - p) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(X, Y, 6 + p * 16, (6 + p * 16) * 0.5, 0, 0, 7); ctx.stroke();
}
function drawShip(sh, t) {
  const S = Sim.S, f = S.facs.get(sh.fid), col = f ? f.color : '#888'; const X = sh.x * K, Y = sh.y * K, ang = Math.atan2(sh.hdy || 0, sh.hdx || 1);
  const moving = sh.state !== 'dock';
  if (moving) { ctx.strokeStyle = 'rgba(235,245,250,.35)'; ctx.lineWidth = 1; ctx.beginPath(); const bx = X - Math.cos(ang) * 8, by = Y - Math.sin(ang) * 8; ctx.moveTo(bx + Math.cos(ang + 2.6) * 1, by + Math.sin(ang + 2.6) * 1); ctx.lineTo(bx + Math.cos(ang + 2.75) * 9, by + Math.sin(ang + 2.75) * 9); ctx.moveTo(bx + Math.cos(ang - 2.6) * 1, by + Math.sin(ang - 2.6) * 1); ctx.lineTo(bx + Math.cos(ang - 2.75) * 9, by + Math.sin(ang - 2.75) * 9); ctx.stroke(); }
  ctx.save(); ctx.translate(X, Y); ctx.rotate(ang);
  // 함대: 기함 뒤로 따르는 배들을 작게 그린다 (최대 5척까지 보이고, 나머지는 이름표의 숫자로)
  if (sh.hulls > 1) { const n = Math.min(5, sh.hulls - 1); for (let k = 0; k < n; k++) { const row = Math.floor(k / 2) + 1, side = k % 2 ? 1 : -1; const ox = -row * 9, oy = side * (5 + row * 2) * (k === 4 ? 0 : 1); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(ox + 1, oy + 1.2, 7, 2.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#5b3a22'; ctx.beginPath(); ctx.moveTo(ox - 6, oy - 2.4); ctx.lineTo(ox + 4.5, oy - 2.4); ctx.quadraticCurveTo(ox + 7.5, oy, ox + 4.5, oy + 2.4); ctx.lineTo(ox - 6, oy + 2.4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#9c3b2e'; ctx.fillRect(ox - 4, oy - 1.7, 7, 3.4); ctx.fillStyle = col; ctx.fillRect(ox - 0.6, oy - 0.7, 1.2, 1.4); } }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(1, 1.5, sh.type === 'war' ? 10 : 7.5, 3.4, 0, 0, 7); ctx.fill();
  if (sh.type === 'war') {
    ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let k = -6; k <= 6; k += 2.4) { const o = Math.sin(t * 5 + k) * 1.2; ctx.moveTo(k, -3.4); ctx.lineTo(k + o, -6); ctx.moveTo(k, 3.4); ctx.lineTo(k + o, 6); } ctx.stroke();
    ctx.fillStyle = '#5b3a22'; ctx.beginPath(); ctx.moveTo(-9, -3.6); ctx.lineTo(7, -3.6); ctx.quadraticCurveTo(11, 0, 7, 3.6); ctx.lineTo(-9, 3.6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#24150a'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#9c3b2e'; ctx.fillRect(-6, -2.6, 11, 5.2); ctx.strokeStyle = '#4a1c14'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let k = -5; k < 5; k += 1.6) { ctx.moveTo(k, -2.6); ctx.lineTo(k, 2.6); } ctx.stroke();
    ctx.fillStyle = '#1a1a1a'; for (let k = -4; k <= 3; k += 2.3) { ctx.fillRect(k, -3.9, 0.9, 0.7); ctx.fillRect(k, 3.2, 0.9, 0.7); }
    for (const mx of [-2.5, 2.5]) { ctx.fillStyle = '#ece1c6'; ctx.fillRect(mx - 0.9, -5.2, 1.8, 10.4); ctx.fillStyle = col; ctx.fillRect(mx - 0.9, -1, 1.8, 2); }
  } else if (sh.type === 'land') {
    ctx.fillStyle = '#7a5a3c'; ctx.beginPath(); ctx.moveTo(-7, -3.2); ctx.lineTo(6, -3.2); ctx.lineTo(8, -1.5); ctx.lineTo(8, 1.5); ctx.lineTo(6, 3.2); ctx.lineTo(-7, 3.2); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#2e1d0f'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#5a3f27'; ctx.fillRect(-6, -2.3, 12, 4.6);
    if (sh.army || sh.reinf) { ctx.fillStyle = col; for (let k = 0; k < 10; k++) ctx.fillRect(-5 + (k % 5) * 2.3, -1.6 + Math.floor(k / 5) * 2.2, 1.3, 1.3); ctx.fillStyle = '#b5bec7'; for (let k = 0; k < 10; k++) ctx.fillRect(-4.8 + (k % 5) * 2.3, -1.9 + Math.floor(k / 5) * 2.2, 0.9, 0.6); }
    ctx.fillStyle = '#ece1c6'; ctx.fillRect(-1, -4.6, 2, 9.2); ctx.fillStyle = col; ctx.fillRect(-1, -0.8, 2, 1.6);
  } else {
    ctx.fillStyle = '#8a5a32'; ctx.beginPath(); ctx.moveTo(-6, -2.2); ctx.lineTo(4.5, -2.2); ctx.quadraticCurveTo(8, 0, 4.5, 2.2); ctx.lineTo(-6, 2.2); ctx.quadraticCurveTo(-7, 0, -6, -2.2); ctx.fill(); ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 0.7; ctx.stroke();
    if (sh.cargo) { const g = Sim.GOODS[sh.cargo.good]; ctx.fillStyle = g ? g.col : '#ddd'; ctx.fillRect(-4.5, -1.3, 2.6, 2.6); ctx.fillRect(2, -1.3, 2, 2.6); }
    ctx.fillStyle = '#efe3c4'; ctx.fillRect(-0.9, -4.4, 1.8, 8.8); ctx.fillStyle = col; ctx.fillRect(-6.4, -0.7, 1.4, 1.4);
  }
  if (sh.hp < sh.maxhp * 0.5 && cfg.fire) { const fl = 0.5 + 0.5 * Math.sin(t * 10 + sh.id); for (let k = 0; k < (sh.hp < sh.maxhp * 0.25 ? 3 : 1); k++) { const fx2 = -3 + k * 3; ctx.fillStyle = 'rgba(255,' + Math.round(120 + 80 * fl) + ',40,.9)'; ctx.beginPath(); ctx.moveTo(fx2 - 1.5, 0); ctx.quadraticCurveTo(fx2, -4 - fl * 2.5, fx2 + 1.5, 0); ctx.fill(); } }
  ctx.restore();
  if (sh.hp < sh.maxhp * 0.5 && cfg.fire) { ctx.fillStyle = 'rgba(55,50,48,.35)'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(X + Math.sin(t + k) * 2, Y - 6 - ((t * 7 + k * 5) % 12), 2.2 + ((t * 2 + k) % 2.5), 0, 7); ctx.fill(); } }
  const sel = st.sel && st.sel.type === 'ship' && st.sel.id === sh.id;
  if (sel) { ctx.beginPath(); ctx.arc(X, Y, 12, 0, 7); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }
  if (sel || sh.hp < sh.maxhp || view.s > view.fit * 1.6 * ZS) { const mw = 16; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(X - mw / 2, Y + 7, mw, 2.2); ctx.fillStyle = sh.hp < sh.maxhp * 0.35 ? '#e0553a' : '#6fcf6a'; ctx.fillRect(X - mw / 2, Y + 7, mw * clamp(sh.hp / sh.maxhp, 0, 1), 2.2); }
  if (sel || view.s > view.fit * 1.6 * ZS) { ctx.font = '700 ' + lz(8.5) + 'px "Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(8,20,30,.85)'; ctx.fillStyle = '#dcefff'; const lab = (sh.hulls > 1 ? '함대 ' + sh.hulls + '척' : Sim.SHIPS[sh.type].name) + (sh.cmd ? ' · ' + sh.cmd.name : ''); tlabel(lab, X, Y + 16); }
  else if (sh.hulls > 1) { ctx.font = '700 ' + lz(9) + 'px "Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(8,20,30,.85)'; ctx.fillStyle = '#ffe59a'; const lab = sh.hulls + '척'; tlabel(lab, X, Y - 9); }
}
function drawCaravan(c) {
  const X = c.x * K, Y = c.y * K, g = Sim.GOODS[c.good];
  ctx.fillStyle = '#3b2a1a'; ctx.fillRect(X - 3.5, Y - 1.5, 7, 3.5);
  ctx.fillStyle = g ? g.col : '#ddd'; ctx.strokeStyle = '#1a120b'; ctx.lineWidth = 0.7; ctx.fillRect(X - 2.8, Y - 4.4, 5.6, 3.2); ctx.strokeRect(X - 2.8, Y - 4.4, 5.6, 3.2);
  ctx.fillStyle = '#1a120b'; ctx.beginPath(); ctx.arc(X - 2.1, Y + 2.3, 1.1, 0, 7); ctx.arc(X + 2.1, Y + 2.3, 1.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(X + (c.hdx >= 0 ? 4 : -7), Y - 1, 3, 2.4);
}
const TOOLCOL = { beast: '230,120,200', summon: '255,238,170', smite: '255,120,100', bless: '120,210,110', curse: '220,160,70', plague: '160,100,200' };
function opArrow(x0, y0, x1, y1, col, w, dash) {
  const d = Math.hypot(x1 - x0, y1 - y0); if (d < 6) return; const ux = (x1 - x0) / d, uy = (y1 - y0) / d; const ex = x1 - ux * 4, ey = y1 - uy * 4;
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex - uy * 3.4 - ux * 3, ey + ux * 3.4 - uy * 3); ctx.lineTo(ex + uy * 3.4 - ux * 3, ey - ux * 3.4 - uy * 3); ctx.closePath(); ctx.fill();
}
// 작전계획: 목표 표지, 부대마다 집결지·목표로 가는 화살표, 상륙 지점
function drawOps(S, vis, t) {
  if (!S.ops || !S.ops.length) return;
  const sc = 1 / view.s, lw = Math.max(1.2, 1.6 * sc);
  ctx.save();
  for (const op of S.ops) {
    const f = S.facs.get(op.fid); if (!f) continue;
    const tg = S.sets.get(op.tid); const TX = (tg ? tg.x : op.tx) * K, TY = (tg ? tg.y : op.ty) * K;
    const near = vis(op.tx, op.ty, 40); const sel = st.sel && ((st.sel.type === 'fac' && st.sel.id === op.fid) || (st.sel.type === 'army' && S.armies.some(a => a.id === st.sel.id && a.op === op.id)));
    ctx.globalAlpha = sel ? 0.95 : 0.7;
    for (const a of S.armies) { if (a.op !== op.id || a.state === 'dead') continue; const gx = (a.rx != null && op.stage === 'muster') ? a.rx : (a.opRole === 'main' ? op.tx : a.tx), gy = (a.rx != null && op.stage === 'muster') ? a.ry : (a.opRole === 'main' ? op.ty : a.ty); if (gx == null || a.state === 'siege') continue; if (!vis(a.x, a.y, 30) && !near) continue; opArrow(a.x * K, a.y * K, gx * K, gy * K, f.color, lw * (a.opRole === 'main' ? 1.3 : 0.9), a.opRole === 'main' ? [] : [4, 3]);
      if (a.rx != null && op.stage === 'muster') { ctx.strokeStyle = f.color; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(a.rx * K, a.ry * K, 5, 0, 7); ctx.stroke(); } }
    for (const sh of S.ships) { if (sh.op !== op.id || !(sh.army || sh.colony)) continue; const tgt = sh.wp != null && sh.wp >= 0 ? sh.wp : sh.beach; if (tgt == null || tgt < 0) continue; const bx = (tgt % Sim.W + 0.5) * K, by = (((tgt / Sim.W) | 0) + 0.5) * K; opArrow(sh.x * K, sh.y * K, bx, by, f.color, lw, [6, 4]); }
    if (op.beaches && op.stage !== 'assault') for (const b of op.beaches) { const bx = (b % Sim.W + 0.5) * K, by = (((b / Sim.W) | 0) + 0.5) * K; ctx.strokeStyle = '#fff'; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(bx, by - 4); ctx.lineTo(bx, by + 4); ctx.moveTo(bx - 3.5, by + 1); ctx.quadraticCurveTo(bx, by + 6, bx + 3.5, by + 1); ctx.moveTo(bx - 2.5, by - 2.5); ctx.lineTo(bx + 2.5, by - 2.5); ctx.stroke(); }
    if (!near) continue;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + op.id); ctx.globalAlpha = 0.95;
    if (op.kind === 'colony') { ctx.strokeStyle = f.color; ctx.lineWidth = lw * 1.3; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(TX, TY, 12 + pulse * 3, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = '#2a1f14'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(TX, TY + 5); ctx.lineTo(TX, TY - 9); ctx.stroke(); ctx.fillStyle = f.color; ctx.fillRect(TX, TY - 9, 7, 4.5); }
    else { ctx.strokeStyle = f.color; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.arc(TX, TY, 17 + pulse * 3, 0, 7); ctx.stroke(); ctx.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(TX + dx * 13, TY + dy * 13); ctx.lineTo(TX + dx * 24, TY + dy * 24); } ctx.stroke(); }
    if (view.s > view.fit * 1.0 * ZS || sel) { const lab = op.name + (op.kind === 'colony' ? '' : ' · ' + Math.round(op.pNow * 100) + '%'); ctx.font = '700 ' + Math.round(Math.max(9.5, 10 * sc)) + 'px "Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,14,.85)'; ctx.fillStyle = '#ffe9b0'; dlabel(lab, TX, TY - 26); }
  }
  ctx.restore();
}
// --- 정적 층 ---
let stCv = null, stKeyV = '', stKeyC = '', stT = 0, staticRoads = [];
// v3.6.0 나라 이름: 멀리서 볼 때 나라마다 이름을 땅 위에 크게 쓴다.
// 고을들의 가운데에 놓고, 고을이 퍼진 너비에 맞춰 글자 크기를 정한다 (화면에서 휴대폰 12~34px, 컴퓨터 12~48px).
// 내 나라를 먼저, 그다음 인구 많은 순으로 놓고, 이미 놓은 이름과 겹치면 건너뛴다. 가까이 갈수록 흐려져 고을 이름에 자리를 내준다.
const nameMeasure = document.createElement('canvas').getContext('2d'); let lastNames = [];
function nationNameAlpha() { const a = view.fit * 1.35 * ZS, b = view.fit * 2.0 * ZS; return view.s <= a ? 1 : view.s >= b ? 0 : (b - view.s) / (b - a); }
function placeNationNames(S, vis) {
  const out = new Map(), al = nationNameAlpha(); if (al <= 0) { lastNames = []; return out; }
  const acc = new Map();
  for (const s of S.sets.values()) { if (s.outpost) continue; let e = acc.get(s.fid); if (!e) acc.set(s.fid, e = { n: 0, x: 0, y: 0, xx: 0, yy: 0, list: [] }); e.n++; e.x += s.x; e.y += s.y; e.xx += s.x * s.x; e.yy += s.y * s.y; e.list.push(s); }
  const cand = [];
  for (const f of S.facs.values()) { if (f.bandit) continue; const e = acc.get(f.id); if (!e || e.n < 2 || (f.rank < 1 && e.n < 3)) continue;
    let mx = e.x / e.n, my = e.y / e.n; const spread = Math.sqrt(Math.max(1, e.xx / e.n - mx * mx + e.yy / e.n - my * my));
    // 가운데가 남의 땅(만·이웃 나라)이면 가운데에서 가장 가까운 제 고을로 옮긴다
    const ci = Math.round(my) * W + Math.round(mx);
    if (S.owner[ci] !== f.id) { let best = null, bd = 1e18; for (const s of e.list) { const d = (s.x - mx) ** 2 + (s.y - my) ** 2; if (d < bd) { bd = d; best = s; } } mx = best.x; my = best.y; }
    if (!vis(mx, my, 4)) continue;
    cand.push({ f, x: mx, y: my, spread, pri: (f.id === S.myFid ? 1e12 : 0) + (f.pop || 0) + e.n * 100 });
  }
  cand.sort((a, b) => b.pri - a.pri);
  const mob = document.documentElement.classList.contains('mobile'), maxPx = mob ? 20 : 28, minPx = 11, boxes = [];
  for (const c of cand) {
    const txt = c.f.base, len = Math.max(2, [...txt].length);
    const px = Math.round(Math.max(minPx, Math.min(maxPx, c.spread * K * view.s * 1.25 / len)));
    nameMeasure.font = '700 ' + px + 'px "Gowun Batang",serif';
    const w = nameMeasure.measureText(txt).width + px * 0.14 * (len - 1), sx = c.x * K * view.s + view.x, sy = c.y * K * view.s + view.y;
    const bx = [sx - w / 2 - 4, sy - px * 0.62, sx + w / 2 + 4, sy + px * 0.62];
    if (boxes.some(b => bx[0] < b[2] && bx[2] > b[0] && bx[1] < b[3] && bx[3] > b[1])) continue;
    boxes.push(bx); out.set(c.f.id, { txt, x: c.x * K, y: c.y * K, px, mine: c.f.id === S.myFid, hue: c.f.hue, al, box: bx });
  }
  lastNames = [...out.values()].map(L => ({ txt: L.txt, px: L.px, mine: L.mine, al: L.al, box: L.box.map(Math.round) }));
  return out;
}
function drawNationNames(list) {
  if (!list.size) return; const sc = 1 / view.s;
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (const L of list.values()) {
    const fpx = L.px * sc; ctx.font = '700 ' + fpx.toFixed(2) + 'px "Gowun Batang",serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = (fpx * 0.14).toFixed(2) + 'px';
    ctx.globalAlpha = L.al; ctx.lineWidth = Math.max(2.5, L.px * 0.2) * sc; ctx.strokeStyle = 'rgba(12,14,16,.78)'; ctx.strokeText(L.txt, L.x, L.y);
    ctx.fillStyle = L.mine ? '#ffd34d' : 'hsl(' + Math.round(L.hue) + ' 75% 86%)'; ctx.fillText(L.txt, L.x, L.y);
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
}
function drawStaticLayer(S, vis, sea, sel, now) {
  if (!stCv) { stCv = document.createElement('canvas'); stCv.className = 'mapbg'; stCv.setAttribute('aria-hidden', 'true'); vp.insertBefore(stCv, cv); }
  if (stCv.width !== cv.width || stCv.height !== cv.height) { stCv.width = cv.width; stCv.height = cv.height; stKeyV = ''; }
  // 고을의 주인·성벽·공사 같은 바뀜은 철(S.ver) 사이에도 일어나므로 고을 목록을 짧게 훑어 서명을 만든다
  let sig = S.sets.size; for (const s of S.sets.values()) sig = (sig * 31 + s.id * 7 + s.fid * 13 + s.wall * 3 + (s.build ? 1 : 0) + (s.castle ? 5 : 0)) | 0;
  const kv = view.s + '|' + view.x + '|' + view.y + '|' + view.dpr + '|' + cfg.labels + '|' + cfg.detail + '|' + sprScale();
  const kc = S.ver + '|' + (S.wallVer || 0) + '|' + sig + '|' + (sel ? sel.type + sel.id : '') + '|' + S.hanLord + '|' + (S.steles || []).length + '|' + S.weather.drought + '|' + S.facs.size + '|' + S.myFid;
  // 지도를 움직였으면 바로, 내용만 바뀌었으면 0.15초에 한 번까지만, 아무 일 없어도 1.5초마다 (성벽 수리·천천히 바뀌는 것들)
  const running = st.speed > 0;
  const gap = st.speed >= 8 ? 400 : 150; // 빠른 배속에서는 철이 1초에 수십 번 바뀌므로 덜 자주 다시 그린다
  if (kv === stKeyV && (kc === stKeyC || now - stT < gap) && !(running && now - stT > 1500)) return;
  stKeyV = kv; stKeyC = kc; stT = now;
  const g = stCv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, stCv.width, stCv.height);
  g.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.x, view.dpr * view.y);
  g.imageSmoothingEnabled = !!cfg.smooth; g.imageSmoothingQuality = cfg.smooth ? 'high' : 'low';
  const saved = ctx; ctx = g; LQ = [];
  try {
    for (const z of S.zones) drawZone(z);
    const fcol = SEASON_FARM[sea]; ctx.globalAlpha = 0.9;
    const dry = S.weather.drought > 0.5;
  // 논밭: 칸마다 따로 칠하지 않고 한 경로에 모아 한 번에 칠한다 (그리기 명령 수천 번 → 1번)
  ctx.fillStyle = dry ? '#b49a5a' : fcol; ctx.beginPath();
  for (const s of S.sets.values()) { if (!vis(s.x, s.y, 10)) continue; const n = Math.min(26, s.farm.length); for (let k = 0; k < n; k++) { const i = s.farm[k]; ctx.rect((i % W) * K + 1, ((i / W) | 0) * K + 1, K - 2, K - 2); } }
  ctx.fill();
  ctx.globalAlpha = 1;
  const roadOk = [], roadCut = [];
  for (const r of S.roads || []) {
    if (r.dead) continue; const A = S.sets.get(r.a), B = S.sets.get(r.b); if (!A || !B) continue; if (!vis(A.x, A.y, 2) && !vis(B.x, B.y, 2) && !vis((A.x + B.x) / 2, (A.y + B.y) / 2, 20)) continue;
    (r.cut ? roadCut : roadOk).push([r, A, B]);
  }
  if (roadOk.length) { ctx.beginPath(); for (const [, A, B] of roadOk) { ctx.moveTo(A.x * K, A.y * K); ctx.lineTo(B.x * K, B.y * K); } ctx.setLineDash([7, 4]); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(236,222,176,.72)'; ctx.stroke(); }
  if (roadCut.length) {
    ctx.beginPath(); for (const [, A, B] of roadCut) { ctx.moveTo(A.x * K, A.y * K); ctx.lineTo(B.x * K, B.y * K); } ctx.setLineDash([3, 4]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(224,85,58,.95)'; ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); for (const [, A, B] of roadCut) { const mx = (A.x + B.x) / 2 * K, my = (A.y + B.y) / 2 * K; ctx.moveTo(mx - 4, my - 4); ctx.lineTo(mx + 4, my + 4); ctx.moveTo(mx + 4, my - 4); ctx.lineTo(mx - 4, my + 4); } ctx.strokeStyle = '#e0553a'; ctx.lineWidth = 2.4; ctx.stroke();
  }
  ctx.setLineDash([]);
    ctx.setLineDash([]); staticRoads = roadOk;
  { const hp = Sim.ll(127.35, 37.42); ctx.font = '700 ' + lz(12) + 'px "Gowun Batang",serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,30,5,.7)'; ctx.fillStyle = '#ffe59a'; const lf = S.facs.get(S.hanLord); const lab = '한강 유역 · 늘 풍년' + (lf ? ' · ' + lf.base : ''); qlabel(lab, hp[0] * K, hp[1] * K, 2.5, [[0, -20], [0, 22], [0, -40], [0, 42]]); }
  if (cfg.labels > 0 && view.s > view.fit * 1.5 * ZS) {
    ctx.textAlign = 'center'; ctx.lineWidth = 3;
    for (const [nm, gx, gy, kd] of GEO) { if (!vis(gx, gy, 2)) continue; ctx.font = (kd === 'p' ? '700 ' + lz(15) : kd === 'm' ? '700 ' + lz(10) : 'italic 600 ' + lz(9.5)) + 'px "Gowun Batang",serif'; ctx.strokeStyle = kd === 'm' || kd === 'p' ? 'rgba(40,28,15,.7)' : 'rgba(8,28,48,.7)'; ctx.fillStyle = kd === 'p' ? 'rgba(255,240,205,.75)' : kd === 'm' ? '#f1e3c4' : '#bfe3ff'; const lab = (kd === 'm' ? '▲ ' : '') + nm; qlabel(lab, gx * K, gy * K, kd === 'p' ? 5 : 6); }
  }
  drawWalls(S, vis);
    for (const s of S.sets.values()) { if (!vis(s.x, s.y, 5)) continue; drawSettlementBase(s, S.facs.get(s.fid)); }
  window._selStele = st.sel && st.sel.type === 'stele' ? st.sel.id : null;
  for (const sl of (S.steles || [])) if (vis(sl.x, sl.y, 3)) drawStele(sl);
  const bigN = placeNationNames(S, vis);
  { const far = view.s < view.fit * 1.6 * ZS; const sc = 1 / view.s;
    for (const f of S.facs.values()) { if (f.bandit || f.rank < 2) continue; const c = S.sets.get(f.capital); if (!c || !vis(c.x, c.y, 8)) continue;
      const X = c.x * K, Y = c.y * K - (far ? 0 : 30); const r = Math.max(far ? 11 : 7, (far ? 13 : 8) * sc);
      // 빛무리: 그림자 번짐(shadowBlur)은 매우 무거워서 반투명 원 두 겹으로 대신한다
      ctx.save(); ctx.fillStyle = 'rgba(255,220,120,.16)'; ctx.beginPath(); ctx.arc(X, Y, r * 1.9, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,220,120,.22)'; ctx.beginPath(); ctx.arc(X, Y, r * 1.35, 0, 7); ctx.fill();
      ctx.beginPath(); for (let k = 0; k < 10; k++) { const an = -1.5708 + k * 0.6283, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(X + Math.cos(an) * rr, Y + Math.sin(an) * rr); } ctx.closePath();
      ctx.fillStyle = f.rank === 3 ? '#f2c23a' : '#d9dee4'; ctx.fill(); ctx.lineWidth = Math.max(1.5, 2.2 * sc); ctx.strokeStyle = f.color; ctx.stroke(); ctx.restore();
      // 나라 이름을 크게 쓰는 동안에는 수도 옆 작은 이름표를 빼서 겹치지 않게 한다
      if (far && !bigN.size) { ctx.font = '700 ' + Math.round(Math.max(10, 12 * sc)) + 'px "Gowun Batang",serif'; ctx.textAlign = 'center'; ctx.lineWidth = Math.max(3, 3.5 * sc); ctx.strokeStyle = 'rgba(10,14,14,.85)'; ctx.fillStyle = '#fff3d0'; const lab = Sim.facName(f); qlabel(lab, X, Y + r + Math.max(11, 14 * sc), 1); }
    }
  }
  drawNationNames(bigN);
  } finally { ctx = saved; }
  // 이름표는 따로 원래 해상도로 그린다 (이름표 그림 배율도 원래 해상도 기준)
  const lq = LQ; LQ = null;
  { const d0 = view.dpr; view.dpr = view.ldpr || d0; const sc = sprScale(); view.dpr = d0; drawLabelLayer(lq || [], sc); }
}
function frame(now) {
  const S = Sim.S; if (!S) return;
  // 영토는 천천히 바뀌므로 다시 칠하기는 0.4초에 한 번이면 충분하다 (빠른 배속에서 철마다 칠하면 렉의 큰 원인이었다)
  if (terrNeedsDraw(S) && (terrVerDrawn === -1 || terrModeDrawn !== mapMode || now - terrDrawT > 400)) { const q0 = performance.now(); renderTerritory(); terrDrawT = now; const d = performance.now() - q0; PERF.cur.terr += d; if (d > terrMaxMs) terrMaxMs = d; }
  else if (terrQ) { const q0 = performance.now(); terrPump(6); const d = performance.now() - q0; PERF.cur.terr += d; if (d > terrMaxMs) terrMaxMs = d; }
  const t = now / 1000;
  // 배경(지형 + 영토 색): 큰 그림을 화면 크기로 늘려 그리는 일이 한 프레임의 2/3를 차지했다.
  // 지도를 움직이지 않으면 배경은 그대로이니, 화면 크기 그림 하나에 그려 두고 그대로 붙인다. 움직일 때만 다시 그린다.
  { const src = terrainFor(CW * view.s * view.dpr);
    // 배경은 지도 캔버스 뒤에 깔린 별도 캔버스에 그려 둔다. 지도를 움직이지 않으면 그대로 두고, 앞 캔버스만 지우고 다시 그린다
    // (예전엔 매 프레임 화면 크기 배경 그림을 앞 캔버스에 복사했는데, 그 복사가 프레임의 5분의 1쯤을 차지했다)
    if (!bgCv) { bgCv = document.createElement('canvas'); bgCv.className = 'mapbg'; bgCv.setAttribute('aria-hidden', 'true'); vp.insertBefore(bgCv, cv); }
    if (bgCv.width !== cv.width || bgCv.height !== cv.height) { bgCv.width = cv.width; bgCv.height = cv.height; bgKey = ''; }
    const W8 = S.weather, tintK = cfg.tint ? (W8.drought > 0.3 ? 'd' + W8.drought : W8.mult > 1.3 ? 'g' : W8.mult < 0.6 ? 'p' : '') + '|' + S.season : '';
    const key = view.s + '|' + view.x + '|' + view.y + '|' + view.dpr + '|' + terrVerDrawn + '|' + terrPaintN + '|' + terrModeDrawn + '|' + (terrModeDrawn !== 'nation' ? terrValDrawn : 0) + '|' + cfg.terr + '|' + cfg.smooth + '|' + src.width + '|' + terrGen + '|' + tintK;
    if (key !== bgKey) {
      const b = bgCv.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = '#123650'; b.fillRect(0, 0, bgCv.width, bgCv.height);
      b.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.x, view.dpr * view.y);
      // 줄여 그릴 때만 고품질 보간이 필요하다. 늘려 그릴 때는 가벼운 보간으로도 똑같이 보인다.
      const up = CW * view.s * view.dpr / src.width;
      b.imageSmoothingEnabled = !!cfg.smooth; b.imageSmoothingQuality = cfg.smooth && up < 1 ? 'high' : 'low';
      b.drawImage(src, 0, 0, CW, CH);
      if (cfg.terr) { b.imageSmoothingQuality = 'low'; b.drawImage(terrCv, 0, 0, CW, CH); } // terrCv는 칸당 F픽셀이라 늘려도 계단이 덜 보인다
      // 계절·날씨 빛깔은 지형에만 입힌다 (배경과 함께 그려 둔다)
      if (cfg.tint) { const tint = (c) => { b.fillStyle = c; b.fillRect(-6000, -6000, 14000, 14000); };
        if (W8.drought > 0.3) tint('rgba(190,120,40,' + 0.2 * W8.drought + ')'); else if (W8.mult > 1.3) tint('rgba(120,220,120,0.07)'); else if (W8.mult < 0.6) tint('rgba(70,80,100,0.14)');
        if (S.season === 3) tint('rgba(235,242,250,0.14)'); else if (S.season === 2) tint('rgba(210,140,40,0.06)'); }
      bgKey = key;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.x, view.dpr * view.y);
    ctx.imageSmoothingEnabled = !!cfg.smooth; ctx.imageSmoothingQuality = cfg.smooth ? 'high' : 'low'; }
  const sea = S.season;
  const vx0 = -view.x / view.s / K, vy0 = -view.y / view.s / K, vx1 = (view.cw - view.x) / view.s / K, vy1 = (view.ch - view.y) / view.s / K;
  const vis = (x, y, m) => x > vx0 - m && x < vx1 + m && y > vy0 - m && y < vy1 + m;
  const sel = st.sel;
  // 정적 층: 논밭·길·지명·성벽·고을·비석·도성 별처럼 잘 안 바뀌는 것은 지도 뒤쪽 캔버스에 그려 두고,
  // 지도를 움직이거나 내용이 바뀔 때만 다시 그린다 (예전엔 매 프레임 고을 수백 곳을 새로 그렸다)
  { const q0 = performance.now(); drawStaticLayer(S, vis, sea, sel, now); PERF.cur.stat += performance.now() - q0; }
  const roadOk = staticRoads;
  if (roadOk.length) {
    const byCol = new Map(), outline = new Path2D();
    for (const [r, A, B] of roadOk) { const rf = S.facs.get(r.fid); const col = rf ? rf.color : '#fff'; const p = (t * 0.07 + r.ph) % 1; const wx = (A.x + (B.x - A.x) * p) * K - 2, wy = (A.y + (B.y - A.y) * p) * K - 1.5; let pth = byCol.get(col); if (!pth) byCol.set(col, pth = new Path2D()); pth.rect(wx, wy, 4, 3); outline.rect(wx, wy, 4, 3); }
    for (const [col, pth] of byCol) { ctx.fillStyle = col; ctx.fill(pth); }
    ctx.strokeStyle = '#15110d'; ctx.lineWidth = 0.8; ctx.stroke(outline);
  }
  // 고을의 움직이는 것들(사람·가축·불길·봉쇄)과 선택 표시
  { const ppl = new Path2D(), liv = new Path2D(), small = view.s * view.dpr * 1.8 < 0.9;
    for (const s of S.sets.values()) {
      if (!vis(s.x, s.y, 5)) continue;
      drawSettlementLive(s, t, small ? null : ppl, small ? null : liv);
    if (sel && ((sel.type === 'set' && sel.id === s.id) || (sel.type === 'fac' && sel.id === s.fid))) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(s.x * K, s.y * K, (s.outpost ? 7 : s.castle ? 9 : clamp(5 + Math.sqrt(s.pop) * 0.7, 6, 17)) + 6, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    }
    if (!small) { ctx.fillStyle = '#1c1712'; ctx.fill(ppl); ctx.fillStyle = '#f4efe2'; ctx.fill(liv); } }
  drawOps(S, vis, t);
  drawMy(t); drawOracle(t);
  for (const w of (S.wrecks || [])) if (vis(w.x, w.y, 4)) drawWreck(w, t);
  for (const sh of S.ships) if (vis(sh.x, sh.y, 3)) drawShip(sh, t);
  for (const c of S.caravans) if (vis(c.x, c.y, 2)) drawCaravan(c);
  for (const b of S.beasts) if (vis(b.x, b.y, 6)) drawBeast(b, t);
  ctx.fillStyle = '#17110c'; for (const h of S.humans) if (vis(h.x, h.y, 1)) ctx.fillRect(h.x * K - 1, h.y * K - 1, 2.6, 2.6);
  for (const a of S.armies) if (vis(a.x, a.y, 6) || (a.state === 'march' && st.sel && st.sel.type === 'army' && st.sel.id === a.id)) drawArmy(a, S);
  if (st.favs.length) { const r = 10 / view.s + 1.2, bob = Math.sin(t * 3) * 2 / view.s, pul = (t * 0.9) % 1;
    const favStar = (x, y) => { ctx.beginPath(); ctx.arc(x, y, r * (1.3 + pul * 1.2), 0, 7); ctx.strokeStyle = 'rgba(255,210,63,' + (0.9 * (1 - pul)).toFixed(2) + ')'; ctx.lineWidth = 2.2 / view.s; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, 7); ctx.fillStyle = 'rgba(20,14,4,.55)'; ctx.fill(); drawStar(x, y, r, '#ffd23f', '#fff'); ctx.lineWidth = 1.4 / view.s; ctx.strokeStyle = '#fff'; ctx.stroke(); };
    for (const a of S.armies) if (a.cmd && a.cmd.fav && vis(a.x, a.y, 10)) favStar(a.x * K, a.y * K - 7 - 26 / view.s + bob);
    for (const sh of S.ships) if (sh.army && sh.army.cmd && sh.army.cmd.fav && vis(sh.x, sh.y, 10)) favStar(sh.x * K, sh.y * K - 6 - 22 / view.s + bob); }
  const FXL = cfg.fx; if (FXL > 0) for (const e of S.fx) { if (FXL === 1 && (e.t === 'spark' || e.t === 'dust' || (e.t === 'dmg' && !e.big) || (e.t === 'arrow' && (e.x0 * 7 | 0) % 2))) continue; if (vis(e.x != null ? e.x : e.x0, e.y != null ? e.y : e.y0, 6)) drawFx(e); } else for (const e of S.fx) if (e.t === 'bolt' || e.t === 'glow') drawFx(e);
  if (st.tool === 'wall' && st.wallStart && st.hover) {
    const a = st.wallStart, b = st.hover; ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([6, 4]); ctx.strokeStyle = 'rgba(20,16,12,.8)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a.x * K, a.y * K); ctx.lineTo(b.x * K, b.y * K); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,236,210,.95)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.setLineDash([]);
    const len = Math.round(Math.hypot(b.x - a.x, b.y - a.y)); ctx.font = '700 ' + lz(11) + 'px "Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,14,14,.85)'; ctx.fillStyle = '#fff'; const lab = '약 ' + (len * 12).toLocaleString('ko-KR') + '리'; dlabel(lab, b.x * K, b.y * K - 10); ctx.restore();
  }
  if (st.hover && TOOLCOL[st.tool]) { const c = TOOLCOL[st.tool]; ctx.beginPath(); ctx.arc(st.hover.x * K, st.hover.y * K, (st.tool === 'summon' || st.tool === 'beast') ? 14 : st.radius * K, 0, 7); ctx.fillStyle = 'rgba(' + c + ',0.12)'; ctx.fill(); ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(' + c + ',0.95)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]); }
}

// ---------- loop ----------
let last = performance.now(), uiAcc = 0, simAcc = 0;
// 2배속은 1/15초 걸음: 1배속과 같은 1/30초 걸음이면 한 프레임에 두 번씩 돌아 계산이 두 배였다 (움직임은 똑같이 부드럽다)
const SIM_STEP = { 1: 1 / 30, 2: 1 / 15, 4: 0.1, 8: 0.1, 16: 0.18, 32: 0.25 };
let seasonMs = 8, stepMs = 1; // 걸음 한 번에 드는 시간 (평소·철 바뀔 때, 이동 평균)
const SIM_BUDGET_MS = 14; // 한 프레임에 시뮬레이션이 쓰는 시간 상한 (ms). 나머지는 그리기 몫
// 느린 기기에서 화면이 초당 25프레임 아래로 떨어지면 시뮬레이션 몫을 줄여 화면을 먼저 지킨다 (그만큼 배속이 덜 빨라진다)
const SIM_BUDGET_LOW_MS = 6; let frameAvgMs = 16;
const SIM_BUDGET_MIN_MS = 3; // 그리기가 한 프레임을 거의 다 써도 시뮬레이션은 이만큼은 돌린다 (세계가 멈추지 않게)
let rafHz = 60, lastDraw = 0, fpsN = 0, fpsT = 0, hzS = [];
function tick(now) {
  if (now === undefined) now = performance.now();
  // 모니터 주사율보다 자주 그려 봐야 화면에 보이지 않고 렉만 생긴다: 타이머 돌리기는 '무제한'일 때만
  const cap = cfg.fps, useTimer = cap === 0, minDt = cap && cap < rafHz - 5 ? 1000 / cap : 0;
  if (now - lastDraw >= minDt - 1.5) { lastDraw = now; loop(now); fpsN++; }
  if (now - fpsT >= 1000) { const fps = fpsN * 1000 / (now - fpsT); if (cfg.showFps) $('fpsbox').textContent = Math.round(fps) + ' FPS' + (cfg.auto && dynScale < 0.99 ? ' · 해상도 ' + Math.round(dynScale * 100) + '%' : ''); fpsN = 0; fpsT = now; guardFps(fps, cap); }
  if (useTimer) setTimeout(tick, 0); else requestAnimationFrame(tick);
}
// 초당 프레임이 목표의 75% 아래로 3초 이어지면 해상도를 한 단계 낮추고, 목표의 92% 위로 10초 이어지면 한 단계 올린다
let fpsLowN = 0, fpsHighN = 0, fpsGrace = 0;
// 다른 앱·탭에 갔다 돌아오면: 숨어 있던 시간이 '느린 프레임'으로 잡혀 해상도를 괜히 낮추고(그때마다 화면을 다시 만들어 또 끊기고),
// 밀린 시간을 따라잡느라 한동안 무거웠다. 돌아온 순간 시계와 프레임 기록을 새로 시작하고, 3초 동안은 해상도를 건드리지 않는다.
document.addEventListener('visibilitychange', () => { if (document.hidden) return; const now = performance.now(); last = now; lastDraw = 0; fpsT = now; fpsN = 0; fpsLowN = fpsHighN = 0; fpsGrace = now + 3000; simAcc = 0; frameAvgMs = 16; });
function guardFps(fps, cap) {
  if (!cfg.auto || document.hidden || performance.now() < fpsGrace) { fpsLowN = fpsHighN = 0; return; }
  const target = Math.min(60, rafHz || 60, cap || 240);
  if (fps < target * 0.75) { fpsLowN++; fpsHighN = 0; } else if (fps > target * 0.92) { fpsHighN++; fpsLowN = 0; } else { fpsLowN = 0; fpsHighN = 0; }
  if (fpsLowN >= 3 && dynScale > 0.5) { dynScale = Math.max(0.5, +(dynScale * 0.8).toFixed(3)); fpsLowN = 0; resize(true); }
  else if (fpsHighN >= 10 && dynScale < 1) { dynScale = Math.min(1, +(dynScale * 1.15).toFixed(3)); fpsHighN = 0; resize(true); }
}
function measureHz(cb) { let n = 0, t0 = 0; function f(t) { if (!t0) t0 = t; if (++n < 31) requestAnimationFrame(f); else { rafHz = Math.round(30000 / (t - t0)); cb(); } } requestAnimationFrame(f); }
// 프레임마다 어디에 시간이 드는지 적어 두는 기록 (최근 600프레임). 렉을 찾을 때 콘솔에서 KWB_PERF.report()로 본다
const PERF = { buf: [], cur: null, reset() { this.cur = { sim: 0, n: 0, season: false, frame: 0, terr: 0, stat: 0, panel: 0 }; },
  push(now) { this.cur.t = now; this.buf.push(this.cur); if (this.buf.length > 600) this.buf.shift(); this.reset(); },
  report() { const b = this.buf.slice(1); if (!b.length) return null; const dt = b.map((x, i) => x.t - this.buf[i].t), srt = dt.slice().sort((a, c) => a - c);
    const avg = k => +(b.reduce((a, x) => a + x[k], 0) / b.length).toFixed(2), mx = k => +Math.max(...b.map(x => x[k])).toFixed(1);
    return { frames: b.length, fps: +(1000 * b.length / (b[b.length - 1].t - this.buf[0].t)).toFixed(1), p50: +srt[srt.length >> 1].toFixed(1), p95: +srt[Math.floor(srt.length * 0.95)].toFixed(1), max: +srt[srt.length - 1].toFixed(1),
      avg: { sim: avg('sim'), frame: avg('frame'), terr: avg('terr'), stat: avg('stat'), panel: avg('panel') }, max_: { sim: mx('sim'), frame: mx('frame'), terr: mx('terr'), stat: mx('stat'), panel: mx('panel') },
      slow: b.map((x, i) => ({ dt: +dt[i].toFixed(0), sim: +x.sim.toFixed(0), n: x.n, season: x.season, frame: +x.frame.toFixed(0), terr: +x.terr.toFixed(0), stat: +x.stat.toFixed(0), panel: +x.panel.toFixed(0) })).filter(x => x.dt > 60).slice(-15) }; } };
PERF.reset(); window.KWB_PERF = PERF;
function loop(now) {
  const lt0 = performance.now(); let nSteps = 0, hadSeason = false;
  const dtReal = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  frameAvgMs = frameAvgMs * 0.95 + Math.min(200, dtReal * 1000) * 0.05;
  // 그리기를 먼저 하고, 이번 프레임에 남은 시간만큼만 시뮬레이션을 돌린다 (v3.1.2).
  // 예전엔 시뮬레이션이 먼저 14ms를 다 쓰고 그 뒤에 그렸다. 16·32배속에서는 시뮬레이션이 거의 매 프레임 14ms를 채우므로,
  // 그리기(5~10ms)를 더하면 한 프레임이 16.7ms(60Hz)를 넘겨 화면이 들쭉날쭉 끊겼다. 화면은 한 프레임 전 상태를 그리지만 눈으로는 차이가 없다.
  frame(now); const f1 = performance.now(); PERF.cur.frame = f1 - lt0;
  drainSfx();
  uiAcc += dtReal; if (uiAcc > 0.4) { uiAcc = 0; updatePanel(); updateMy(); updateTrial(); updateCrisis(); if (++achAcc >= 5) { achAcc = 0; checkAch(); } PERF.cur.panel = performance.now() - f1; }
  // 고정 걸음: 같은 속도라면 화면 프레임과 상관없이 늘 같은 크기로 시간을 나눠 돌린다 (씨앗 재현용)
  // 한 프레임에 시뮬레이션이 쓸 수 있는 시간을 정해 둔다. 세계가 커져 계산이 밀리면, 화면을 멈춰 가며 따라잡지 않고
  // 밀린 시간을 버린다 (그만큼 실제 배속이 조금 느려지는 대신 화면이 끊기지 않는다). 걸음 크기는 그대로라 같은 씨앗의 결과는 같다.
  const s0 = performance.now();
  if (st.speed > 0) { Sim.frameBudget(st.speed >= 16 ? 1 : 3); const stp = SIM_STEP[st.speed] || 0.1; simAcc += Math.min(dtReal * st.speed * 2, 2.5);
    // 이번 프레임의 남은 몫: 화면 한 장 시간(60Hz면 16.7ms)에서 벌써 쓴 그리기 시간과 여유 2.5ms를 뺀다. 적어도 3ms, 많아야 14ms
    const cap = cfg.fps, hz = Math.min(rafHz || 60, cap || 240), slot = 1000 / Math.max(20, hz);
    const budget = frameAvgMs > 40 ? SIM_BUDGET_LOW_MS : clamp(slot - (s0 - lt0) - 2.5, SIM_BUDGET_MIN_MS, SIM_BUDGET_MS);
    const t0 = s0; let n = 0;
    while (simAcc >= stp - 1e-9 && n < 40) {
      // 철이 바뀌는 걸음은 평소 걸음보다 훨씬 무겁다: 남은 예산으로 모자라면 다음 프레임으로 미룬다
      const SS = Sim.S, season = SS.timer + stp >= Sim.SEASON_LEN, el = performance.now() - t0;
      if (n > 0 && el + (season ? seasonMs : stepMs) > budget) break;
      const u0 = performance.now(); Sim.update(stp); const du = performance.now() - u0;
      if (season) seasonMs = seasonMs * 0.8 + du * 0.2; else stepMs = stepMs * 0.9 + du * 0.1; nSteps++; if (season) hadSeason = true;
      simAcc -= stp; n++; if (performance.now() - t0 > budget) break; }
    if (simAcc > stp * 2) simAcc = stp * 2; }
  PERF.cur.sim = performance.now() - s0; PERF.cur.n = nSteps; PERF.cur.season = hadSeason;
  PERF.push(now);
}

// ---------- panel ----------
const NTAG = { war: '전쟁', peace: '평화협정', policy: '정책 발표', found: '건국', coup: '정변', succ: '왕위', rebel: '반란', fall: '함락', merge: '합병', end: '멸망', disaster: '재난', good: '풍년', god: '신의 뜻', wall: '축성', siege: '포위', beast: '요괴', han: '한강', naval: '해군', absurd: '황당', culture: '문화', talent: '인재', bandit: '도적', op: '작전', colony: '개척', oracle: '신탁', trial: '신의 시험', crisis: '위기' };
const TRAIT_TX = { brave: '용맹한 왕이라 군대가 강하다.', kind: '인자해서 민심이 두텁다.', wise: '현명해서 농사가 더 잘된다.', greedy: '탐욕스러워 세금을 더 거두고 민심이 흔들린다.', cunning: '교활해서 전쟁을 즐긴다.' };
function focusAt(x, y) { if (x == null) return; view.s = Math.max(view.s, view.fit * 3 * ZS); view.x = view.cw / 2 - x * K * view.s; view.y = view.ch / 2 - y * K * view.s; clampView(); }
function newsCard(n) {
  const el = document.createElement('article'); el.className = 'np k-' + n.k; el.setAttribute('role', 'article');
  el.innerHTML = '<button class="x" type="button" aria-label="닫기">×</button><span class="ntag">' + (NTAG[n.k] || '소식') + '</span><h4></h4><p></p><time>태초 ' + n.yr + '년 ' + SEASONS[n.s] + '</time>';
  el.querySelector('h4').textContent = n.head; el.querySelector('p').textContent = n.body;
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 320); };
  el.querySelector('.x').addEventListener('click', e => { e.stopPropagation(); close(); });
  el.addEventListener('click', () => { focusAt(n.x, n.y); close(); });
  setTimeout(close, 11000); return el;
}
const NCAT = [['policy', '정책', ['policy']], ['disaster', '재난·풍년', ['disaster', 'good']], ['war', '전쟁', ['war', 'fall', 'siege']], ['op', '작전', ['op']], ['colony', '개척', ['colony']], ['diplo', '외교', ['peace', 'merge']], ['court', '왕실·정변', ['found', 'coup', 'succ', 'rebel', 'end']], ['wall', '축성', ['wall']], ['beast', '요괴', ['beast']], ['han', '한강', ['han']], ['naval', '해군', ['naval']], ['absurd', '황당한 죽음', ['absurd']], ['culture', '문화·비석', ['culture']], ['talent', '인재', ['talent']], ['bandit', '도적', ['bandit']], ['god', '신의 뜻', ['god']]];
const catOf = k => { for (const c of NCAT) if (c[2].includes(k)) return c[0]; return 'god'; };
let newsOn = new Set(NCAT.map(c => c[0]));
try { const sv = JSON.parse(localStorage.getItem('wbx-news-cats') || 'null'); if (Array.isArray(sv)) { newsOn = new Set(sv); const known = JSON.parse(localStorage.getItem('wbx-news-known') || '[]'); for (const c of NCAT) if (known.indexOf(c[0]) < 0 && sv.indexOf(c[0]) < 0 && (c[0] === 'op' || c[0] === 'colony')) newsOn.add(c[0]); } localStorage.setItem('wbx-news-known', JSON.stringify(NCAT.map(c => c[0]))); } catch (e) {}
function renderCats() { $('news-cats').innerHTML = NCAT.map(c => '<button type="button" class="chip" data-cat="' + c[0] + '" aria-pressed="' + newsOn.has(c[0]) + '">' + c[1] + '</button>').join(''); }
function showNews(S) {
  const fresh = S.news.filter(n => n.id > newsShown); if (!fresh.length) return; newsShown = fresh[fresh.length - 1].id;
  if (!$('news-pop').checked) return; const box = $('news');
  // 같은 제목의 소식(한 장군이 같은 들판에서 거듭 이긴 전투 따위)은 카드 한 장으로 합치고 '×횟수'를 붙인다.
  // 예전엔 같은 소식 세 장이 나란히 떠서 다른 소식을 가렸다
  const groups = new Map();
  for (const n of fresh) if (newsOn.has(catOf(n.k))) { const g = groups.get(n.head); groups.delete(n.head); groups.set(n.head, { n, c: (g ? g.c : 0) + 1 }); }
  for (const { n, c } of [...groups.values()].slice(-3)) {
    let cnt = c; for (const old of [...box.children]) if (old.dataset.head === n.head && !old.classList.contains('out')) { cnt += +old.dataset.cnt || 1; old.remove(); }
    const el = newsCard(n); el.dataset.head = n.head; el.dataset.cnt = cnt;
    if (cnt > 1) el.querySelector('h4').textContent = n.head + ' ×' + cnt;
    box.prepend(el);
  }
  while (box.children.length > 3) box.lastChild.remove();
}
const num = v => Math.round(v).toLocaleString('ko-KR');
let logSeqShown = -1, newsShown = 0, logKey = ''; st.tab = 'news';
function bar(v, max, cls) { return '<span class="bar ' + (cls || '') + '"><i style="width:' + clamp(v / max * 100, 0, 100).toFixed(0) + '%"></i></span>'; }
function updatePanel() {
  const S = Sim.S; const tt = Sim.totals();
  $('date').textContent = '태초 ' + S.year + '년 · ' + SEASONS[S.season];
  $('st-pop').textContent = num(tt.pop + tt.wander); $('st-sets').textContent = num(tt.sets); $('st-fac').textContent = num(tt.facs); $('st-arm').textContent = num(tt.armies);
  // 0인 것은 빼고 있는 것만 보여 준다
  $('st-ranks').textContent = [['부족', tt.ranks[0]], ['마을', tt.ranks[1]], ['연맹', tt.ranks[2]], ['왕국', tt.ranks[3]], ['성', tt.castles], ['전초', tt.outposts], ['장성', tt.walls], ['상단', tt.caravans], ['요괴', tt.beasts], ['배', tt.ships]].filter(x => x[1] > 0).map(x => x[0] + ' ' + x[1]).join(' · ');
  const w = S.weather; let wt = '평년';
  if (w.mode === 'abundant') wt = '신의 은총: 대풍작'; else if (w.mode === 'poor') wt = '신의 노여움: 흉작'; else if (w.mode === 'drought') wt = '신의 저주: 대가뭄';
  else if (w.ev) wt = { drought: '가뭄', cold: '냉해', good: '풍년', flood: '홍수' }[w.ev.type] + ' (남은 ' + w.ev.left + '철)';
  $('wx-now').textContent = wt;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === w.mode ? 'true' : 'false'));
  HT('fav-list').innerHTML = favList();
  HT('op-list').innerHTML = opListHTML(S);
  // faction list
  const fl = [...S.facs.values()].sort((a, b) => (b.rank - a.rank) || (b.pop - a.pop)).slice(0, 12);
  HT('fac-list').innerHTML = fl.map(f => '<li><button class="frow" data-fid="' + f.id + '" aria-pressed="' + (st.sel && st.sel.type === 'fac' && st.sel.id === f.id) + '"><span class="sw" style="background:' + f.color + '"></span><span class="fn">' + Sim.facName(f) + '</span><span class="fm">' + (f.rank === 3 ? GOV[f.gov].name : (f.traits || []).map(k => Sim.FTRAITS[k][0]).join('·')) + '</span><span class="fp">' + num(f.pop) + '</span></button></li>').join('') || '<li class="muted">세력이 없습니다.</li>';
  // selection
  const box = HT('sel-body');
  if (!st.sel) box.innerHTML = '<p class="muted">지도에서 마을이나 성을 눌러 살펴보세요.</p>';
  else if (st.sel.type === 'set') {
    const s = S.sets.get(st.sel.id); if (!s) { st.sel = null; box.innerHTML = '<p class="muted">선택한 곳이 사라졌습니다.</p>'; }
    else {
      const f = S.facs.get(s.fid); const res = s.food / Math.max(1, s.pop);
      box.innerHTML = '<h3>' + Sim.setName(s) + '</h3><p class="muted">' + (f ? '<span class="sw" style="background:' + f.color + '"></span>' + Sim.facName(f) : '') + (s.outpost ? ' · <b>' + (s.post === 'atk' ? '공격 기지' : '방어 기지') + '</b>' : '') + (s.starve > 0 ? ' · <b class="warn">기근</b>' : '') + (s.blkUntil > S.clock ? ' · <b class="warn">포위됨</b>' : '') + (s.han ? ' · <b style="color:var(--gold)">한강 유역</b>' : '') + '</p>' + (s.han ? '<p class="muted small" style="margin:2px 0 0">한강 유역: 날씨와 상관없이 늘 풍작(수확 1.3배) · 어로와 상업 1.4~1.5배 · 교역값 +30% · 더 크게 자람</p>' : '') +
        '<dl class="kv"><dt>위세</dt><dd>' + (['보통', '★ 견고', '★★ 웅장', '★★★ 천하의 요새'][s.tier || 0]) + '</dd>' + (s.riv && !s.han ? '<dt>농사</dt><dd>강변이라 수확 +10%</dd>' : '') +
        '<dt>지형</dt><dd>' + (s.terrTag || '평지') + ((s.terrM || 1) > 1.02 ? ' · 방어 +' + Math.round(((s.terrM || 1) - 1) * 100) + '%' : '') + '</dd>' +
        '<dt>인구</dt><dd>' + num(s.pop) + (s.garrison ? ' (수비병 ' + num(s.garrison) + ')' : '') + '</dd>' +
        '<dt>곳간</dt><dd>' + num(s.food) + ' · ' + res.toFixed(1) + '철분 ' + bar(res, 8, res < 1.5 ? 'low' : '') + '</dd>' +
        '<dt>농지</dt><dd>' + s.farm.length + '칸 · 지난 수확 ' + num(s.lastHarvest) + '</dd>' +
        '<dt>가축</dt><dd>' + num(s.live) + '마리</dd>' +
        '<dt>방어</dt><dd>' + ['없음', '목책', '토성', '석성'][s.wall] + ' · 화살 ' + num(s.arrows) + ' · 방어력 ' + num(Sim.defend(s)) + '</dd>' +
        '<dt>문화</dt><dd>' + (Sim.CULTURES[s.cult] ? Sim.CULTURES[s.cult].name : '') + (s.lmName ? ' · <b>' + s.lmName + '</b>' : '') + '</dd>' +
        ((s.port || s.dock >= 0) && !s.castle ? '<dt>항구</dt><dd>' + (s.port ? '항구' + (s.yard ? ' · 조선소' + (s.shipBuild ? ' (' + Sim.SHIPS[s.shipBuild.type].name + ' 건조 중, ' + s.shipBuild.left + '철 남음)' : '') : '') + ' · 배 ' + S.ships.filter(x => x.home === s.id).length + '척' : '<span class="muted">바닷가 · 항구 없음</span>') + '</dd>' : '') +
        '<dt>시설</dt><dd>곳간 ' + s.gran + '단 · 저수지 ' + s.res + '개 · 망루 ' + s.tower + ' · ' + ((s.capital && f && f.gov === 'junta') ? '막부' : '군영') + ' ' + s.bar + (s.build ? ' · 건설 중(' + { wall: '성벽', gran: '곳간', res: '저수지', tower: '망루', bar: '군영' }[s.build.kind] + ')' : '') + '</dd>' + '<dt>사기</dt><dd>' + Math.round(s.morale) + ' ' + bar(s.morale, 100, s.morale < 30 ? 'low' : '') + (s.cut ? ' · <b class="warn">보급 단절</b>' : '') + '</dd>' + (s.castle ? '<dt>병력</dt><dd>수비병 ' + num(s.garrison) + '명</dd>' : '') +
        (s.spec ? '<dt>특산</dt><dd>' + gsw(s.spec) + Sim.GOODS[s.spec].name + ' · 재고 ' + num(s.goods) + ' · 값 ' + Sim.GOODS[s.spec].price + '냥</dd>' : '') +
        '<dt>경제</dt><dd>GDP ' + num(s.gdp) + '냥/년 · 재물 ' + num(s.wealth) + '냥</dd>' +
        (Object.keys(s.has).filter(k => s.has[k] >= S.year).length ? '<dt>수입품</dt><dd>' + Object.keys(s.has).filter(k => s.has[k] >= S.year).map(k => gsw(k) + Sim.GOODS[k].name).join(' ') + '</dd>' : '') + '</dl>';
    }
  } else if (st.sel.type === 'army') {
    const a = S.armies.find(x => x.id === st.sel.id);
    if (!a) { st.sel = null; box.innerHTML = '<p class="muted">군대가 해산했습니다.</p>'; }
    else {
      const f = S.facs.get(a.fid), t = S.sets.get(a.tid); const nh = Math.round(a.size * (a.hcav != null ? a.hcav : a.cav * 0.4)), nl = Math.round(a.size * (a.lcav != null ? a.lcav : a.cav * 0.6)), nc = nh + nl, na = Math.round(a.size * a.arc), ni = Math.round(a.size) - nc - na;
      const stt = a.camp ? '야영하며 경계 중' : ({ muster: '집결지에서 다른 부대를 기다리는 중', march: a.kind === 'hunt' ? '적을 쫓는 중' : (a.op && a.rx != null ? '집결지로 가는 중' : '행군 중'), siege: '공성 중', breach: '성벽 공격 중', blockade: '포위 중', hold: '길목 차단 중', return: '귀환 중', roam: '산채 근처를 떠도는 중', melee: '들판에서 교전 중' }[a.state] || '');
      box.innerHTML = '<h3><span class="sw" style="background:' + (f ? f.color : '#999') + '"></span>' + a.cmd.title + ' ' + a.cmd.name + '</h3><p class="muted">' + (f ? Sim.facName(f) : '') + ' · ' + stt + (a.fid === Sim.S.bid ? ' · 도적떼' + (a.kind === 'conquer' ? ' (무단 점령 시도)' : a.kind === 'raid' ? ' (약탈)' : '') : a.kind === 'hunt' ? ' · 토벌·요격' : a.kind === 'conquer' ? ' · 점령전' : a.kind === 'cut' ? ' · 보급로 차단' : a.kind === 'blockade' ? ' · 포위전' + (a.state === 'blockade' ? ' ' + Math.floor(a.bT / Sim.SEASON_LEN) + '철째' : '') : ' · 약탈전') + '</p><dl class="kv"><dt>병력</dt><dd>' + num(a.size) + '명</dd><dt>편제</dt><dd>중보병 ' + num(ni) + ' · 궁병 ' + num(na) + ' · 개마무사 ' + num(nh) + ' · 경기병 ' + num(nl) + '</dd><dt>훈련</dt><dd>' + vetHTML(a) + '</dd><dt></dt><dd>' + (a.mf > 0.02 ? ' · 용병 ' + Math.round(a.mf * 100) + '%' : '') + '</dd><dt>사기</dt><dd>' + Math.round(a.morale) + ' ' + bar(a.morale, 100, a.morale < 30 ? 'low' : '') + '</dd><dt>보급률</dt><dd>' + Math.round(a.supply) + '% ' + bar(a.supply, 100, a.supply < 30 ? 'low' : '') + (a.supply < 25 ? ' <b class="warn">굶주림</b>' : a.supply > 75 ? ' <span class="muted small">넉넉</span>' : '') + '</dd><dt>장비율</dt><dd>' + Math.round(a.eq == null ? 100 : a.eq) + '% ' + bar(a.eq == null ? 100 : a.eq, 150, (a.eq || 100) < 60 ? 'low' : '') + ((a.eq || 100) < 60 ? ' <b class="warn">무기 부족</b>' : (a.eq || 100) > 115 ? ' <span class="muted small">정예 무장</span>' : '') + '</dd><dt>전투력</dt><dd>보급·장비 ×' + logiUI(a).toFixed(2) + ' <span class="muted small">(보급·장비가 넉넉하면 사기와 공격이 오르고, 부족하면 떨어진다)</span></dd>' + (t && a.kind !== 'cut' ? '<dt>목표</dt><dd>' + Sim.setName(t) + '</dd>' : '') + opRow(Sim.opOf(a), a) + '</dl>' + genBox(a.cmd) + gtGrid(a.cmd);
    }
  } else if (st.sel.type === 'stele') {
    const sl = (S.steles || []).find(x => x.id === st.sel.id);
    if (!sl) { st.sel = null; box.innerHTML = '<p class="muted">비석이 사라졌습니다.</p>'; }
    else box.innerHTML = '<h3>' + sl.king + ' 공덕비</h3><p class="muted">' + sl.fbase + ' 왕국 · ' + sl.year + '년 건립 · ' + (Sim.CULTURES[sl.cult] ? Sim.CULTURES[sl.cult].name : '') + '</p><blockquote style="margin:8px 0;padding:8px 12px;border-left:3px solid var(--gold);background:var(--soft);border-radius:6px;font-family:var(--font-display);font-size:14px;line-height:1.6">' + sl.text.replace(/</g, '&lt;') + '</blockquote>' + (sl.down ? '<p class="warn small">' + sl.downYear + '년, ' + josa(sl.downBy + '이(가)') + ' 이 비석을 쓰러뜨렸다.</p>' : '<p class="muted small">비석을 세운 나라는 위엄이 높아 이웃이 함부로 넘보지 못한다.</p>');
  } else if (st.sel.type === 'ship') {
    const sh = S.ships.find(x => x.id === st.sel.id);
    if (!sh) { st.sel = null; box.innerHTML = '<p class="muted">배가 사라졌습니다.</p>'; }
    else {
      const B = Sim.SHIPS[sh.type], f = S.facs.get(sh.fid), home = S.sets.get(sh.home), to = S.sets.get(sh.to);
      const stt = { dock: '정박 중', sail: sh.wp != null ? '집결 바다로 가는 중' : '항해 중', raid: '포구 공격 중', hunt: '적선 추격 중', back: '귀항 중', patrol: '초계 중', opwait: '집결 바다에서 다른 배를 기다리는 중', escort: '상륙 함대 호위 중', colony: '개척민을 싣고 새 땅으로 가는 중' }[sh.state] || '';
      const desc = { trade: '특산품을 싣고 바다 건너 항구와 교역한다. 수레보다 많이 싣고 값도 더 받는다.', war: '판옥선. 적의 배를 쫓아 가라앉히고 적 포구를 두들겨 교역을 막는다. 상륙 작전 때는 상륙선을 호위한다.', land: '상륙선(군사 ' + Sim.SHIPS.land.cap + '명). 나라의 작전계획에 따라 여러 척이 함께 적 해안에 내리거나, 백성을 태워 탐라·산동 같은 바다 건너 빈 땅을 개척한다.' }[sh.type];
      const fl = sh.hulls > 1;
      box.innerHTML = '<h3><span class="sw" style="background:' + (f ? f.color : '#999') + '"></span>' + (fl ? B.name + ' 함대 · ' + sh.hulls + '척' : B.name) + '</h3><p class="muted small" style="margin:2px 0 0">' + (fl ? '판옥선 여러 척을 하나로 묶은 함대. 총사령관 한 사람의 지휘 아래 한 몸으로 움직이고, 배 수만큼 포를 쏜다. 피해가 쌓이면 한 척씩 가라앉는다.' : desc) + '</p><dl class="kv">' + (sh.cmd ? '<dt>' + (fl ? '총사령관' : '장수') + '</dt><dd><b>' + sh.cmd.title + ' ' + sh.cmd.name + '</b> · 경험 ' + Math.round(sh.cmd.xp) + (Sim.ADM_XP[(sh.cmd.rank || 0) + 1] ? '/' + Sim.ADM_XP[(sh.cmd.rank || 0) + 1] : '') + ' · 격침 ' + (sh.cmd.sunk || 0) + '척<br><span class="muted small">명중 +' + 4 * (sh.cmd.rank || 0) + '%p · 포격 위력 ×' + (sh.cmd.skill || 1).toFixed(2) + '</span></dd>' : '') + '<dt>소속</dt><dd>' + (f ? Sim.facName(f) : '') + (home ? ' · 모항 ' + Sim.setName(home) : '') + '</dd><dt>상태</dt><dd>' + stt + (to && sh.state !== 'dock' && sh.state !== 'back' ? ' → ' + Sim.setName(to) : '') + '</dd><dt>선체</dt><dd>' + Math.round(sh.hp) + '/' + sh.maxhp + ' ' + bar(sh.hp, sh.maxhp, sh.hp < sh.maxhp * 0.35 ? 'low' : '') + '</dd>' +
        (sh.cargo ? '<dt>짐</dt><dd>' + gsw(sh.cargo.good) + Sim.GOODS[sh.cargo.good].name + ' ' + num(sh.cargo.qty) + '</dd>' : '') + (sh.army ? '<dt>병력</dt><dd>' + num(sh.army.size) + '명 · ' + sh.army.cmd.title + ' ' + sh.army.cmd.name + '</dd>' : '') + (sh.reinf ? '<dt>증원군</dt><dd>' + num(sh.reinf.size) + '명 · 교두보로 가는 길</dd>' : '') + (sh.colony ? '<dt>개척민</dt><dd>' + num(sh.colony.pop) + '명 · 곡식 ' + num(sh.colony.food) + '</dd>' : '') + opRow(Sim.opOf(sh) || (sh.army ? Sim.opOf(sh.army) : null), null) + (sh.earned ? '<dt>벌이</dt><dd>' + num(sh.earned) + '냥</dd>' : '') + (sh.kills ? '<dt>격침</dt><dd>' + sh.kills + '척</dd>' : '') + '<dt>유지비</dt><dd>철마다 ' + B.up * (sh.hulls || 1) + '냥</dd></dl>';
    }
  } else if (st.sel.type === 'beast') {
    const b = S.beasts.find(x => x.id === st.sel.id);
    if (!b) { st.sel = null; box.innerHTML = '<p class="muted">요괴가 사라졌습니다.</p>'; }
    else {
      const B = Sim.BEASTS[b.type]; const t = S.sets.get(b.tid);
      const stt = b.state === 'court' ? '궁에 숨어 있음 (' + Math.floor(b.court / 1.5) + '일)' : (b.rest > 0 ? '산에서 쉬는 중' : (t ? josa(Sim.setName(t) + '(으)로') + ' 가는 중' : '떠도는 중'));
      box.innerHTML = '<h3>' + B.name + '</h3><p class="muted small" style="margin:2px 0 0">' + B.desc + '</p><dl class="kv"><dt>상태</dt><dd>' + stt + '</dd><dt>체력</dt><dd>' + Math.round(Math.max(0, b.hp)) + '/' + Math.round(b.maxhp) + ' ' + bar(b.hp, b.maxhp, b.hp < b.maxhp * 0.3 ? 'low' : '') + '</dd>' +
        (b.kills >= 0.5 ? '<dt>해친 사람</dt><dd>' + Math.round(b.kills) + '명</dd>' : '') + (b.type === 'bulgasari' ? '<dt>몸집</dt><dd>' + b.size.toFixed(1) + '배</dd>' : '') + (b.type === 'dokkaebi' ? '<dt>보따리</dt><dd>' + num(b.loot) + '냥 · 다음엔 ' + (b.mode === 'steal' ? '털러' : '나눠 주러') + '</dd>' : '') + (b.type === 'gumiho' ? '<dt>정체</dt><dd>' + (b.exposed ? '<b class="warn">탄로남</b>' : '숨김') + '</dd>' : '') + '</dl>';
    }
  } else if (st.sel.type === 'wall') {
    const g = S.walls.get(st.sel.gid);
    if (!g) { st.sel = null; box.innerHTML = '<p class="muted">성벽이 모두 허물어졌습니다.</p>'; }
    else {
      let tot = 0, plan = 0, ruin = 0; const own = new Map();
      for (const i of g.cells) { if (S.wallG[i] !== g.id) continue; tot++; const hp = S.wallHp[i]; if (hp < 0) plan++; else if (hp === 0) ruin++; }
      for (const sid of g.segs) { const sg = S.segs.get(sid); if (sg) own.set(sg.fid, (own.get(sg.fid) || 0) + 1); }
      let sg = S.segs.get(st.sel.sid); if (!sg || sg.gid !== g.id) { sg = S.segs.get(g.segs[0]); if (sg) st.sel.sid = sg.id; }
      const bf = S.facs.get(g.fid), sf = sg && S.facs.get(sg.fid);
      let shp = 0, sn = 0; if (sg) for (let q = sg.i0; q < sg.i1; q++) { const i = g.cells[q]; if (S.wallSeg[i] === sg.id && S.wallHp[i] >= 0) { shp += S.wallHp[i]; sn++; } }
      const fn = id => { const x = S.facs.get(id); return x ? '<span class="sw" style="background:' + x.color + '"></span>' + Sim.facName(x) : '<span class="muted">버려짐</span>'; };
      box.innerHTML = '<h3>' + g.name + '</h3><p class="muted">' + (bf ? '쌓은 나라 ' + fn(g.fid) : '쌓은 나라는 사라졌다') + ' · ' + g.born + '년 축성</p>' +
        '<dl class="kv"><dt>길이</dt><dd>' + tot + '칸 · 약 ' + num(tot * 12) + '리</dd>' +
        '<dt>공정</dt><dd>' + (plan ? '쌓는 중 ' + (tot - plan) + '/' + tot + '칸' : '완공') + (ruin ? ' · <b class="warn">무너진 곳 ' + ruin + '칸</b>' : '') + '</dd>' +
        '<dt>소유</dt><dd>' + [...own].map(([fid, n]) => fn(fid) + ' ' + n + '구간').join(' · ') + '</dd>' +
        (sg ? '<dt>이 구간</dt><dd>' + (sf ? fn(sg.fid) : '<span class="muted">버려짐</span>') + ' · 수비병 ' + num(sg.gar) + ' · 내구 ' + (sn ? Math.round(shp / sn / Sim.WALL_HP * 100) : 0) + '%</dd>' : '') + '</dl>' +
        '<p class="muted small" style="margin:8px 0 6px">적군은 성벽을 돌아가거나 부수고 넘어야 합니다. 주인 나라의 군대는 관문으로 지나갑니다. 다른 나라가 땅을 차지하면 성벽을 고쳐 쓰거나 허뭅니다.</p>' +
        '<div class="govs"><button class="chip sm" type="button" data-wall="seg">이 구간 허물기</button><button class="chip sm" type="button" data-wall="all">장성 전체 허물기</button></div>';
    }
  } else {
    const f = S.facs.get(st.sel.id);
    if (!f) { st.sel = null; box.innerHTML = '<p class="muted">선택한 세력이 사라졌습니다.</p>'; }
    else {
      const names = o => Object.keys(o).map(k => S.facs.get(+k)).filter(Boolean).map(x => '<span class="sw" style="background:' + x.color + '"></span>' + Sim.facName(x));
      let h = '<h3><span class="sw" style="background:' + f.color + '"></span>' + Sim.facName(f) + '</h3>' + (f.bandit ? '' : '<button type="button" class="chip mybtn" data-my="' + f.id + '" aria-pressed="' + (S.myFid === f.id) + '">' + (S.myFid === f.id ? '★ 내 나라 (누르면 해제)' : '☆ 내 나라로 정하기') + '</button>') + oracleBox(f) + '<dl class="kv"><dt>특성</dt><dd>' + fTags(f) + '</dd><dt>규모</dt><dd>정착지 ' + f.n + ' · 인구 ' + num(f.pop) + ' · 성 ' + f.castles + ' · 군대 ' + S.armies.filter(a => a.fid === f.id).length + '</dd>' + '<dt>문화</dt><dd>' + (Sim.CULTURES[f.culture] ? Sim.CULTURES[f.culture].name : '') + ' · 기념물 ' + [...S.sets.values()].filter(o => o.fid === f.id && o.landmark).length + ' · 비석 ' + (S.steles || []).filter(x => x.fid === f.id && !x.down).length + '</dd>' +
        '<dt>GDP</dt><dd>' + num(f.gdp || 0) + '냥/년 · 1인당 ' + (f.gdpPc || 0).toFixed(1) + '</dd>' +
        '<dt>무장</dt><dd>장비 +' + Math.round((Sim.equip(f) - 1) * 100) + '% ' + bar(Sim.equip(f) - 1, 0.35) + '</dd>' +
        (f.rank < 3 ? '<dt>국고</dt><dd>' + num(f.treasury || 0) + '냥</dd>' : '') +
        '<dt>특산품</dt><dd>' + ([...new Set(setsOf(f).map(o => o.spec).filter(Boolean))].map(k => gsw(k) + Sim.GOODS[k].name).join(' ') || '<span class="muted">없음</span>') + '</dd>' + (setsOf(f).some(o => o.han) ? '<dt>한강</dt><dd><b style="color:var(--gold)">한강 유역 ' + setsOf(f).filter(o => o.han).length + '곳 보유</b></dd>' : '') +
        (f.exp && Object.keys(f.exp).length ? '<dt>수출</dt><dd>' + Object.entries(f.exp).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => gsw(k) + Sim.GOODS[k].name).join(' ') + '</dd>' : '') +
        (f.partners && Object.keys(f.partners).length ? '<dt>교역국</dt><dd>' + Object.entries(f.partners).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => S.facs.get(+k)).filter(Boolean).map(x => '<span class="sw" style="background:' + x.color + '"></span>' + x.base).join(' ') + '</dd>' : '');
      if (f.rank === 3 && f.king) {
        const k = f.king;
        h += '<dt>체제</dt><dd>' + GOV[f.gov].name + '</dd><dt>민심</dt><dd>' + Math.round(f.loyalty) + (f.loyalty < 6 ? ' <b class="warn">민란 직전</b>' : f.recover > Sim.S.year ? ' <span class="muted small">회복기</span>' : '') + ' ' + bar(f.loyalty, 100, f.loyalty < 30 ? 'low' : '') + '</dd><dt>국고</dt><dd>' + num(f.treasury) + '</dd></dl>';
        h += '<div class="king"><div class="kname">' + k.name + '</div><div class="kmeta">' + k.age + '세 · 재위 ' + (S.year - k.since) + '년 · 성향 ' + Sim.TRAITS[k.trait] + '</div><div class="muted small">' + TRAIT_TX[k.trait] + '</div></div>';
        h += '<h4>정책 <span class="muted small">(눌러서 신의 뜻으로 바꾸기)</span></h4>' + ['tax', 'draft', 'stance', 'relief', 'farm'].map(key => '<div class="prow"><span>' + Sim.POL_NAME[key] + '</span><div class="seg2" role="group" aria-label="' + Sim.POL_NAME[key] + '">' + Sim.POLS[key].map((n, i) => '<button type="button" class="chip sm" data-pol="' + key + ':' + i + '" aria-pressed="' + (f.pol[key] === i) + '">' + n + '</button>').join('') + '</div></div>').join('');
        h += '<h4>체제</h4><p class="muted small" style="margin:0 0 6px">' + GOV[f.gov].desc + '</p><div class="govs" role="group" aria-label="정치체제 바꾸기">' + Object.keys(GOV).map(k2 => '<button class="chip sm" data-gov="' + k2 + '" aria-pressed="' + (f.gov === k2) + '">' + GOV[k2].name + '</button>').join('') + '</div>';
      } else {
        h += '<dt>호전성</dt><dd>' + Math.round(f.ag * 100) + ' ' + bar(f.ag, 1) + '</dd></dl><p class="muted small">여섯 곳 이상, 인구 380명을 넘기면 왕국을 세웁니다.</p>';
      }
      const w = names(f.war), tr = Object.keys(f.truce).filter(k3 => f.truce[k3] > S.year).map(k3 => S.facs.get(+k3)).filter(Boolean).map(x => '<span class="sw" style="background:' + x.color + '"></span>' + Sim.facName(x) + ' (~' + f.truce[x.id] + '년)');
      h += '<h4>외교</h4><p class="small" style="margin:0">전쟁: ' + (w.length ? w.join(' · ') : '<span class="muted">없음</span>') + '</p><p class="small" style="margin:2px 0 0">휴전: ' + (tr.length ? tr.join(' · ') : '<span class="muted">없음</span>') + '</p>';
      if (!f.bandit) { const own = f.traits || [];
        h += '<h4>나라 특성 <span class="muted small">눌러서 주거나 거두기 · 최대 ' + Sim.FT_MAX + '개</span></h4>' +
          (own.length ? '<div class="trlist" style="margin:0 0 6px">' + own.map(k => '<b>' + Sim.FTRAITS[k][0] + '</b> ' + Sim.FTRAITS[k][1]).join('<br>') + '</div>' : '<p class="muted small" style="margin:0 0 6px">이 나라 백성에게는 뚜렷한 기풍이 없다.</p>') +
          '<div class="trgrid" role="group" aria-label="나라 특성">' + Object.keys(Sim.FTRAITS).map(k => '<button type="button" class="chip sm" data-ftrait="' + k + '" title="' + Sim.FTRAITS[k][1] + '" aria-pressed="' + (own.indexOf(k) >= 0) + '">' + Sim.FTRAITS[k][0] + '</button>').join('') + '</div>'; }
      if (f.talents && f.talents.length) h += '<h4>인재</h4><ul class="past">' + f.talents.slice().reverse().map(t => '<li><b>' + t.name + '</b> <span class="muted">' + Sim.TALENT_TYPES[t.type] + ' · ' + t.born + '년 ' + t.home + ' 출신 · ' + (t.dead ? (t.cause || '세상을 떠남') : '활약 중 (효과 1.5배)') + '</span></li>').join('') + '</ul>';
      { const gs = (f.gens || []).filter(g => !g.dead).sort((a, b) => b.xp - a.xp).slice(0, 6); if (gs.length) h += '<h4>장군단</h4><ul class="past">' + gs.map(g => '<li><button type="button" class="fx" data-favg="' + f.id + ':' + encodeURIComponent(g.name) + '" aria-pressed="' + !!g.fav + '" title="즐겨찾기">' + (g.fav ? '★' : '☆') + '</button>' + g.title + ' <b>' + g.name + (g.genius ? ' ★인재' : '') + '</b> ' + gTags(g) + ' <span class="muted">' + (Sim.STYLES[g.style] ? Sim.STYLES[g.style][0] + ' · ' : '') + Math.round(g.xp) + '경험 · ' + (g.wins || 0) + '승' + (g.losses || 0) + '패' + (g.busy ? ' · 출정 중' : '') + '</span></li>').join('') + '</ul>'; }
      if (f.adms && f.adms.filter(g => !g.dead).length) h += '<h4>수군 장수</h4><ul class="past">' + f.adms.filter(g => !g.dead).sort((a, b) => b.xp - a.xp).slice(0, 5).map(g => '<li>' + g.title + ' <b>' + g.name + '</b> <span class="muted">' + Math.round(g.xp) + '경험 · 격침 ' + (g.sunk || 0) + '척 · 해전 승리 ' + (g.wins || 0) + '</span></li>').join('') + '</ul>';
      { const fs = S.ships.filter(x => x.fid === f.id); const yards = [...S.sets.values()].filter(o => o.fid === f.id && o.yard).length; if (fs.length || yards) h += '<h4>수군</h4><p class="small" style="margin:0">조선소 ' + yards + '곳 · 무역선 ' + fs.filter(x => x.type === 'trade').length + ' · 판옥선 ' + fs.filter(x => x.type === 'war').length + ' · 상륙선 ' + fs.filter(x => x.type === 'land').length + '</p>'; }
      { const act = S.ops.filter(o => o.fid === f.id), past = (S.opHist || []).filter(o => o.fid === f.id).slice(0, 4); const rec = f.opRec || { w: 0, l: 0 };
        if (act.length || past.length) h += '<h4>작전계획 <span class="muted small">(성공 ' + rec.w + ' · 실패 ' + rec.l + ')</span></h4><ul class="oplist">' + act.map(opLi).join('') + past.map(opLi).join('') + '</ul>'; }
      if ((f.kings && f.kings.length) || f.king) h += '<h4>역대 왕</h4><button type="button" class="chip" data-kings="' + f.id + '">왕조 연대기 보기 · ' + ((f.kings ? f.kings.length : 0) + (f.king ? 1 : 0)) + '대</button>';
      if (false && f.past && f.past.length) h += '<h4>역대 왕</h4><ul class="past">' + f.past.slice().reverse().map(p => '<li>' + p.name + ' <span class="muted">' + p.from + '~' + p.to + '년 · ' + Sim.TRAITS[p.trait] + '</span></li>').join('') + '</ul>';
      box.innerHTML = h;
    }
  }
  // log
  showNews(S);
  const key = st.tab + ':' + (st.tab === 'news' ? S.nidc + ':' + [...newsOn].join() : S.logSeq);
  if (logKey !== key) {
    logKey = key;
    $('log').innerHTML = st.tab === 'news'
      ? (S.news.filter(n => newsOn.has(catOf(n.k))).slice(-40).reverse().map(n => '<li class="nl k-' + n.k + '" data-nid="' + n.id + '"><span class="ntag">' + (NTAG[n.k] || '소식') + '</span> <time>' + n.yr + '년 ' + SEASONS[n.s] + '</time><h4>' + n.head.replace(/</g, '&lt;') + '</h4><div class="muted">' + n.body.replace(/</g, '&lt;') + '</div></li>').join('') || '<li class="muted">아직 전할 소식이 없습니다.</li>')
      : S.log.slice(0, 40).map(l => '<li class="k-' + l.kind + '"><time>' + l.y + '년 ' + SEASONS[l.s] + '</time>' + l.msg + '</li>').join('');
  }
  drawSpark(S);
  drawEcon(S, tt);
}
function setsOf(f) { return [...Sim.S.sets.values()].filter(o => o.fid === f.id); }
// ---------- 작전계획 표시 ----------
const OP_STAGE = { muster: '집결 중', assault: '총공격', regroup: '재정비 · 다음 목표 고르는 중', load: '승선·집결', cross: '바다 건너는 중', land: '상륙·교두보', sail: '항해 중' };
const OP_ROLE = { main: '본대', feint: '양동군 (이웃 고을을 쳐서 원군을 묶음)', cut: '별동대 (보급로 차단)' };
const OP_RES = { success: ['성공', 'ok'], fail: ['실패', 'bad'], cancel: ['중지', ''], void: ['목표 소멸', ''] };
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function opRow(op, a) {
  if (!op) return '';
  const lead = op.leadName ? ' · 총사령관 ' + esc(op.leadName) : '';
  return '<dt>작전</dt><dd><b>' + esc(op.name) + '</b> · ' + Sim.OP_KIND[op.kind] + ' · ' + (OP_STAGE[op.stage] || '') + (a && a.opRole ? '<br><span class="muted small">역할: ' + OP_ROLE[a.opRole] + lead + '</span>' : (lead ? '<br><span class="muted small">' + lead.slice(3) + '</span>' : '')) + (op.kind !== 'colony' ? '<br>승산 ' + Math.round(op.pNow * 100) + '% ' + bar(op.pNow, 1, op.pNow < 0.4 ? 'low' : '') + ' <span class="muted small">(계획 때 ' + Math.round(op.p * 100) + '%)</span>' : '') + '</dd>';
}
function opLi(op) {
  const S = Sim.S, f = S.facs.get(op.fid); const r = op.done ? (op.partial ? ['부분 성공', 'ok'] : OP_RES[op.res] || ['끝', '']) : null;
  const tgt = op.kind === 'colony' ? op.tname : (S.facs.get(op.tfid) ? S.facs.get(op.tfid).base + '의 ' : '') + op.tname;
  return '<li data-opx="' + op.tx.toFixed(1) + ',' + op.ty.toFixed(1) + '" data-opf="' + op.fid + '"><span class="opp ' + (r ? r[1] : '') + '">' + (r ? r[0] : (op.kind === 'colony' ? OP_STAGE[op.stage] : Math.round(op.pNow * 100) + '%')) + '</span>' + (f ? '<span class="sw" style="background:' + f.color + '"></span>' : '') + '<span class="opn">' + esc(op.name) + '</span> <span class="muted">' + Sim.OP_KIND[op.kind] + ' → ' + esc(tgt) + '</span><br><span class="muted small">' + (op.done ? op.yEnd + '년 · ' + esc(op.why || '') : (OP_STAGE[op.stage] || '') + (op.taken && op.taken.length ? ' · ' + op.taken.length + '곳 함락' : '') + ' · ' + (op.kind === 'colony' ? '개척민 ' + num(op.size) + '명' : (op.kind === 'amph' ? '상륙선 ' + op.n + '척' + (op.esc ? '·판옥선 ' + op.esc + '척' : '') : op.n + '개 군') + ' ' + num(op.size) + '명')) + '</span></li>';
}
function opListHTML(S) {
  const act = S.ops.slice().sort((p, q) => q.size - p.size).slice(0, 8), past = (S.opHist || []).slice(0, 6);
  if (!act.length && !past.length) return '<li class="muted" style="cursor:default">아직 세워진 작전이 없습니다. 전쟁 중인 연맹·왕국은 큰 성을 여러 군으로 협공하고, 조선소가 있는 나라는 상륙 작전과 개척 원정을 띄웁니다.</li>';
  return act.map(opLi).join('') + (past.length ? '<li class="muted small" style="cursor:default;border:0;padding-top:8px">지난 작전</li>' + past.map(opLi).join('') : '');
}
function logiUI(a) { return (0.7 + 0.4 * clamp(a.supply / 100, 0, 1)) * (0.55 + 0.45 * clamp((a.eq == null ? 100 : a.eq) / 100, 0.4, 1.5)); }
function vetHTML(a) {
  const lv = a.vet || 0, xp = a.axp || 0, nx = Sim.VET_XP[lv + 1];
  const stars = lv >= 6 ? '<span style="color:#e8b02a;font-size:16px">★</span>' : (lv ? '<span style="color:#9aa3ad">' + '★'.repeat(lv) + '</span>' : '');
  return stars + ' <b>' + Sim.VET_NAMES[lv] + '</b> · 경험 ' + Math.round(xp) + (nx ? '/' + nx + ' ' + bar(xp - Sim.VET_XP[lv], nx - Sim.VET_XP[lv]) : ' (최고)') + '<br><span class="muted small">공격 +' + Math.round((0.06 * lv + (lv >= 6 ? 0.06 : 0)) * 100) + '% · 피해 -' + Math.round((0.04 * lv + (lv >= 6 ? 0.04 : 0)) * 100) + '% · 사기 +' + 3 * lv + ' · 속도 +' + 2 * lv + '%</span>';
}
function gTags(g, full) {
  const ts = (g && g.traits) || []; if (!ts.length) return '';
  const tags = ts.map(k => { const T2 = Sim.GTRAITS[k]; return '<span class="tr' + (k === 'coward' ? ' bad' : ' g') + '" title="' + T2[1] + '">' + T2[0] + '</span>'; }).join('');
  if (!full) return tags;
  return '<div style="margin-top:4px">' + tags + '</div><div class="trlist">' + ts.map(k => '<b>' + Sim.GTRAITS[k][0] + '</b> ' + Sim.GTRAITS[k][1]).join('<br>') + '</div>';
}
function gtGrid(g) {
  const own = (g && g.traits) || [];
  return '<h4>장군 특성 <span class="muted small">눌러서 주거나 거두기 · 최대 ' + Sim.GT_MAX + '개</span></h4><div class="trgrid" role="group" aria-label="장군 특성">' +
    Object.keys(Sim.GTRAITS).map(k => '<button type="button" class="chip sm" data-gtrait="' + k + '" title="' + Sim.GTRAITS[k][1] + '" aria-pressed="' + (own.indexOf(k) >= 0) + '">' + Sim.GTRAITS[k][0] + '</button>').join('') + '</div>';
}
function fTags(f) { return (f.traits || []).map(k => '<span class="tr" title="' + Sim.FTRAITS[k][1] + '">' + Sim.FTRAITS[k][0] + '</span>').join('') || '<span class="muted">없음</span>'; }
function favBtn(g) { return '<button type="button" class="favb" data-favme aria-pressed="' + !!g.fav + '" title="즐겨찾기하면 지도에서 이 장군의 군대 위에 별이 뜹니다">' + (g.fav ? '★ 즐겨찾기 중' : '☆ 즐겨찾기') + '</button>'; }
function setFav(g, on) { g.fav = on; st.favs = st.favs.filter(x => x !== g); if (on) st.favs.push(g); toast(on ? '★ ' + g.name + ' 즐겨찾기 추가' : g.name + ' 즐겨찾기 해제'); }
function favWhere(g) {
  const S = Sim.S; const a = S.armies.find(x => x.cmd === g && x.state !== 'dead'); if (a) return { a };
  const sh = S.ships.find(x => x.army && x.army.cmd === g); if (sh) return { sh };
  return null;
}
function favList() {
  const S = Sim.S;
  if (!st.favs.length) return '<li class="muted small" style="padding:4px 0">장군의 ☆ 버튼을 누르면 여기에 모이고, 지도에서 그 군대 위에 금색 별이 뜹니다.</li>';
  return st.favs.map((g, i) => { const w = favWhere(g); const f = S.facs.get(g.fid != null ? g.fid : (w && w.a ? w.a.fid : -1));
    const stt = g.dead ? '<span style="color:var(--warn)">전사</span>' : w ? (w.a ? '출정 중 · ' + Math.round(w.a.size) + '명' : '배를 타고 바다 위') : '성에서 대기';
    return '<li><button type="button" class="fgo" data-favgo="' + i + '">' + (f ? '<span class="sw" style="background:' + f.color + '"></span>' : '') + '<b>' + (g.title || '') + ' ' + g.name + '</b> <span class="muted small">' + (f ? (f.bandit ? '도적' : f.base) + ' · ' : '') + stt + '</span></button><button type="button" class="fx" data-favx="' + i + '" aria-label="즐겨찾기 해제" title="즐겨찾기 해제">★</button></li>'; }).join('');
}
function genBox(g) {
  if (!g) return '';
  if (g.king) return '<div class="king"><div class="kname">' + g.name + favBtn(g) + '</div><div class="kmeta">왕이 몸소 군을 이끈다 · 군의 사기와 힘이 높다</div>' + gTags(g, true) + '</div>';
  const r = g.rank || 0, nx = Sim.GEN_XP[r + 1]; const STY = Sim.STYLES[g.style];
  return '<div class="king"><div class="kname">' + g.title + ' ' + g.name + favBtn(g) + '</div><div class="kmeta">경험 ' + Math.round(g.xp) + (nx ? ' / ' + nx + ' ' + bar(g.xp - Sim.GEN_XP[r], nx - Sim.GEN_XP[r]) : ' · 최고 계급') + ' · ' + (g.wins || 0) + '승 ' + (g.losses || 0) + '패</div>' +
    '<div class="kmeta">공격력 +' + Math.round((g.skill - 0.95) * 100) + '% · 사기 +' + r * 4 + ' · 군량 소모 -' + r * 6 + '%</div>' +
    (STY ? '<div class="muted small" style="margin-top:4px"><b>전법: ' + STY[0] + '</b> · ' + STY[1] + '</div>' : '') + gTags(g, true) + '</div>';
}
function kingsHTML(f) {
  const all = (f.kings || []).slice(); if (f.king) all.push(Object.assign({}, f.king, { from: f.king.since, to: null, now: true, deeds: f.king.deeds || [] }));
  if (!all.length) return '<p class="muted">아직 왕이 없습니다.</p>';
  return '<p class="muted small" style="margin:4px 0 0">' + Sim.facName(f) + ' · ' + all.length + '대 · 첫 왕 ' + all[0].from + '년 즉위</p>' + all.map((k, i) => {
    const yrs = (k.to == null ? Sim.S.year : k.to) - k.from;
    const stats = [k.conq ? '정복 ' + k.conq + '곳' : '', k.lost ? '잃은 곳 ' + k.lost : '', k.wins ? '큰 싸움 승리 ' + k.wins : '', k.led ? '친정 ' + k.led + '번' : '', k.peak ? '최대 인구 ' + Math.round(k.peak).toLocaleString('ko-KR') : '', k.peakN ? '최대 영토 ' + k.peakN + '곳' : ''].filter(Boolean).join(' · ');
    return '<div class="reign' + (k.now ? ' now' : '') + '"><div class="rh"><span class="rn">제' + (i + 1) + '대 ' + k.name + '</span><span class="muted small">' + k.from + '년 ~ ' + (k.to == null ? '재위 중' : k.to + '년') + ' · 재위 ' + yrs + '년' + (k.age ? ' · ' + (k.now ? '' : '향년 ') + k.age + '세' : '') + '</span></div>' +
      '<div class="muted small">성향 ' + (Sim.TRAITS[k.trait] || '') + (stats ? ' · ' + stats : '') + '</div>' +
      ((k.deeds && k.deeds.length) ? '<ul>' + k.deeds.map(d => '<li>' + d.replace(/</g, '&lt;') + '</li>').join('') + '</ul>' : '<p class="muted small" style="margin:6px 0 0">기록된 업적이 없다.</p>') +
      '<div class="cause">' + (k.now ? '<b style="color:var(--accent)">지금 왕위에 있다</b>' : '<b>최후</b> · ' + (k.cause || '')) + '</div></div>';
  }).join('');
}
function openKings(fid) { const f = Sim.S.facs.get(fid); if (!f) return; $('kings-title').textContent = f.base + ' 왕조 연대기'; $('kings-body').innerHTML = kingsHTML(f); $('kings').hidden = false; $('close-kings').focus(); }
function setHTML(el, h) { if (el._h !== h) { el.innerHTML = h; el._h = h; } }
const HT = id => ({ set innerHTML(h) { setHTML($(id), h); } });
function gsw(k) { const g = Sim.GOODS[k]; return '<span class="sw" style="background:' + g.col + ';outline:1px solid rgba(0,0,0,.25)"></span>'; }
let econAcc = 0;
function drawEcon(S, tt) {
  if (++econAcc % 4 !== 1) return;
  const fs = [...S.facs.values()].filter(f => f.gdp > 0).sort((a, b) => b.gdp - a.gdp).slice(0, 6); const top = fs.length ? fs[0].gdp : 1;
  const gv = S.goodVolLast || {}; const gl = Object.entries(gv).sort((a, b) => b[1] - a[1]).slice(0, 5);
  HT('econ').innerHTML = '<div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><b>' + num(tt.gdp) + '</b><span>천하 GDP(냥/년)</span></div><div><b>' + num(S.tradeLast || 0) + '</b><span>지난해 교역액</span></div><div><b>' + tt.caravans + '</b><span>길 위의 상단</span></div></div>' +
    (gl.length ? '<h4 style="margin-top:6px">많이 팔린 특산품</h4><div class="goods">' + gl.map(([k, v]) => '<span>' + gsw(k) + Sim.GOODS[k].name + ' <span class="muted">' + num(v) + '</span></span>').join('') + '</div>' : '<p class="muted small">상단이 첫 교역을 마치면 특산품 시세가 보입니다.</p>') +
    '<h4>나라별 GDP</h4>' + (fs.map(f => '<div class="erow"><span><span class="sw" style="background:' + f.color + '"></span>' + Sim.facName(f) + ' <span class="muted">1인당 ' + f.gdpPc.toFixed(1) + '</span></span><span style="font-variant-numeric:tabular-nums">' + num(f.gdp) + '</span>' + bar(f.gdp, top) + '</div>').join('') || '<p class="muted small">아직 없습니다.</p>') +
    '<p class="muted small" style="margin:8px 0 0">부유한 나라는 장비가 좋고, 용병을 사고, 돈으로 군량을 대며 작은 부족을 사들입니다. 굶는 마을도 재물이 있으면 곡식을 사 먹습니다.</p>';
}
function drawSpark(S) {
  const c = $('spark'), x = c.getContext('2d'); const w = c.width, h = c.height; x.clearRect(0, 0, w, h);
  const cs = getComputedStyle(document.documentElement); const acc = cs.getPropertyValue('--accent').trim() || '#2a8', line = cs.getPropertyValue('--line').trim() || '#ccc', mut = cs.getPropertyValue('--muted').trim() || '#888';
  const hs = S.hist; x.strokeStyle = line; x.lineWidth = 1; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(0, h * i / 4); x.lineTo(w, h * i / 4); x.stroke(); }
  if (hs.length < 2) { x.fillStyle = mut; x.font = '12px "Noto Sans KR",sans-serif'; x.fillText('기록을 모으는 중', 8, h / 2); return; }
  const gold = cs.getPropertyValue('--gold').trim() || '#c90';
  if (hs.some(p => p.gdp)) { const mg = Math.max(10, ...hs.map(p => p.gdp || 0)) * 1.1; x.beginPath(); hs.forEach((p, i) => { const X = i / (hs.length - 1) * (w - 6) + 3, Y = h - 4 - (p.gdp || 0) / mg * (h - 12); if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); x.strokeStyle = gold; x.lineWidth = 1.5; x.setLineDash([4, 3]); x.stroke(); x.setLineDash([]); }
  const mx = Math.max(10, ...hs.map(p => p.pop)) * 1.1; x.beginPath();
  hs.forEach((p, i) => { const X = i / (hs.length - 1) * (w - 6) + 3, Y = h - 4 - p.pop / mx * (h - 12); if (i) x.lineTo(X, Y); else x.moveTo(X, Y); });
  x.strokeStyle = acc; x.lineWidth = 2; x.stroke(); const lp = hs[hs.length - 1]; x.fillStyle = acc; x.beginPath(); x.arc(w - 3, h - 4 - lp.pop / mx * (h - 12), 3, 0, 7); x.fill();
}

// ---------- interaction ----------
function toast(msg) { const t = $('toast'); t.textContent = josa(msg); t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 1800); }
function mapPos(e) { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) - view.x) / view.s / K, y: ((e.clientY - r.top) - view.y) / view.s / K }; }
function apply(p, first) {
  const S = Sim.S; const T = Sim.T;
  const now = performance.now(); if (!first && now - st.lastApply < 140) return; st.lastApply = now;
  const cx = Math.floor(p.x), cy = Math.floor(p.y);
  if (st.tool === 'summon') { const n = Sim.summon(p.x, p.y, first ? 8 : 3); if (!n && first) toast('이곳에는 사람을 내릴 수 없습니다. 뭍을 고르세요.'); else if (first) Sim.S.logSeq++, S.log.unshift({ y: S.year, s: S.season, msg: '신이 인간 ' + n + '명을 내려보냈다.', kind: 'info' }); }
  else if (st.tool === 'smite') { const k = Sim.smite(p.x, p.y, st.radius); if (first) { S.log.unshift({ y: S.year, s: S.season, msg: '신이 천벌을 내려 ' + num(k) + '명이 스러졌다.', kind: 'bad' }); S.logSeq++; } }
  else if (st.tool === 'bless') { Sim.addZone(p.x, p.y, st.radius, 'bless', 8); if (first) toast('이 땅에 풍년의 기운이 깃듭니다. 2년간 지속'); }
  else if (st.tool === 'curse') { Sim.addZone(p.x, p.y, st.radius, 'curse', 8); if (first) toast('이 땅에 가뭄이 듭니다. 2년간 지속'); }
  else if (st.tool === 'beast') { if (first) { const r = Sim.summonBeast(st.beast, p.x, p.y); if (r.err) toast(r.err); else { toast(Sim.BEASTS[st.beast].name + '을(를) 풀어 놓았습니다.'); st.sel = { type: 'beast', id: r.b.id }; updatePanel(); } } }
  else if (st.tool === 'plague') { Sim.addZone(p.x, p.y, st.radius, 'plague', 6); if (first) toast('이 땅에 역병이 번집니다.'); }
  else if (st.tool === 'oracle') { if (first) oracleAt(p); }
}
// 신탁: 다른 나라 고을을 누르면 '얻어라', 빈 땅을 누르면 '개척하라'. 적국 화친은 세력 창에서 내린다.
function oracleWhat(O) { return O.kind === 'take' ? O.tname + '을(를) 얻어라' : O.kind === 'colony' ? O.tname + '을(를) 개척하라' : O.tname + '와(과) 화친하라'; }
function oracleAt(p) {
  const S = Sim.S; if (!myFac()) { toast('먼저 세력 정보에서 ☆ 내 나라로 정하기를 눌러 주세요.'); return; }
  let best = null, bd = 2.6; for (const s of S.sets.values()) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = s; } }
  const r = best ? Sim.setOracle('take', best.id) : Sim.setOracle('colony', p.x, p.y);
  if (r.err) { toast(r.err); return; }
  toast('神 신탁: ' + oracleWhat(r.O) + ' (' + Sim.ORACLE_YEARS + '년 안에)');
  updateMy(); updatePanel();
}
function oracleBox(f) {
  const S = Sim.S, me = myFac(); if (!me || f.bandit) return '';
  const O = S.oracle && S.oracle.fid === me.id ? S.oracle : null;
  if (f.id !== me.id) {
    if (!me.war[f.id]) return '';
    const on = !!(O && O.kind === 'peace' && O.tfid === f.id);
    return '<button type="button" class="chip mybtn" data-orpeace="' + f.id + '" aria-pressed="' + on + '">' + (on ? '神 화친 신탁을 내렸음' : '神 이 나라와 화친하라 (신탁)') + '</button>';
  }
  const R = S.oracleRec || { ok: 0, fail: 0 }, H = (S.oracleHist || []).filter(x => x.fid === me.id).slice(0, 3);
  const RES = { ok: '이룸', fail: '못 이룸', void: '거둠' };
  let h = '<div class="oracle"><span class="oh">神 신탁</span>';
  if (O) { const left = Sim.oracleLeft(O); h += josa(oracleWhat(O)) + ' · <b>' + (left > 0 ? left + '년 남음' : '올해까지') + '</b> <button type="button" class="chip sm" data-orx="1">거두기</button>'; }
  else h += '<span class="muted small">神 도구로 다른 나라 고을을 누르면 "얻어라", 빈 땅을 누르면 "개척하라". 적국은 그 나라 세력 창에서 "화친하라".</span>';
  h += '<div class="muted small">이룸 ' + R.ok + ' · 못 이룸 ' + R.fail + '</div>';
  if (H.length) h += '<ul class="muted small">' + H.map(x => '<li>' + x.y + '년 ' + josa(x.tname + ' ' + Sim.ORACLE_KIND[x.kind]) + ' · ' + RES[x.res] + '</li>').join('') + '</ul>';
  return h + '</div>';
}
function wallAt(p, R) {
  const S = Sim.S; let best = null, bd = R;
  for (let y = Math.floor(p.y - R); y <= Math.floor(p.y + R); y++) for (let x = Math.floor(p.x - R); x <= Math.floor(p.x + R); x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x; if (S.wallG[i] < 0) continue;
    const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y); if (d < bd) { bd = d; best = { gid: S.wallG[i], sid: S.wallSeg[i] }; }
  }
  return best;
}
function selectAt(p) {
  const S = Sim.S; let best = null, bd = 3.2;
  let ba = null, bad = 2.6; for (const a of S.armies) { const d = Math.hypot(a.x - p.x, a.y - p.y); if (d < bad) { bad = d; ba = a; } }
  let bst = null, bstd = 1.6; for (const sl of (S.steles || [])) { const d = Math.hypot(sl.x - p.x, sl.y - 0.6 - p.y); if (d < bstd) { bstd = d; bst = sl; } }
  if (bst) { st.sel = { type: 'stele', id: bst.id }; updatePanel(); mobileTab('sel'); return; }
  let bs = null, bsd = 2.6; for (const sh of S.ships) { const d = Math.hypot(sh.x - p.x, sh.y - p.y); if (d < bsd) { bsd = d; bs = sh; } }
  if (bs) { st.sel = { type: 'ship', id: bs.id }; updatePanel(); mobileTab('sel'); return; }
  let bb = null, bbd = 2.4; for (const b of S.beasts) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < bbd) { bbd = d; bb = b; } }
  if (bb) { st.sel = { type: 'beast', id: bb.id }; updatePanel(); return; }
  if (ba) { st.sel = { type: 'army', id: ba.id }; updatePanel(); return; }
  const wNear = wallAt(p, 0.9);
  if (wNear) { st.sel = { type: 'wall', gid: wNear.gid, sid: wNear.sid }; updatePanel(); return; }
  for (const s of S.sets.values()) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = s; } }
  const wFar = best ? null : wallAt(p, 1.8);
  if (wFar) st.sel = { type: 'wall', gid: wFar.gid, sid: wFar.sid };
  else if (best) { st.sel = { type: 'set', id: best.id }; }
  else { const i = Math.floor(p.y) * W + Math.floor(p.x); const o = S.owner[i]; st.sel = o >= 0 ? { type: 'fac', id: o } : null; }
  updatePanel();
}
const ptrs = new Map(); let drag = null, pinch = null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * 0.0016)); }, { passive: false });
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; st.down = false; st.wallStart = null; return; }
  const p = mapPos(e); st.hover = p;
  if (e.button === 1 || e.button === 2 || st.tool === 'select') drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false, p, btn: e.button };
  else if (st.tool === 'wall') { st.down = true; st.wallStart = p; }
  else { st.down = true; apply(p, true); }
});
cv.addEventListener('pointermove', e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); const r = cv.getBoundingClientRect(); if (pinch.d > 0) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / pinch.d); pinch.d = d; return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) > 5) { drag.moved = true; cv.style.cursor = 'grabbing'; } if (drag.moved) { view.x = drag.vx + dx; view.y = drag.vy + dy; clampView(); } return; }
  const p = mapPos(e); st.hover = p; if (st.down && st.tool !== 'select') apply(p, false);
});
function endPtr(e) {
  if (drag && !drag.moved && drag.btn === 0 && st.tool === 'select') { selectAt(drag.p); if (st.sel) mobileTab('sel'); }
  if (st.tool === 'wall' && st.wallStart && e.type === 'pointerup') {
    const a = st.wallStart, b = mapPos(e); st.wallStart = null;
    if (Math.hypot(b.x - a.x, b.y - a.y) < 2) toast('땅 위에서 끌어 성벽의 길이를 정하세요.');
    else { const r = Sim.godWall(a.x, a.y, b.x, b.y); if (r.err) toast(r.err); else { toast(r.f.base + '에 ' + r.g.name + '이(가) 섰습니다.'); st.sel = { type: 'wall', gid: r.g.id, sid: r.g.segs[0] }; updatePanel(); } }
  }
  if (e.type !== 'pointerup') st.wallStart = null;
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; drag = null; st.down = false; cv.style.cursor = st.tool === 'select' ? 'pointer' : 'crosshair';
}
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('pointerleave', () => { if (!st.down && !drag) st.hover = null; });
// 상황판 서랍 접기·펴기 (넓은 화면). 접은 상태는 다음 방문에도 기억한다.
function setDrawer(open) { document.documentElement.classList.toggle('drawer-off', !open); try { localStorage.setItem('wbx-drawer', open ? '1' : '0'); } catch (e) {} }
try { if (localStorage.getItem('wbx-drawer') === '0') document.documentElement.classList.add('drawer-off'); } catch (e) {}
$('zdraw').addEventListener('click', () => setDrawer(document.documentElement.classList.contains('drawer-off')));
// 지도만 전체 화면: 브라우저 전체 화면을 쓰고, 안 되면(아이폰 사파리 등) 화면을 가득 채우는 방식으로 대신한다
function isFullMap() { return document.fullscreenElement === vp || document.documentElement.classList.contains('fullmap'); }
function toggleFullMap() {
  if (document.fullscreenElement) { document.exitFullscreen(); return; }
  if (document.documentElement.classList.contains('fullmap')) { document.documentElement.classList.remove('fullmap'); return; }
  const pseudo = () => document.documentElement.classList.add('fullmap');
  if (vp.requestFullscreen) vp.requestFullscreen().catch(pseudo); else pseudo();
}
$('zfull').addEventListener('click', toggleFullMap);
window.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFullMap(); }
  else if (e.key === 'Escape' && document.documentElement.classList.contains('fullmap')) document.documentElement.classList.remove('fullmap');
  else if (/^[1-7]$/.test(e.key)) { const sp = [0, 1, 2, 4, 8, 16, 32][+e.key - 1]; const b = document.querySelector('[data-speed="' + sp + '"]'); if (b) b.click(); }
});
$('zin').addEventListener('click', () => zoomAt(view.cw / 2, view.ch / 2, 1.4));
$('zout').addEventListener('click', () => zoomAt(view.cw / 2, view.ch / 2, 1 / 1.4));
$('zfit').addEventListener('click', wholeView);
// 지도 보기 바꾸기: 단추를 누르면 보기 목록이 열린다. V 키로 차례로 바꾼다.
$('zmode').addEventListener('click', e => { e.stopPropagation(); const m = $('mapmodes'); m.hidden = !m.hidden; $('zmode').setAttribute('aria-expanded', String(!m.hidden)); });
$('mapmodes').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; setMapMode(b.dataset.mode); $('mapmodes').hidden = true; $('zmode').setAttribute('aria-expanded', 'false'); });
document.addEventListener('pointerdown', e => { const m = $('mapmodes'); if (!m.hidden && !e.target.closest('#mapmodes, #zmode')) { m.hidden = true; $('zmode').setAttribute('aria-expanded', 'false'); } });
window.addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'v' || e.key === 'V') { const ks = Object.keys(MAP_MODES); setMapMode(ks[(ks.indexOf(mapMode) + 1) % ks.length]); } });
updateMapModeUI();
if (window.ResizeObserver) new ResizeObserver(resize).observe(vp); window.addEventListener('resize', resize);

function setTool(t) {
  st.tool = t; document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t ? 'true' : 'false'));
  cv.style.cursor = t === 'select' ? 'pointer' : 'crosshair';
  $('radius-row').hidden = (t === 'select' || t === 'summon' || t === 'wall' || t === 'beast' || t === 'oracle'); $('beast-row').hidden = t !== 'beast'; if (IS_MOBILE) requestAnimationFrame(fitMap);
  const tips = { select: '마을·성·군대를 눌러 살펴봅니다.', summon: '뭍을 누르거나 끌어 사람을 내립니다. 다섯이 모이면 부족이 됩니다.', smite: '범위 안의 사람·마을·군대를 쓸어버립니다.', bless: '범위 안 농사가 1.5배 풍년이 됩니다.', curse: '범위 안에 가뭄이 듭니다.', plague: '범위 안 인구가 철마다 줄어듭니다.', beast: '고른 요괴를 누른 곳에 풉니다. 천벌로 없앨 수 있습니다.', wall: '나라 땅에서 시작해 끌면 성벽이 섭니다.', oracle: '내 나라에 신탁을 내립니다. 다른 나라 고을을 누르면 얻어라, 빈 땅을 누르면 개척하라. ' + Sim.ORACLE_YEARS + '년 안에 이루면 민심이 오릅니다.' };
  showTip(tips[t]);
}
document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => { st.speed = +b.dataset.speed; document.querySelectorAll('[data-speed]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); }));
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { Sim.setMode(b.dataset.mode); updatePanel(); }));
document.querySelectorAll('[data-beast]').forEach(b => b.addEventListener('click', () => { st.beast = b.dataset.beast; document.querySelectorAll('[data-beast]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); showTip(Sim.BEASTS[st.beast].name + ': ' + Sim.BEASTS[st.beast].desc); }));
$('radius').addEventListener('input', e => { st.radius = +e.target.value; $('radius-val').textContent = st.radius; });
$('fav-list').addEventListener('click', e => {
  const x = e.target.closest('[data-favx]'); if (x) { const g = st.favs[+x.dataset.favx]; if (g) setFav(g, false); updatePanel(); return; }
  const b = e.target.closest('[data-favgo]'); if (!b) return; const g = st.favs[+b.dataset.favgo]; if (!g) return;
  const w = favWhere(g);
  if (w && w.a) { st.sel = { type: 'army', id: w.a.id }; focusAt(w.a.x, w.a.y); }
  else if (w && w.sh) { st.sel = { type: 'ship', id: w.sh.id }; focusAt(w.sh.x, w.sh.y); }
  else { const f = Sim.S.facs.get(g.fid); if (f && !g.dead) { st.sel = { type: 'fac', id: f.id }; const c = Sim.S.sets.get(f.capital) || [...Sim.S.sets.values()].find(s => s.fid === f.id); if (c) focusAt(c.x, c.y); } else { toast(g.dead ? g.name + '은(는) 이미 전사했습니다.' : '지금은 찾을 수 없습니다.'); return; } }
  updatePanel(); if (IS_MOBILE) mobileTab('sel');
});
function opClick(e) { const li = e.target.closest('[data-opx]'); if (!li) return; const [x, y] = li.dataset.opx.split(',').map(Number); st.sel = { type: 'fac', id: +li.dataset.opf }; focusAt(x, y); updatePanel(); if (IS_MOBILE) mobileTab('sel'); }
$('op-list').addEventListener('click', opClick); $('sel-body').addEventListener('click', opClick);
$('fac-list').addEventListener('click', e => { const b = e.target.closest('[data-fid]'); if (!b) return; st.sel = { type: 'fac', id: +b.dataset.fid }; updatePanel(); if (IS_MOBILE) mobileTab('sel'); });
$('sel-body').addEventListener('pointerdown', e => {
  const kb = e.target.closest('[data-kings]'); if (kb) { openKings(+kb.dataset.kings); return; }
  const mb = e.target.closest('[data-my]'); if (mb) { setMy(+mb.dataset.my); return; }
  const orx = e.target.closest('[data-orx]'); if (orx) { if (Sim.clearOracle()) toast('신탁을 거두었습니다.'); updateMy(); updatePanel(); return; }
  const orp = e.target.closest('[data-orpeace]'); if (orp) { const r = Sim.setOracle('peace', +orp.dataset.orpeace); toast(r.err || '神 신탁: ' + oracleWhat(r.O) + ' (' + Sim.ORACLE_YEARS + '년 안에)'); updateMy(); updatePanel(); return; }
  if (st.sel && st.sel.type === 'wall') { const wb = e.target.closest('[data-wall]'); if (!wb) return; if (wb.dataset.wall === 'seg') Sim.godDismantle('seg', st.sel.sid); else Sim.godDismantle('all', st.sel.gid); updatePanel(); return; }
  const fm = e.target.closest('[data-favme]'); if (fm && st.sel && st.sel.type === 'army') { const a = Sim.S.armies.find(x => x.id === st.sel.id); if (a && a.cmd) setFav(a.cmd, !a.cmd.fav); updatePanel(); return; }
  const fg = e.target.closest('[data-favg]'); if (fg) { const [fid, nm] = fg.dataset.favg.split(':'); const F = Sim.S.facs.get(+fid); const g = F && (F.gens || []).find(x => x.name === decodeURIComponent(nm) && !x.dead); if (g) setFav(g, !g.fav); updatePanel(); return; }
  const gtb = e.target.closest('[data-gtrait]'); if (gtb && st.sel && st.sel.type === 'army') { const r = Sim.toggleGTrait(st.sel.id, gtb.dataset.gtrait); if (r.err) toast(r.err); updatePanel(); return; }
  if (!st.sel || st.sel.type !== 'fac') return;
  const tb = e.target.closest('[data-ftrait]'); if (tb) { const r = Sim.toggleTrait(st.sel.id, tb.dataset.ftrait); if (r.err) toast(r.err); updatePanel(); return; }
  const pb = e.target.closest('[data-pol]'); if (pb) { const [k, v] = pb.dataset.pol.split(':'); Sim.setPolicy(st.sel.id, k, +v); updatePanel(); return; }
  const b = e.target.closest('[data-gov]'); if (b) { Sim.setGov(st.sel.id, b.dataset.gov); updatePanel(); }
});
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { st.tab = b.dataset.tab; document.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); logKey = ''; updatePanel(); }));
renderCats();
$('news-cats').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; const c = b.dataset.cat; if (newsOn.has(c)) newsOn.delete(c); else newsOn.add(c); try { localStorage.setItem('wbx-news-cats', JSON.stringify([...newsOn])); } catch (er) {} renderCats(); logKey = ''; updatePanel(); });
document.querySelectorAll('#mtabs [data-mt]').forEach(b => b.addEventListener('click', () => mobileTab(b.dataset.mt, true)));
$('sheet-x').addEventListener('click', () => setSheet(false));
$('log').addEventListener('click', e => { const li = e.target.closest('[data-nid]'); if (!li) return; const n = Sim.S.news.find(x => x.id === +li.dataset.nid); if (n) focusAt(n.x, n.y); });
function readSeed() { const v = String($('seed').value || '').trim(); if (/^\d+$/.test(v)) return Number(v) % 1000000000; let h = 0; for (const ch of v) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0; return v ? h % 1000000000 : Math.floor(Math.random() * 1000000000); }
function newWorld(preset, trial) { st.sel = null; const ws = readSeed(); trialSeen = 0; $('seed').value = ws; simAcc = 0; Sim.init(st.seed, preset, ws); st.preset = preset; try { history.replaceState(null, '', '#seed=' + ws + (preset === 'empty' ? '&empty' : '')); } catch (e) {} terrVerDrawn = -1; logSeqShown = -1; newsShown = 0; logKey = ''; $('news').innerHTML = ''; if (trial) startTrialUI(trial); updatePanel(); updateMy(); updateTrial(); crisisHide(); updateCrisis(); }
$('new-tribes').addEventListener('click', () => newWorld('tribes'));
$('new-empty').addEventListener('click', () => { newWorld('empty'); setTool('summon'); });
window.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (e.code === 'Space') { e.preventDefault(); const b = document.querySelector('[data-speed="' + (st.speed === 0 ? 1 : 0) + '"]'); b.click(); } });

$('seed-rand').addEventListener('click', () => { $('seed').value = Math.floor(Math.random() * 1000000000); toast('새 씨앗을 뽑았습니다. 시작 단추를 누르면 이 씨앗의 세계가 열립니다.'); });
$('seed-copy').addEventListener('click', () => { const v = String(Sim.getSeed()); const done = () => toast('씨앗 ' + v + ' 을(를) 복사했습니다. 같은 씨앗을 넣고 시작하면 같은 세계가 됩니다.'); try { navigator.clipboard.writeText(v).then(done, () => toast('씨앗: ' + v)); } catch (e) { toast('씨앗: ' + v); } });
$('seed').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); newWorld(st.preset || 'tribes'); } });
// ---------- 저장·불러오기 ----------
// 세계는 브라우저 저장소(IndexedDB)에 넣는다. 자동 저장 칸 하나와 직접 쓰는 칸 셋이 있다.
const SLOTS = [['auto', '자동 저장'], ['s1', '저장 1'], ['s2', '저장 2'], ['s3', '저장 3']];
let saving = false, autoOn = true, lastAuto = performance.now();
try { autoOn = localStorage.getItem('kwb-autosave') !== '0'; } catch (e) {}
// 지도 크기 표시: 지도가 넓어지기 전(예전 판)의 저장은 이어 갈 수 없다
const MAPKEY = Sim.W + 'x' + Sim.H, oldMap = m => !!m && m.map !== MAPKEY && m.map !== Sim.W + 'x761'; // v3.0(812×761) 저장은 잘라서 이어 갈 수 있다
function worldMeta() {
  const S = Sim.S, t = Sim.totals(); let top = null;
  for (const f of S.facs.values()) if (!f.bandit && (!top || f.pop > top.pop)) top = f;
  return { year: S.year, season: S.season, seed: Sim.getSeed(), preset: st.preset || 'tribes', facs: t.facs, pop: Math.round(t.pop), sets: t.sets, top: top ? Sim.facName(top) : '', map: MAPKEY };
}
function metaText(m) {
  if (!m) return '';
  if (oldMap(m)) return '예전 판 지도의 저장이라 불러올 수 없습니다 (태초 ' + m.year + '년)';
  const d = new Date(m.t), two = n => String(n).padStart(2, '0');
  return '태초 ' + m.year + '년 ' + SEASONS[m.season] + ' · 세력 ' + m.facs + ' · 인구 ' + (m.pop || 0).toLocaleString('ko-KR') + (m.top ? ' · 으뜸 ' + m.top : '') + ' · ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + ' 저장';
}
async function saveTo(slot, quiet) {
  if (saving || !Sim.S) return false; saving = true;
  try { await KWSave.saveSlot(slot, Sim.exportState(), worldMeta()); if (slot !== 'auto') achSaved = true; if (!quiet) toast((SLOTS.find(x => x[0] === slot) || [, slot])[1] + '에 저장했습니다.'); return true; }
  catch (e) { if (!quiet) toast('저장하지 못했습니다: ' + (e && e.message || e)); console.warn('저장 실패', e); return false; }
  finally { saving = false; }
}
function afterLoad() {
  st.sel = null; simAcc = 0; const m = worldMeta(); st.preset = m.preset; $('seed').value = m.seed;
  try { history.replaceState(null, '', '#seed=' + m.seed + (m.preset === 'empty' ? '&empty' : '')); } catch (e) {}
  terrVerDrawn = -1; logSeqShown = -1; newsShown = 0; logKey = ''; $('news').innerHTML = ''; bgKey = ''; stKeyV = ''; updatePanel(); updateMy(); updateTrial(); crisisHide(); updateCrisis();
}
async function loadRec(rec, label) {
  try { const o = await KWSave.unpack(rec); Sim.importState(o); if (rec.meta && rec.meta.preset) st.preset = rec.meta.preset; afterLoad(); toast((label ? label + '을(를) ' : '세계를 ') + '불러왔습니다. 태초 ' + Sim.S.year + '년 ' + SEASONS[Sim.S.season]); return true; }
  catch (e) { toast('불러오지 못했습니다: ' + (e && e.message || e)); console.warn('불러오기 실패', e); return false; }
}
async function loadFrom(slot) { let rec; try { rec = await KWSave.get(slot); } catch (e) { toast('저장소를 열 수 없습니다.'); return false; } if (!rec) { toast('그 칸은 비어 있습니다.'); return false; } return loadRec(rec, (SLOTS.find(x => x[0] === slot) || [, slot])[1]); }
async function renderSlots() {
  let L = {}; try { L = await KWSave.list(); } catch (e) { $('slot-list').innerHTML = '<li class="muted">이 브라우저에서는 저장소를 쓸 수 없습니다 (사생활 보호 모드일 수 있습니다). 파일로 내려받기는 됩니다.</li>'; return; }
  $('slot-list').innerHTML = SLOTS.map(([k, name]) => { const r = L[k], m = r && r.meta;
    return '<li><div class="sl-info"><div class="sl-name">' + name + '</div><div class="sl-meta">' + (m ? metaText(m).replace(/</g, '&lt;') : '비어 있음') + '</div></div><div class="sl-btns">'
      + (k === 'auto' ? '' : '<button type="button" data-sv="' + k + '">' + (m ? '덮어쓰기' : '저장') + '</button>')
      + '<button type="button" class="primary" data-ld="' + k + '"' + (m && !oldMap(m) ? '' : ' disabled') + '>불러오기</button>'
      + (m ? '<button type="button" data-del="' + k + '" aria-label="' + name + ' 지우기">지우기</button>' : '') + '</div></li>'; }).join('');
  $('autosave').checked = autoOn;
}
// 저장 창을 여는 동안은 세계를 멈춘다 (예전엔 창을 연 채로 몇백 년이 흘러가 버렸다). 닫으면 원래 빠르기로 돌아간다.
// 멈춤 단추를 누른 것과 달리 자동 저장은 하지 않는다. 창이 열린 사이에 빠르기를 직접 바꿨으면 그대로 둔다.
let savesHeldSpeed = 0;
function showSpeed(v) { st.speed = v; document.querySelectorAll('[data-speed]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.speed === v ? 'true' : 'false')); }
function openSaves() { if (st.speed > 0) { savesHeldSpeed = st.speed; showSpeed(0); } $('saves').hidden = false; renderSlots(); $('close-saves').focus(); }
function closeSaves() { $('saves').hidden = true; if (savesHeldSpeed && st.speed === 0) showSpeed(savesHeldSpeed); savesHeldSpeed = 0; $('open-save').focus(); }
$('open-save').addEventListener('click', openSaves);
// 새 세계 칸 밖을 누르면 접는다
document.addEventListener('pointerdown', e => { if (document.documentElement.classList.contains('newbar-open') && !e.target.closest('#newpop, #new-toggle')) { document.documentElement.classList.remove('newbar-open'); $('new-toggle').setAttribute('aria-expanded', 'false'); requestAnimationFrame(fitMap); } });
$('new-toggle').addEventListener('click', () => { const on = document.documentElement.classList.toggle('newbar-open'); $('new-toggle').setAttribute('aria-expanded', on ? 'true' : 'false'); requestAnimationFrame(fitMap); });
// 새 세계를 연 뒤에는 휴대폰에서 메뉴를 다시 접는다
['new-tribes', 'new-empty', 'open-trial'].forEach(id => $(id).addEventListener('click', () => { document.documentElement.classList.remove('newbar-open'); requestAnimationFrame(fitMap); $('new-toggle').setAttribute('aria-expanded', 'false'); }));
$('close-saves').addEventListener('click', closeSaves);
$('saves').addEventListener('click', async e => {
  if (e.target === $('saves')) { closeSaves(); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.sv) { b.disabled = true; await saveTo(b.dataset.sv); renderSlots(); }
  else if (b.dataset.ld) { b.disabled = true; if (await loadFrom(b.dataset.ld)) closeSaves(); else b.disabled = false; }
  else if (b.dataset.del) { const k = b.dataset.del; if (b.dataset.sure) { try { await KWSave.del(k); } catch (er) {} renderSlots(); } else { b.dataset.sure = '1'; b.textContent = '정말 지우기'; } }
});
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('saves').hidden) closeSaves(); });
$('autosave').addEventListener('change', () => { autoOn = $('autosave').checked; try { localStorage.setItem('kwb-autosave', autoOn ? '1' : '0'); } catch (e) {} toast(autoOn ? '자동 저장을 켰습니다.' : '자동 저장을 껐습니다.'); });
$('save-export').addEventListener('click', async () => {
  try { const rec = await KWSave.pack(Sim.exportState(), worldMeta()); const a = document.createElement('a'); a.href = URL.createObjectURL(rec.data); a.download = '한반도월드박스-태초' + Sim.S.year + '년-씨앗' + Sim.getSeed() + '.kwb'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast('파일로 내려받았습니다.'); }
  catch (e) { toast('내려받지 못했습니다: ' + (e && e.message || e)); }
});
$('save-import-btn').addEventListener('click', () => $('save-import').click());
$('save-import').addEventListener('change', async () => { const f = $('save-import').files[0]; $('save-import').value = ''; if (!f) return; if (await loadRec({ data: f }, f.name.replace(/\.kwb$/, ''))) closeSaves(); });
// 자동 저장: 5분마다(세계가 흐르고 있을 때), 멈춤을 눌렀을 때, 창을 닫거나 다른 앱으로 넘어갈 때.
// 저장 한 번에 수십 ms가 들어 화면이 살짝 멈추므로 너무 자주 하지 않는다
const AUTO_MS = 300000; // 5분마다 (나갈 때·멈출 때도 저장한다)
setInterval(() => { if (autoOn && st.speed > 0 && Sim.S && Sim.S.year > 0 && performance.now() - lastAuto > AUTO_MS) { lastAuto = performance.now(); saveTo('auto', true); } }, 5000);
document.querySelectorAll('[data-speed="0"]').forEach(b => b.addEventListener('click', () => { if (autoOn && Sim.S && Sim.S.year > 0 && performance.now() - lastAuto > 3000) { lastAuto = performance.now(); saveTo('auto', true); } }));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && autoOn && Sim.S && Sim.S.year > 0) { lastAuto = performance.now(); saveTo('auto', true); } });
// 처음 열 때 자동 저장이 있으면 이어하기를 권한다
async function offerResume() {
  let rec; try { rec = await KWSave.get('auto'); } catch (e) { return; }
  if (!rec || !rec.meta || !(rec.meta.year > 0) || oldMap(rec.meta)) return;
  $('resume-msg').textContent = '지난 세계가 저장되어 있습니다 (태초 ' + rec.meta.year + '년 ' + SEASONS[rec.meta.season] + (rec.meta.top ? ', 으뜸 ' + rec.meta.top : '') + ').';
  $('resume').hidden = false;
  const hide = () => { $('resume').hidden = true; };
  $('resume-go').onclick = async () => { hide(); await loadRec(rec, '지난 세계'); };
  $('resume-x').onclick = hide;
  setTimeout(hide, 30000);
}
window.KWB = { saveTo, loadFrom, loadRec, renderSlots };
// 점검용 (tests/map.js): 영토 그림 상태, 놓인 나라 이름, 확대 배율 바꾸기, 조금씩 칠한 결과와 전체를 새로 칠한 결과 비교
window.KWB.map = {
  // 영토 칠하기에 한 프레임에서 가장 오래 걸린 시간 (보기 바꿀 때 끊김 점검), 그리고 지도 전체를 한 번에 새로 칠하는 시간
  terrStat: (reset) => { const r = { max: terrMaxMs, pending: !!terrQ }; if (reset) terrMaxMs = 0; return r; },
  fullPaintMs: () => { if (terrQ) terrPump(1e9); const t = performance.now(); terrVerDrawn = -1; renderTerritory(); bgKey = ''; return performance.now() - t; },
  // 지도가 화면을 덮는지: 지도 네 끝이 화면 밖(또는 끝)에 있는가
  cover: () => ({ s: view.s / view.fit, cover: view.cover / view.fit, l: view.x, t: view.y, r: view.x + CW * view.s - view.cw, b: view.y + CH * view.s - view.ch }),
  info: () => ({ F: terrF, w: terrCv ? terrCv.width : 0, h: terrCv ? terrCv.height : 0, names: lastNames.slice(), s: view.s / view.fit, mode: mapMode, drawn: terrModeDrawn }),
  mode: m => setMapMode(m),
  level: (m, id) => modeLevel(m, Sim.S, id),
  pixel: (x, y) => { const g = terrCv.getContext('2d'), F = terrF, d = g.getImageData(Math.floor((x + 0.5) * F), Math.floor((y + 0.5) * F), 1, 1).data; return [d[0], d[1], d[2], d[3]]; },
  zoom: (k, lon, lat) => { view.s = view.fit * k; const c = Sim.ll(lon == null ? 127.6 : lon, lat == null ? 37.2 : lat); view.x = view.cw / 2 - c[0] * K * view.s; view.y = view.ch / 2 - c[1] * K * view.s; clampView(); },
  terrCheck: () => { if (terrQ) terrPump(1e9); renderTerritory(); const g = terrCv.getContext('2d'), a = g.getImageData(0, 0, terrCv.width, terrCv.height).data; terrVerDrawn = -1; renderTerritory(); const b = g.getImageData(0, 0, terrCv.width, terrCv.height).data; let d = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) d++; bgKey = ''; return { diff: d, px: a.length / 4 }; }
};
// ---------- 내 나라 ----------
// 나라 하나를 '내 나라'로 정하면 지도 아래에 늘 보이고, 도성에 금빛 고리가 뜬다. 저장한 세계에도 함께 남는다.
function myFac() { const S = Sim.S; return S && S.myFid != null ? S.facs.get(S.myFid) : null; }
function setMy(fid) {
  const S = Sim.S, tr = S.trial;
  if (tr && !tr.res && tr.fid != null && S.facs.has(tr.fid) && fid !== tr.fid) { toast('신의 시험을 치르는 동안에는 내 나라를 바꿀 수 없습니다. 그만두려면 시험 창에서 그만두기를 누르세요.'); return; }
  if (tr && !tr.res && tr.fid != null && fid === tr.fid && S.myFid === fid) { toast('신의 시험을 치르는 나라라 내 나라를 해제할 수 없습니다.'); return; }
  if (S.oracle) Sim.clearOracle(true); // 신탁은 그 나라에 내린 것이라 내 나라를 바꾸면 거둔다
  if (fid == null || S.myFid === fid) { S.myFid = null; toast('내 나라를 해제했습니다.'); }
  else { S.myFid = fid; const f = S.facs.get(fid); toast('★ ' + Sim.facName(f) + '을(를) 내 나라로 정했습니다.'); }
  if (tr && !tr.res && tr.phase === 'pick') Sim.trialPoke();
  updateMy(); updatePanel(); updateTrial();
}
function updateMy() {
  const S = Sim.S, chip = $('mychip'); if (!S) return;
  if (S.myFid != null && !S.facs.has(S.myFid)) {
    // 내 나라가 무너졌다
    const name = S.myName || '내 나라'; S.myFid = null; S.myLost = (S.myLost || 0) + 1;
    toast(name + '이(가) 역사 속으로 사라졌습니다. 세력 탭에서 새 나라를 골라 보세요.');
  }
  const f = myFac();
  if (!f) { chip.hidden = true; return; }
  S.myName = Sim.facName(f);
  let rank = 1; for (const o of S.facs.values()) if (!o.bandit && (o.pop || 0) > (f.pop || 0)) rank++;
  chip.textContent = '★ 내 나라 · ' + S.myName + ' · 고을 ' + (f.n || 0) + ' · 인구 ' + num(f.pop || 0) + ' · ' + rank + '위' + (S.oracle && S.oracle.fid === f.id ? ' · 神 ' + S.oracle.tname + ' ' + Sim.oracleLeft(S.oracle) + '년' : '');
  chip.hidden = false;
}
$('mychip').addEventListener('click', () => { const f = myFac(); if (!f) return; st.sel = { type: 'fac', id: f.id }; const c = Sim.S.sets.get(f.capital) || [...Sim.S.sets.values()].find(s => s.fid === f.id); if (c) focusAt(c.x, c.y); updatePanel(); if (IS_MOBILE) mobileTab('sel'); });
function drawMy(t) {
  const f = myFac(); if (!f) return; const c = Sim.S.sets.get(f.capital); if (!c) return;
  const r = (16 + (t * 1.2 % 1) * 10) / Math.max(0.6, view.s), a = 1 - (t * 1.2 % 1);
  ctx.beginPath(); ctx.arc(c.x * K, c.y * K, r + 10, 0, 7); ctx.strokeStyle = 'rgba(255,210,63,' + (0.85 * a).toFixed(2) + ')'; ctx.lineWidth = 3 / Math.max(0.6, view.s); ctx.stroke();
}
// ---------- 신의 시험 ----------
// 과제는 세계(Sim.S.trial)에 들고, 저장하면 함께 남는다. 여기서는 고르기 창, 지도 위 진행 표시, 끝났을 때의 결과 창만 맡는다.
let trialSeen = 0, trialHeldSpeed = 0;
const TRIAL_ICON = { unify: '統', hold: '守', kings: '王' };
function trialStatus(tr) {
  const D = Sim.TRIALS[tr.kind], left = Sim.trialLeft(tr);
  if (tr.phase === 'pick') return '지도에서 나라를 골라 ☆ 내 나라로 정하면 시작합니다';
  if (tr.phase === 'wait') return '적에게 몰린 나라가 나오면 신이 맡깁니다';
  if (tr.kind === 'unify') return '본토 고을 ' + (tr.mine || 0) + '/' + (tr.tot || 0) + ' (' + Math.round((tr.prog || 0) * 100) + '%) · ' + left + '년 남음' + ((tr.tot || 0) < Sim.TRIAL_UNIFY_MIN ? ' · 본토 고을이 ' + Sim.TRIAL_UNIFY_MIN + '곳은 되어야 통일로 칩니다' : '');
  if (tr.kind === 'hold') return esc(tr.fname) + (tr.foeName ? ' (적 ' + esc(tr.foeName) + ')' : '') + ' · ' + (S_year() - tr.y0) + '/' + tr.years + '년 버팀 · ' + left + '년 남음';
  return '새 왕국 ' + (tr.k || 0) + '/' + Sim.TRIAL_KINGS + ' · 가장 많을 때 ' + (tr.kbest || 0) + ' · ' + left + '년 남음';
}
function S_year() { return Sim.S.year; }
function updateTrial() {
  const S = Sim.S, chip = $('trialchip'); if (!S) return; const tr = S.trial;
  if (!tr || tr.res) { chip.hidden = true; } else {
    chip.hidden = false; chip.innerHTML = '<b>' + TRIAL_ICON[tr.kind] + '</b> ' + Sim.TRIALS[tr.kind].name + ' · ' + trialStatus(tr);
    chip.style.setProperty('--p', Math.round((tr.prog || 0) * 100) + '%');
  }
  if (tr && (tr.res === 'ok' || tr.res === 'fail') && !tr.seen && trialSeen !== tr.id) { trialSeen = tr.id; tr.seen = true; showTrialResult(tr); }
  if (!$('trial').hidden) renderTrial();
}
function trialRecTx(kind) { const r = ((Sim.S.trialRec || {})[kind]) || {}; let a = []; try { const g = JSON.parse(localStorage.getItem('kwb-trial') || '{}')[kind]; if (g) a.push('이 기기에서 ' + (g.ok || 0) + '번 이룸' + (g.best != null ? ' · 가장 빨리 ' + g.best + '년' : '')); } catch (e) {} if (r.ok || r.fail) a.push('이 세계 ' + (r.ok || 0) + '승 ' + (r.fail || 0) + '패'); return a.join(' · '); }
function renderTrial() {
  const S = Sim.S, tr = S.trial, on = tr && !tr.res;
  $('trial-now').innerHTML = on ? '<div class="trial-now"><b>' + TRIAL_ICON[tr.kind] + ' 지금 치르는 시험 · ' + Sim.TRIALS[tr.kind].name + '</b><span>' + trialStatus(tr) + '</span><div class="tbar"><i style="width:' + Math.round((tr.prog || 0) * 100) + '%"></i></div><button type="button" class="chip" data-tquit>시험 그만두기</button></div>' : '';
  $('trial-list').innerHTML = Object.keys(Sim.TRIALS).map(k => { const D = Sim.TRIALS[k], rec = trialRecTx(k);
    return '<li><div class="tico" aria-hidden="true">' + TRIAL_ICON[k] + '</div><div class="tbody"><b>' + D.name + '</b><span>' + D.goal + ' · 기한 ' + D.years + '년</span>' + (rec ? '<span class="muted small">' + rec + '</span>' : '') + '<div class="tbtns"><button type="button" class="chip primary" data-tnew="' + k + '">새 세계에서 받기</button><button type="button" class="chip" data-tnow="' + k + '"' + (on ? ' disabled' : '') + '>이 세계에서 받기</button></div></div></li>'; }).join('');
}
function openTrial() { $('trial').hidden = false; renderTrial(); $('close-trial').focus(); }
function closeTrial() { $('trial').hidden = true; }
function startTrialUI(kind) {
  const r = Sim.startTrial(kind); if (r.err) { toast(r.err); return false; }
  const tr = r.tr;
  if (tr.phase === 'pick') toast('반도 통일 시험: 한반도 본토의 나라 하나를 눌러 ☆ 내 나라로 정하면 ' + tr.years + '년 시계가 갑니다.');
  else if (tr.phase === 'wait') toast('적에게 몰린 나라가 나오면 신이 맡깁니다. 조금 기다려 보세요.');
  else if (tr.fid != null) { const f = Sim.S.facs.get(tr.fid); toast('신의 시험 · ' + Sim.TRIALS[kind].name + ': ' + Sim.facName(f) + '을(를) 맡았습니다.'); const c = f && (Sim.S.sets.get(f.capital) || [...Sim.S.sets.values()].find(s => s.fid === f.id)); if (c) focusAt(c.x, c.y); }
  else toast('신의 시험 · ' + Sim.TRIALS[kind].name + ': ' + Sim.TRIALS[kind].goal + '.');
  updateMy(); updateTrial(); updatePanel(); return true;
}
$('open-trial').addEventListener('click', openTrial);
$('trialchip').addEventListener('click', openTrial);
$('close-trial').addEventListener('click', closeTrial);
$('trial').addEventListener('click', e => {
  if (e.target.id === 'trial') return closeTrial();
  if (e.target.closest('[data-tquit]')) { if (confirm('지금 치르는 시험을 그만둘까요? 기록에는 남지 않습니다.')) { Sim.quitTrial(); toast('시험을 그만두었습니다.'); updateTrial(); renderTrial(); } return; }
  const n = e.target.closest('[data-tnew]'); if (n) { closeTrial(); $('seed').value = Math.floor(Math.random() * 1000000000); newWorld('tribes', n.dataset.tnew); return; }
  const w = e.target.closest('[data-tnow]'); if (w && !w.disabled) { if (startTrialUI(w.dataset.tnow)) closeTrial(); }
});
window.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('trial').hidden) closeTrial(); else if (!$('trialres').hidden) closeTrialRes(); } });
function showTrialResult(tr) {
  const ok = tr.res === 'ok', D = Sim.TRIALS[tr.kind], S = Sim.S, f = tr.fid != null ? S.facs.get(tr.fid) : null;
  if (ok) { try { const G = JSON.parse(localStorage.getItem('kwb-trial') || '{}'); const g = G[tr.kind] || (G[tr.kind] = { ok: 0 }); g.ok++; const yrs = tr.y1 - tr.y0; if (g.best == null || yrs < g.best) g.best = yrs; localStorage.setItem('kwb-trial', JSON.stringify(G)); } catch (e) {} }
  $('tres-mark').textContent = ok ? TRIAL_ICON[tr.kind] : '敗'; $('tres-mark').className = 'tres-mark' + (ok ? ' win' : ' lose');
  $('tres-title').textContent = (ok ? '시험을 이루었습니다 · ' : '시험에 졌습니다 · ') + D.name;
  $('tres-why').textContent = tr.why;
  let kv = '<dt>걸린 세월</dt><dd>태초 ' + tr.y0 + '년 → ' + tr.y1 + '년 (' + (tr.y1 - tr.y0) + '년)</dd>';
  if (tr.fname) kv += '<dt>나라</dt><dd>' + esc(tr.fname) + (f ? ' · 고을 ' + (f.n || 0) + ' · 인구 ' + num(f.pop || 0) : ' · 지금은 없음') + '</dd>';
  if (tr.kind === 'unify') kv += '<dt>가장 멀리</dt><dd>본토 고을의 ' + Math.round((tr.best || 0) * 100) + '%</dd>';
  if (tr.kind === 'kings') kv += '<dt>왕국</dt><dd>가장 많을 때 ' + (tr.kbest || 0) + '개</dd>';
  const rec = trialRecTx(tr.kind); if (rec) kv += '<dt>기록</dt><dd>' + rec + '</dd>';
  $('tres-kv').innerHTML = kv; $('tres-again').dataset.kind = tr.kind;
  trialHeldSpeed = st.speed; if (st.speed) showSpeed(0);
  $('trialres').hidden = false; $('tres-ok').focus(); checkAch();
}
function closeTrialRes() { $('trialres').hidden = true; if (trialHeldSpeed && st.speed === 0) showSpeed(trialHeldSpeed); trialHeldSpeed = 0; }
$('tres-ok').addEventListener('click', closeTrialRes);
$('tres-again').addEventListener('click', () => { const k = $('tres-again').dataset.kind; $('trialres').hidden = true; $('seed').value = Math.floor(Math.random() * 1000000000); newWorld('tribes', k); if (trialHeldSpeed) showSpeed(trialHeldSpeed); trialHeldSpeed = 0; });
// ---------- 위기 때 신의 선택 ----------
// 위기는 세계(Sim.S.crisis)에 들고, 저장하면 함께 남는다. 여기서는 묻는 카드와 답한 뒤의 결과만 맡는다.
let crisisShown = 0, crisisHeldSpeed = 0, crisisOn = true;
try { crisisOn = localStorage.getItem('kwb-crisis') !== '0'; } catch (e) {}
Sim.setCrisisOn(crisisOn);
const CR_SEASON = ['봄', '여름', '가을', '겨울'];
function updateCrisis() {
  const S = Sim.S; if (!S) return; const c = S.crisis;
  if (!c) { if (!$('crisis').hidden && !$('cr-done').hidden) return; if (!$('crisis').hidden) crisisHide(); return; }
  if (crisisShown === c.id && !$('crisis').hidden) { crisisHelpBtn(); return; }
  if (crisisShown === c.id) return;
  crisisShown = c.id; showCrisis(c);
}
function crisisHelpBtn() {
  const b = document.querySelector('#cr-pick [data-cr="help"]'), left = Sim.crisisHelpLeft();
  b.disabled = left > 0; $('cr-help').textContent = left > 0 ? '신의 도움은 ' + left + '년 뒤에 다시 쓸 수 있습니다. (' + Sim.CRISIS_HELP_CD + '년에 한 번)' : Sim.CRISIS_KINDS[Sim.S.crisis ? Sim.S.crisis.kind : 'rebel'].help;
}
function showCrisis(c) {
  const K = Sim.CRISIS_KINDS[c.kind];
  $('cr-mark').textContent = K.icon; $('cr-title').textContent = (c.fname ? c.fname + ' · ' : '') + K.name + ' 위기';
  $('cr-when').textContent = '태초 ' + c.y + '년 ' + CR_SEASON[c.s] + ' · 내 나라';
  $('cr-text').textContent = Sim.crisisText(c) + ' 신은 어떻게 하시겠습니까?';
  $('cr-punish').textContent = K.punish; $('cr-watch').textContent = K.watch; crisisHelpBtn();
  $('cr-pick').hidden = false; $('cr-done').hidden = true; $('cr-note').hidden = false;
  if (!crisisHeldSpeed) crisisHeldSpeed = st.speed; if (st.speed) showSpeed(0);
  $('crisis').hidden = false;
  const first = document.querySelector('#cr-pick .cr-opt:not([disabled])'); if (first) first.focus();
  if (c.x != null) focusAt(c.x, c.yy);
}
function crisisHide() { $('crisis').hidden = true; crisisShown = 0; if (crisisHeldSpeed && st.speed === 0) showSpeed(crisisHeldSpeed); crisisHeldSpeed = 0; }
$('cr-pick').addEventListener('click', e => {
  const b = e.target.closest('[data-cr]'); if (!b || b.disabled) return;
  const r = Sim.crisisAnswer(b.dataset.cr); if (r.err) { toast(r.err); crisisHelpBtn(); return; }
  $('cr-res').textContent = r.msg; $('cr-pick').hidden = true; $('cr-note').hidden = true; $('cr-done').hidden = false; $('cr-ok').focus();
  try { const G = JSON.parse(localStorage.getItem('kwb-crisis-rec') || '{}'); G[r.choice] = (G[r.choice] || 0) + 1; localStorage.setItem('kwb-crisis-rec', JSON.stringify(G)); } catch (e) {}
  updatePanel(); updateMy(); checkAch();
});
$('cr-ok').addEventListener('click', () => { crisisHide(); updateCrisis(); });
$('crisison').checked = crisisOn;
$('crisison').addEventListener('change', () => { crisisOn = $('crisison').checked; try { localStorage.setItem('kwb-crisis', crisisOn ? '1' : '0'); } catch (e) {} Sim.setCrisisOn(crisisOn); if (!crisisOn) { crisisHide(); crisisShown = 0; } toast(crisisOn ? '내 나라에 위기가 닥치면 신에게 묻습니다.' : '위기 카드를 껐습니다. 세계는 스스로 흘러갑니다.'); });
function crisisRec() { let G = {}; try { G = JSON.parse(localStorage.getItem('kwb-crisis-rec') || '{}') || {}; } catch (e) {} return G; }
// 신탁의 목표에는 금빛 점선 고리와 神 글자가 뜬다
function drawOracle(t) {
  const S = Sim.S, O = S.oracle; if (!O || S.myFid !== O.fid) return;
  let x = O.x, y = O.y; if (O.kind === 'take') { const s = S.sets.get(O.tid); if (s) { x = s.x; y = s.y; } } else if (O.kind === 'peace') { const o = S.facs.get(O.tfid), c = o && S.sets.get(o.capital); if (c) { x = c.x; y = c.y; } }
  const z = Math.max(0.6, view.s), r = 18 / z, a = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.save(); ctx.setLineDash([5 / z, 4 / z]); ctx.lineDashOffset = -t * 12 / z;
  ctx.beginPath(); ctx.arc(x * K, y * K, r, 0, 7); ctx.strokeStyle = 'rgba(255,210,63,' + a.toFixed(2) + ')'; ctx.lineWidth = 2.5 / z; ctx.stroke(); ctx.setLineDash([]);
  ctx.font = 'bold ' + Math.round(14 / z) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineWidth = 3 / z; ctx.strokeStyle = 'rgba(40,25,0,0.85)'; ctx.strokeText('神', x * K, y * K - r - 2 / z); ctx.fillStyle = '#ffd23f'; ctx.fillText('神', x * K, y * K - r - 2 / z);
  ctx.restore();
}

// ---------- 역사: 연표·영토 변화·업적 ----------
let histTab = 'chron';
function openHist(tab) { $('hist').hidden = false; showHistTab(tab || histTab); $('close-hist').focus(); }
function closeHist() { $('hist').hidden = true; rpStop(); $('open-hist').focus(); }
function showHistTab(tab) {
  histTab = tab; document.querySelectorAll('[data-ht]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ht === tab ? 'true' : 'false'));
  document.querySelectorAll('[data-hp]').forEach(p => { p.hidden = p.dataset.hp !== tab; });
  if (tab === 'chron') renderChron(); else if (tab === 'replay') rpOpen(); else renderAch();
  if (tab !== 'replay') rpStop();
}
function renderChron() {
  const C = (Sim.S.chron || []).slice().reverse(); let y = null, h = '';
  for (const e of C) { if (e.yr !== y) { y = e.yr; h += '<li class="cy">태초 ' + y + '년</li>'; }
    h += '<li><button type="button"' + (e.x != null ? ' data-cx="' + e.x + ',' + e.y + '"' : '') + '><span class="ntag k-' + e.k + '">' + (NTAG[e.k] || '소식') + '</span><span>' + esc(e.head) + ' <span class="muted small">' + SEASONS[e.s] + '</span></span></button></li>'; }
  $('chron-list').innerHTML = h || '<li class="muted">아직 큰 일이 없었습니다. 세계를 조금 더 흘려 보내 보세요.</li>';
}
$('chron-list').addEventListener('click', e => { const b = e.target.closest('[data-cx]'); if (!b) return; const [x, y] = b.dataset.cx.split(',').map(Number); closeHist(); focusAt(x, y); });
// 영토 변화 다시보기
let rpTimer = null, rpLand = null, rpLandKey = '';
function rpLandImg(w, h) {
  // 땅·바다 바탕은 지형에서 한 번만 만든다
  const key = w + 'x' + h + ':' + (Sim.T && Sim.T.seed); if (rpLand && rpLandKey === key) return rpLand;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), F = Sim.SNAP_F, T = Sim.T;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const cx = Math.min(Sim.W - 1, x * F + (F >> 1)), cy = Math.min(Sim.H - 1, y * F + (F >> 1)), i = cy * Sim.W + cx, o = (y * w + x) * 4, land = T.walk[i] === 1 || (T.elev && T.elev[i] > 0 && !T.ocean[i]);
    if (land) { im.data[o] = 196; im.data[o + 1] = 188; im.data[o + 2] = 160; } else { im.data[o] = 22; im.data[o + 1] = 58; im.data[o + 2] = 82; } im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); rpLand = c; rpLandKey = key; return c;
}
function rpDraw(i) {
  const L = Sim.S.snaps || []; const sn = L[i]; const cv2 = $('replay'); if (!sn) return;
  const sc = 3; if (cv2.width !== sn.w * sc || cv2.height !== sn.h * sc) { cv2.width = sn.w * sc; cv2.height = sn.h * sc; }
  const g = cv2.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(rpLandImg(sn.w, sn.h), 0, 0, sn.w * sc, sn.h * sc);
  for (let k = 1; k < sn.pal.length; k++) { g.fillStyle = sn.pal[k]; g.globalAlpha = 0.78; g.beginPath(); for (let j = 0; j < sn.d.length; j++) if (sn.d[j] === k) g.rect((j % sn.w) * sc, ((j / sn.w) | 0) * sc, sc, sc); g.fill(); }
  g.globalAlpha = 1; g.font = '700 13px "Gowun Batang",serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,14,.85)'; g.fillStyle = '#fff3d0';
  for (const n of sn.names || []) { const x = n.x / Sim.SNAP_F * sc, y = n.y / Sim.SNAP_F * sc; g.strokeText(n.n, x, y); g.fillText(n.n, x, y); }
  $('rp-year').textContent = '태초 ' + sn.y + '년'; $('rp-pos').value = i;
}
function rpOpen() { const L = Sim.S.snaps || []; $('rp-pos').max = Math.max(0, L.length - 1); rpDraw(Math.max(0, L.length - 1)); }
function rpStop() { if (rpTimer) { clearInterval(rpTimer); rpTimer = null; } $('rp-play').textContent = '▶ 재생'; }
$('rp-play').addEventListener('click', () => {
  if (rpTimer) { rpStop(); return; } const L = Sim.S.snaps || []; if (L.length < 2) { toast('아직 기록이 적습니다. 세계를 조금 더 흘려 보내 보세요.'); return; }
  let i = +$('rp-pos').value; if (i >= L.length - 1) i = 0; $('rp-play').textContent = '⏸ 멈춤';
  rpTimer = setInterval(() => { i++; if (i >= L.length) { rpStop(); return; } rpDraw(i); }, Math.max(60, Math.min(250, 12000 / L.length)));
});
$('rp-pos').addEventListener('input', () => { rpStop(); rpDraw(+$('rp-pos').value); });
$('open-hist').addEventListener('click', () => openHist());
$('close-hist').addEventListener('click', closeHist);
$('hist').addEventListener('click', e => { if (e.target.id === 'hist') closeHist(); const b = e.target.closest('[data-ht]'); if (b) showHistTab(b.dataset.ht); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('hist').hidden) closeHist(); });

// 업적: 이 브라우저에 평생 쌓인다 (세계를 새로 열어도 남음)
const ACH = [
  ['league', '첫 연맹', '부족과 마을이 모여 연맹이 섰다', (S, t) => t.ranks[2] + t.ranks[3] > 0],
  ['kingdom', '첫 왕국', '왕을 세운 나라가 나타났다', (S, t) => t.ranks[3] > 0],
  ['century', '백 년의 역사', '세계가 100년을 넘겼다', S => S.year >= 100],
  ['three', '삼백 년의 역사', '세계가 300년을 넘겼다', S => S.year >= 300],
  ['sets500', '고을 오백', '고을이 500곳을 넘었다', (S, t) => t.sets >= 500],
  ['pop100k', '인구 십만', '온 세상 인구가 10만을 넘었다', (S, t) => t.pop >= 100000],
  ['naval', '바다의 싸움', '판옥선이 처음으로 배를 격침했다', S => S.news.some(n => n.k === 'naval')],
  ['colony', '바다 건너 개척', '개척 원정대가 바다 건너 고을을 세웠다', S => (S.chron || []).some(n => n.k === 'colony')],
  ['oracle1', '신의 뜻', '내 나라가 신탁을 처음으로 이루었다', S => ((S.oracleRec || {}).ok || 0) >= 1],
  ['oracle5', '천명', '내 나라가 신탁을 다섯 번 이루었다', S => ((S.oracleRec || {}).ok || 0) >= 5],
  ['han', '한강의 주인', '한강 유역을 손에 넣은 나라가 나왔다', S => (S.chron || []).some(n => n.k === 'han')],
  ['coup', '정변과 반란', '왕이 쫓겨나거나 반란이 일어났다', S => (S.chron || []).some(n => n.k === 'coup' || n.k === 'rebel')],
  ['absurd', '어이없는 죽음', '0.00001%의 황당한 죽음을 목격했다', S => (S.absurd || []).length > 0],
  ['hegemon', '천하의 패자', '한 나라가 온 세상 고을의 절반을 차지했다', (S, t) => { if (t.sets < 150) return false; for (const f of S.facs.values()) if (!f.bandit && (f.n || 0) >= t.sets * 0.5) return true; return false; }],
  ['wall', '장성', '장성이 세워졌다', S => S.walls && S.walls.size > 0],
  ['beast', '요괴 출현', '요괴가 세상에 나타났다', S => S.beasts.length > 0],
  ['my', '내 나라', '나라 하나를 내 나라로 정했다', S => S.myFid != null],
  ['mykingdom', '내 나라의 왕', '내 나라가 왕국이 되었다', S => { const f = S.myFid != null && S.facs.get(S.myFid); return !!(f && f.rank === 3); }],
  ['mytop', '으뜸가는 나라', '내 나라가 인구 1위가 되었다 (세력 5곳 이상일 때)', S => { const f = S.myFid != null && S.facs.get(S.myFid); if (!f) return false; let n = 0, top = true; for (const o of S.facs.values()) if (!o.bandit) { n++; if ((o.pop || 0) > (f.pop || 0)) top = false; } return top && n >= 5; }],
  ['myfall', '흥망성쇠', '내 나라가 무너지는 것을 지켜보았다', S => (S.myLost || 0) > 0],
  ['trial1', '첫 시험', '신의 시험을 하나 이루었다', () => trialGot().size > 0],
  ['trial_unify', '반도의 주인', '반도 통일 시험을 이루었다', () => trialGot().has('unify')],
  ['trial_hold', '끝까지 지킨 신', '기울어 가는 나라를 50년 지켜 냈다', () => trialGot().has('hold')],
  ['trial_kings', '열 왕의 시대', '요괴 없이 왕국 열 나라를 세웠다', () => trialGot().has('kings')],
  ['crisis1', '신의 응답', '내 나라의 위기에 처음으로 답했다', () => { const G = crisisRec(); return (G.help || 0) + (G.punish || 0) + (G.watch || 0) > 0; }],
  ['crisis_all', '세 갈래 길', '위기에 돕기·벌하기·두고 보기를 모두 골라 보았다', () => { const G = crisisRec(); return G.help > 0 && G.punish > 0 && G.watch > 0; }],
  ['saved', '역사를 기록하다', '세계를 직접 저장했다', () => achSaved],
  ['installed', '내 손 안의 세계', '앱으로 설치해서 열었다', () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !!window.Capacitor]
];
function trialGot() { const g = new Set(); try { const G = JSON.parse(localStorage.getItem('kwb-trial') || '{}'); for (const k in G) if (G[k].ok) g.add(k); } catch (e) {} const R = (Sim.S && Sim.S.trialRec) || {}; for (const k in R) if (R[k].ok) g.add(k); return g; }
let achGot = {}, achSaved = false; try { achGot = JSON.parse(localStorage.getItem('kwb-ach') || '{}') || {}; } catch (e) {}
function checkAch() {
  const S = Sim.S; if (!S) return; const t = Sim.totals(); let added = false;
  for (const [id, name, , test] of ACH) { if (achGot[id]) continue; let ok = false; try { ok = test(S, t); } catch (e) {} if (ok) { achGot[id] = { y: S.year, t: Date.now() }; added = true; toast('🏅 업적 달성: ' + name); } }
  if (added) { try { localStorage.setItem('kwb-ach', JSON.stringify(achGot)); } catch (e) {} if (!$('hist').hidden && histTab === 'ach') renderAch(); }
}
function renderAch() {
  const n = ACH.filter(a => achGot[a[0]]).length; $('ach-sum').textContent = ACH.length + '개 가운데 ' + n + '개를 이루었습니다. 이 브라우저에 계속 쌓입니다.';
  $('ach-list').innerHTML = ACH.map(([id, name, desc]) => { const g = achGot[id]; return '<li' + (g ? '' : ' class="lock"') + '><b>' + (g ? '🏅 ' : '🔒 ') + name + '</b><span>' + desc + (g ? ' · 태초 ' + g.y + '년에 달성' : '') + '</span></li>'; }).join('');
}
let achAcc = 0;
// ---------- 앱으로 설치 (인터넷 없이도 켜짐) ----------
// 서비스 워커가 게임 파일을 기기에 넣어 둔다. 크롬·엣지·삼성 인터넷은 '📲 설치' 단추가 뜨고, 아이폰은 공유 → 홈 화면에 추가.
let installEvt = window.__bip || null;
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(e => console.warn('서비스 워커 등록 실패', e)); });
}
const IS_DESK = /Electron\//.test(navigator.userAgent); // 컴퓨터용 앱(Electron) 안
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !!window.Capacitor || IS_DESK; // Capacitor = 안드로이드 APK 안
if (isStandalone()) $('install-app').hidden = true; // 이미 앱으로 열었으면 단추가 필요 없다
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; window.__bip = e; });
window.addEventListener('appinstalled', () => { installEvt = null; $('install-app').hidden = true; $('inst').hidden = true; toast('설치했습니다. 이제 인터넷 없이도 켤 수 있습니다.'); });
// 브라우저가 바로 설치 창을 띄울 수 있으면 띄우고, 아니면 이 기기·브라우저에 맞는 설치 방법을 보여 준다
const APK_URL = 'https://github.com/jkoe16/gmae1234/releases/download/android/korea-worldbox.apk';
const EXE_URL = 'https://github.com/jkoe16/gmae1234/releases/download/windows/korea-worldbox-setup.exe';
// APK 앱 안: 인터넷이 되면 GitHub에 더 새 APK가 올라왔는지 보고, 있으면 위에 '업데이트' 띠를 띄운다.
// 앱에 든 apk.json(빌드 번호)과 Releases의 android 제목에 적힌 build 번호를 견준다. 인터넷이 없으면 조용히 넘어간다.
// 컴퓨터용 앱도 같은 방식: 앱에 든 desk.json과 Releases의 windows 제목에 적힌 build 번호를 견준다.
async function checkAppUpdate() {
  const kind = window.Capacitor ? { file: 'apk.json', tag: 'android', url: APK_URL, skip: 'kwb-apk-skip', how: '받은 APK를 열어 설치하면 저장한 세계는 그대로 남습니다.' }
    : IS_DESK ? { file: 'desk.json', tag: 'windows', url: EXE_URL, skip: 'kwb-desk-skip', how: '받은 설치 파일을 실행하면 새 버전으로 바뀌고 저장한 세계는 그대로 남습니다.' } : null;
  if (!kind || !navigator.onLine) return;
  try {
    const mine = await (await fetch(kind.file, { cache: 'no-store' })).json();
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 8000);
    const rel = await (await fetch('https://api.github.com/repos/jkoe16/gmae1234/releases/tags/' + kind.tag, { cache: 'no-store', signal: ctl.signal, headers: { Accept: 'application/vnd.github+json' } })).json();
    const m = /build (\d+)/.exec(rel && rel.name || ''); const latest = m ? +m[1] : 0;
    if (!(latest > (+mine.build || 0))) return;
    // v3.3부터 게임 파일은 ota.js가 스스로 받아 바꾼다. 앱 껍데기(shell)까지 바뀐 때만 새로 깔라고 알린다
    const sh = /shell ([0-9a-f]+)/.exec(rel && rel.name || '');
    if (window.__kwbOta && window.__kwbOta.app && mine.shell && sh && sh[1] === mine.shell) return;
    let skip = 0; try { skip = +localStorage.getItem(kind.skip) || 0; } catch (e) {}
    if (skip >= latest) return;
    const bar = document.createElement('div'); bar.className = 'updbar'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>🆕 게임 새 버전이 나왔어요</span><a class="upd-go" href="' + kind.url + '">업데이트 받기</a><button type="button" class="upd-x" aria-label="나중에">×</button>';
    bar.querySelector('.upd-x').addEventListener('click', () => { try { localStorage.setItem(kind.skip, String(latest)); } catch (e) {} bar.remove(); });
    bar.querySelector('.upd-go').addEventListener('click', () => { toast(kind.how); });
    document.body.appendChild(bar);
  } catch (e) { /* 인터넷이 끊겼거나 GitHub가 답하지 않으면 다음에 다시 본다 */ }
}
setTimeout(checkAppUpdate, 3000);
function installHelp() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua), samsung = /SamsungBrowser/.test(ua), edge = /Edg\//.test(ua), firefox = /Firefox|FxiOS/.test(ua), chrome = /Chrome|CriOS/.test(ua) && !edge && !samsung;
  const kakao = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//.test(ua);
  let steps;
  if (kakao) steps = ['지금은 앱 안의 브라우저(카카오톡·네이버 등)로 열려 있어 설치할 수 없습니다.', '오른쪽 위 ⋮ 또는 공유 단추에서 <b>다른 브라우저로 열기</b>(사파리·크롬)를 누른 뒤, 거기서 다시 📲 설치를 눌러 주세요.'];
  else if (ios) steps = ['<b>사파리</b>로 열어 주세요 (다른 브라우저라면 공유 단추 → 사파리로 열기).', '아래(아이패드는 위)의 <b>공유 단추</b> <span aria-hidden="true">⬆︎</span> 를 누릅니다.', '목록을 내려 <b>홈 화면에 추가</b>를 누르고, 오른쪽 위 <b>추가</b>를 누릅니다.'];
  else if (samsung) steps = ['아래 <b>≡ 메뉴</b>를 누릅니다.', '<b>현재 페이지 추가</b> → <b>홈 화면</b>을 누릅니다.'];
  else if (android && firefox) steps = ['오른쪽 위 <b>⋮ 메뉴</b>를 누릅니다.', '<b>설치</b> 또는 <b>홈 화면에 추가</b>를 누릅니다.'];
  else if (android) steps = ['오른쪽 위 <b>⋮ 메뉴</b>를 누릅니다.', '<b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 누릅니다.', '메뉴에 없으면 페이지를 한 번 새로고침한 뒤 다시 📲 설치를 눌러 주세요.'];
  else if (firefox) steps = ['파이어폭스(PC)는 앱 설치를 지원하지 않습니다.', '<b>크롬</b>이나 <b>엣지</b>로 이 주소를 열면 설치할 수 있습니다. 설치하지 않아도 한 번 열어 둔 뒤에는 인터넷 없이 다시 열 수 있습니다.'];
  else if (edge) steps = ['주소창 오른쪽의 <b>앱 설치 아이콘</b>(네모에 +)을 누르거나,', '오른쪽 위 <b>… 메뉴</b> → <b>앱</b> → <b>이 사이트를 앱으로 설치</b>를 누릅니다.'];
  else if (chrome) steps = ['주소창 오른쪽의 <b>설치 아이콘</b>(모니터에 ↓)을 누르거나,', '오른쪽 위 <b>⋮ 메뉴</b> → <b>전송, 저장, 공유</b> → <b>페이지를 앱으로 설치</b>(또는 <b>앱 설치</b>)를 누릅니다.', '메뉴에 없으면 이미 설치되어 있을 수 있습니다. 바탕화면이나 앱 목록에서 <b>월드박스</b>를 찾아보세요.'];
  else if (/Safari/.test(ua)) steps = ['맥의 사파리에서는 위쪽 메뉴 <b>파일</b> → <b>Dock에 추가</b>를 누릅니다.'];
  else steps = ['브라우저 메뉴에서 <b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 찾아 눌러 주세요.', '크롬·엣지·사파리에서 가장 잘 됩니다.'];
  const list = '<ol class="inst-steps">' + steps.map(x => '<li>' + x + '</li>').join('') + '</ol>';
  // 안드로이드: 앱 파일(APK)로 받기를 맨 위에, 브라우저 설치는 그 아래에
  const win = /Windows NT/.test(ua) && !android;
  if (win) { // Windows 컴퓨터: 설치 파일 받기를 맨 위에
    $('inst-body').innerHTML = '<div class="inst-pick"><a class="inst-apk" href="' + EXE_URL + '" rel="noopener">💻 Windows용 설치 파일 받기</a>'
      + '<p class="muted small">받은 <b>korea-worldbox-setup.exe</b>를 실행하면 바로 설치되고 바탕화면에 아이콘이 생깁니다. <b>Windows의 PC 보호</b> 파란 창이 뜨면 <b>추가 정보</b> → <b>실행</b>을 누르세요. 새 버전도 같은 곳에서 받아 실행하면 저장한 세계가 그대로 남습니다.</p>'
      + (installEvt ? '<button type="button" class="inst-pwa" id="inst-pwa">🌐 파일 없이 브라우저 앱으로 설치</button>' : '') + '</div>'
      + (installEvt ? '' : '<h4>또는 브라우저 앱으로 설치</h4>' + list);
  } else
  $('inst-body').innerHTML = android
    ? '<div class="inst-pick"><a class="inst-apk" href="' + APK_URL + '" rel="noopener">📦 APK 파일 받기</a>'
      + '<p class="muted small">받은 파일을 열어 설치하세요. 처음 한 번은 <b>알 수 없는 앱 설치</b>를 허용해야 합니다. 새 버전을 덮어 깔아도 저장은 남습니다.</p>'
      + (installEvt ? '<button type="button" class="inst-pwa" id="inst-pwa">📲 파일 없이 바로 설치</button>' : '') + '</div>'
      + (installEvt ? '' : '<h4>또는 브라우저 메뉴로 설치</h4>' + list)
    : list;
  const pwa = $('inst-pwa'); if (pwa) pwa.addEventListener('click', async () => { const ev = installEvt; if (!ev) return; installEvt = null; window.__bip = null; $('inst').hidden = true; ev.prompt(); try { await ev.userChoice; } catch (e) {} });
  $('inst').hidden = false; $('inst-ok').focus();
}
$('install-app').addEventListener('click', async () => {
  if (/Android|Windows NT/.test(navigator.userAgent) && !window.Capacitor && !IS_DESK) { installHelp(); return; } // 안드로이드는 APK와 바로 설치 중 고르게
  if (installEvt) { const ev = installEvt; installEvt = null; window.__bip = null; ev.prompt(); try { const r = await ev.userChoice; if (r && r.outcome === 'accepted') return; } catch (e) {} return; }
  if (isStandalone()) { toast('이미 앱으로 열려 있습니다.'); return; }
  installHelp();
});
$('close-inst').addEventListener('click', () => { $('inst').hidden = true; });
$('inst-ok').addEventListener('click', () => { $('inst').hidden = true; });
$('inst').addEventListener('click', e => { if (e.target.id === 'inst') $('inst').hidden = true; });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('inst').hidden) $('inst').hidden = true; });

// 시작: 지형 만들기(2초 남짓)가 화면을 멈추게 하므로, 로딩 화면을 먼저 그린 뒤 단계마다 한 번씩 숨을 돌리며 진행한다
// (탭이 뒤에 있으면 requestAnimationFrame이 멈추므로 짧은 타이머로도 넘어가게 한다)
function bootStep(msg, fn) { return new Promise(res => { $('boot-msg').textContent = msg; let done = false; const go = () => { if (done) return; done = true; setTimeout(() => { fn(); res(); }, 0); }; requestAnimationFrame(go); setTimeout(go, 80); }); }
async function boot() {
  const m = /seed=(\d+)/.exec(location.hash || ''); $('seed').value = m ? m[1] : Math.floor(Math.random() * 1000000000);
  await bootStep('산과 강, 바다를 빚는 중…', () => newWorld(/empty/.test(location.hash || '') ? 'empty' : 'tribes'));
  await bootStep('지도를 칠하는 중…', () => { renderTerrain(); setTool('select'); resize(); });
  await bootStep('부족들이 자리를 잡는 중…', () => { measureHz(() => { last = performance.now(); tick(performance.now()); }); });
  const b = $('boot'); b.classList.add('done'); setTimeout(() => b.remove(), 400);
  offerResume();
}
$('fpsbox').hidden = !cfg.showFps;
$('open-set').addEventListener('click', openSettings);
$('close-kings').addEventListener('click', () => { $('kings').hidden = true; });
$('kings').addEventListener('click', e => { if (e.target.id === 'kings') $('kings').hidden = true; });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('kings').hidden) $('kings').hidden = true; });
$('close-set').addEventListener('click', closeSettings); $('set-done').addEventListener('click', closeSettings);
$('settings').addEventListener('click', e => { if (e.target.id === 'settings') closeSettings(); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('settings').hidden) closeSettings(); });
$('set-preset').addEventListener('click', e => { const b = e.target.closest('[data-preset]'); if (!b || b.disabled) return; const p = PRESETS[b.dataset.preset]; if (!p) return; Object.assign(cfg, p); cfg.preset = b.dataset.preset; applyCfg(); });
$('set-rows').addEventListener('click', e => { const b = e.target.closest('[data-set]'); if (!b) return; const [k, v] = b.dataset.set.split(':'); cfg[k] = +v; cfg.preset = matchPreset(); applyCfg([k]); });
for (const [id, k] of [['v-master', 'vMaster'], ['v-bgm', 'vBgm'], ['v-sfx', 'vSfx']]) $(id).addEventListener('input', e => { cfg[k] = +e.target.value / 100; $(id + '-v').textContent = e.target.value; applyVolume(); saveCfg(); audioInit(); });
$('set-reset').addEventListener('click', () => { cfg = defaultCfg(); applyCfg(); });
document.addEventListener('pointerdown', audioInit); document.addEventListener('keydown', audioInit);
document.addEventListener('visibilitychange', () => { if (!AU.ctx) return; if (document.hidden) AU.ctx.suspend(); else AU.ctx.resume(); });
boot();
})();

