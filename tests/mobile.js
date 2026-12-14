// 한반도 월드박스 — 휴대폰 화면 점검 (v3.4.1)
//  1. 세로 휴대폰: 가로 스크롤 없음, 지도가 화면 절반 넘게, 아래 띠에 가리지 않음 (요괴 고르기 줄이 떠도)
//  2. 세로 휴대폰: 도구·배속 단추가 누를 만큼 큼
//  3. 내 나라·시험 표시와 도구 설명이 지도 아래에서 겹치지 않음
//  4. 가로 휴대폰: 지도가 화면 높이의 절반 가까이 보이고, 상황판을 열면 오른쪽에 붙어 지도를 가리지 않음
'use strict';
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const PORT = 3000 + Math.floor(Math.random() * 2000) + 9000;
const fails = [];
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails.push(msg); };
const overlap = (a, b) => a && b && a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errs = [];
  const open = async (vp) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }));
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('스크립트 오류: ' + e.message));
    p.on('dialog', d => d.accept());
    await p.goto('http://localhost:' + PORT + '/#seed=4242');
    await p.waitForFunction(() => window.KWB && typeof Sim !== 'undefined' && Sim.S && Sim.S.sets.size > 0 && !document.getElementById('boot'), null, { timeout: 90000 });
    await p.evaluate(() => document.querySelector('[data-speed="0"]').click());
    await p.waitForTimeout(400);
    return { p, ctx };
  };
  // 지도에서 아래 띠(상황판)에 가리지 않고 보이는 높이
  const mapSeen = p => p.evaluate(() => {
    const m = document.getElementById('vp').getBoundingClientRect(), s = document.querySelector('.side').getBoundingClientRect();
    const sideBelow = s.left < m.left + 4 && s.right > m.right - 4; // 아래에 깔린 띠일 때만 가림
    const bottom = Math.min(m.bottom, innerHeight, sideBelow ? s.top : Infinity);
    return { seen: Math.round(bottom - Math.max(m.top, 0)), h: innerHeight, covered: Math.round(m.bottom - bottom), side: { left: Math.round(s.left), top: Math.round(s.top) }, map: { left: Math.round(m.left), right: Math.round(m.right) } };
  });
  try {
    console.log('1. 세로 휴대폰 (390×844)');
    const { p, ctx } = await open({ width: 390, height: 844 });
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '가로 스크롤이 생기지 않음');
    let s = await mapSeen(p);
    ok(s.seen >= s.h * 0.55, '지도가 화면의 절반 넘게 보임 (' + s.seen + '/' + s.h + ')');
    ok(s.covered <= 4, '지도 아래쪽이 상황판 띠에 가리지 않음 (가린 높이 ' + s.covered + ')');
    await p.evaluate(() => document.querySelector('[data-tool="beast"]').click()); await p.waitForTimeout(300);
    s = await mapSeen(p);
    ok(s.covered <= 4, '요괴 고르기 줄이 떠도 지도 아래쪽이 가리지 않음 (가린 높이 ' + s.covered + ')');
    await p.evaluate(() => document.querySelector('[data-tool="select"]').click()); await p.waitForTimeout(300);
    console.log('2. 누르기 쉬운 크기');
    const small = await p.evaluate(() => [...document.querySelectorAll('.tool, .speed .chip, .mtabs .chip')].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim().slice(0, 6), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[2] < 36 || x[1] < 34));
    ok(small.length === 0, '도구·배속·상황판 단추가 모두 36px 이상' + (small.length ? ' — ' + JSON.stringify(small.slice(0, 4)) : ''));
    console.log('3. 지도 아래 표시끼리 겹치지 않음');
    await p.evaluate(() => { Sim.startTrial('kings'); }); await p.waitForTimeout(700);
    await p.evaluate(() => document.querySelector('[data-tool="smite"]').click()); await p.waitForTimeout(300);
    const ov = await p.evaluate(() => { const r = id => { const e = document.getElementById(id); return e && !e.hidden && e.offsetParent ? e.getBoundingClientRect().toJSON() : null; }; return { tip: r('tool-tip'), chip: r('trialchip') }; });
    ok(ov.chip && ov.tip, '시험 표시와 도구 설명이 둘 다 떠 있음');
    ok(!overlap(ov.tip, ov.chip), '시험 표시와 도구 설명이 겹치지 않음');
    await ctx.close();

    console.log('4. 가로 휴대폰 (844×390)');
    const L = await open({ width: 844, height: 390 });
    ok(await L.p.evaluate(() => document.documentElement.classList.contains('short')), '낮은 가로 화면으로 알아봄');
    s = await mapSeen(L.p);
    ok(s.seen >= s.h * 0.45, '상황판을 닫았을 때 지도가 화면 높이의 45% 넘게 보임 (' + s.seen + '/' + s.h + ')');
    await L.p.evaluate(() => document.querySelector('#mtabs [data-mt="status"]').click()); await L.p.waitForTimeout(500);
    s = await mapSeen(L.p);
    ok(s.side.left >= 844 * 0.45 && s.side.top <= 2, '상황판을 열면 오른쪽에 붙음 (왼쪽 끝 ' + s.side.left + ')');
    ok(s.map.right <= s.side.left + 2, '열린 상황판이 지도를 가리지 않음 (지도 오른쪽 ' + s.map.right + ')');
    ok(s.seen >= s.h * 0.45, '상황판을 열어도 지도가 화면 높이의 45% 넘게 보임 (' + s.seen + '/' + s.h + ')');
    ok(await L.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '가로 스크롤이 생기지 않음');
    await L.ctx.close();
    ok(errs.length === 0, '오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));
  } catch (e) { fails.push('예외: ' + e.message); console.log(e); }
  await browser.close(); srv.kill();
  if (fails.length) { console.log('\n실패 ' + fails.length + '개'); process.exit(1); }
  console.log('\n휴대폰 화면 점검 모두 통과');
})();
