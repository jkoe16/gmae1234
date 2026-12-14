// 한반도 월드박스 — 화면 사진 찍기 (점검용, 실패해도 CI를 멈추지 않는다)
// 휴대폰·태블릿·PC 크기에서 자주 보는 화면을 shots/ 폴더에 PNG로 남긴다. CI에서는 artifact로 올라간다.
'use strict';
const path = require('path'), fs = require('fs');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const PORT = 3000 + Math.floor(Math.random() * 2000) + 7000;
const OUT = path.join(__dirname, '..', 'shots');
const SIZES = [
  ['phone', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['small', { width: 360, height: 740, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['land', { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
  ['tablet', { width: 820, height: 1180, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
  ['pc', { width: 1280, height: 720, deviceScaleFactor: 1 }]
];
const only = process.env.SHOTS ? process.env.SHOTS.split(',') : null;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const report = [];
  for (const [name, vp] of SIZES) {
    if (only && !only.includes(name)) continue;
    const ctx = await browser.newContext(Object.assign({ viewport: { width: vp.width, height: vp.height } }, vp));
    const p = await ctx.newPage(); p.on('dialog', d => d.accept());
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:' + PORT + '/#seed=20261130');
    await p.waitForFunction(() => window.KWB && typeof Sim !== 'undefined' && Sim.S && Sim.S.sets.size > 0 && !document.getElementById('boot'), null, { timeout: 90000 });
    // 70년쯤 흘려 나라·소식이 생긴 세계로
    await p.evaluate(() => { for (let i = 0; i < 70 * 4 * 48 && Sim.S.year < 70; i++) Sim.update(1 / 15); });
    await p.evaluate(() => document.querySelector('[data-speed="0"]').click());
    await p.waitForTimeout(1200);
    const shot = async (tag, fn) => {
      try { if (fn) await fn(); await p.waitForTimeout(450); await p.screenshot({ path: path.join(OUT, name + '-' + tag + '.png') });
        if (process.env.SHOTS_LOG) console.log('@@SHOT ' + name + '-' + tag + ' ' + (await p.screenshot({ type: 'jpeg', quality: 55, scale: 'css' })).toString('base64'));
        // 화면 밖으로 삐져나간 것, 너무 작은 단추를 센다
        const m = await p.evaluate(() => { const W = innerWidth; const over = [], tiny = []; for (const el of document.querySelectorAll('button, input, select, a')) { if (!el.offsetParent) continue; const r = el.getBoundingClientRect(); if (r.width === 0) continue; if (r.right > W + 1 || r.left < -1) over.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '~' + Math.round(r.right)); if (matchMedia('(pointer: coarse)').matches && (r.height < 32 || r.width < 28) && r.top < innerHeight && r.bottom > 0) tiny.push((el.id || el.dataset.tool || el.dataset.speed || el.textContent.trim().slice(0, 8) || el.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); } return { over: over.slice(0, 8), tiny: tiny.slice(0, 12), sx: document.documentElement.scrollWidth > W + 1 }; });
        report.push(name + '-' + tag + (m.sx ? ' [가로 스크롤 생김]' : '') + (m.over.length ? ' 넘침: ' + m.over.join(', ') : '') + (m.tiny.length ? ' 작음: ' + m.tiny.join(', ') : ''));
      } catch (e) { report.push(name + '-' + tag + ' 실패: ' + e.message.split('\n')[0]); }
    };
    const esc = async () => { await p.keyboard.press('Escape').catch(() => {}); await p.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.hidden = true)); };
    const tab = t => p.evaluate(t => { const b = document.querySelector('#mtabs [data-mt="' + t + '"]'); if (b && b.offsetParent) b.click(); }, t);
    await shot('main');
    await shot('sheet-status', () => tab('status'));
    await shot('sheet-fac', () => tab('fac'));
    await shot('sheet-log', () => tab('log'));
    await shot('sel-fac', () => p.evaluate(() => { const b = document.querySelector('#fac-list [data-fid]'); if (b) b.click(); }));
    await p.evaluate(() => { const x = document.getElementById('sheet-x'); if (x && x.offsetParent) x.click(); });
    await shot('tool-beast', () => p.evaluate(() => document.querySelector('[data-tool="beast"]').click()));
    await p.evaluate(() => document.querySelector('[data-tool="select"]').click());
    await shot('newpop', () => p.click('#new-toggle'));
    await p.click('#new-toggle').catch(() => {});
    await shot('m-trial', () => p.evaluate(() => document.getElementById('open-trial').click()));
    await esc();
    await shot('m-set', () => p.click('#open-set')); await esc();
    await shot('m-save', () => p.click('#open-save')); await esc();
    await shot('m-hist', () => p.click('#open-hist')); await esc();
    await shot('trial-chip', () => p.evaluate(() => { Sim.startTrial('kings'); }));
    if (errs.length) report.push(name + ' 스크립트 오류: ' + errs.slice(0, 3).join(' / '));
    await ctx.close();
  }
  await browser.close(); srv.kill();
  fs.writeFileSync(path.join(OUT, 'report.txt'), report.join('\n') + '\n');
  console.log(report.join('\n'));
})().catch(e => { console.log('사진 찍기 실패', e); process.exit(0); });
