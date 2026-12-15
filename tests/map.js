// 한반도 월드박스 — 지도 나라 경계·이름 점검 (v3.6.0)
//  1. 영토 그림이 칸당 2~3픽셀로 그려지고, 조금씩 칠한 결과가 전체를 새로 칠한 결과와 똑같음
//  2. 멀리서 보면 나라 이름이 땅 위에 크게 쓰이고, 서로 겹치지 않으며, 글자 크기가 읽을 만함
//  3. 가까이 가면 나라 이름이 사라져 고을 이름에 자리를 내줌
//  4. 내 나라 이름은 금색으로 먼저 놓임
//  5. 세로·가로 휴대폰에서도 이름이 놓이고 겹치지 않음
'use strict';
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const PORT = 3000 + Math.floor(Math.random() * 2000) + 11000;
const fails = [];
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails.push(msg); };
const overlaps = names => { for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) { const a = names[i].box, b = names[j].box; if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) return names[i].txt + '/' + names[j].txt; } return ''; };
const shot = async (p, name) => { if (!process.env.SHOTS_LOG) return; const b = await p.screenshot({ type: 'jpeg', quality: 60 }); console.log('@@SHOT ' + name + ' ' + b.toString('base64')); };
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errs = [];
  const open = async (opt) => {
    const ctx = await browser.newContext(opt);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('스크립트 오류: ' + e.message));
    p.on('dialog', d => d.accept());
    await p.goto('http://localhost:' + PORT + '/#seed=4242');
    await p.waitForFunction(() => window.KWB && window.KWB.map && typeof Sim !== 'undefined' && Sim.S && Sim.S.sets.size > 0 && !document.getElementById('boot'), null, { timeout: 90000 });
    await p.evaluate(() => document.querySelector('[data-speed="0"]').click());
    await p.evaluate(() => { for (let k = 0; k < 30000 && Sim.S.year < 60; k++) Sim.update(1 / 15); });
    await p.waitForTimeout(500);
    return { p, ctx };
  };
  const look = async (p, k, lon, lat) => { await p.evaluate(([k, lon, lat]) => window.KWB.map.zoom(k, lon, lat), [k, lon, lat]); await p.waitForTimeout(400); return p.evaluate(() => window.KWB.map.info()); };
  try {
    console.log('1. 컴퓨터 화면 (1280×800)');
    const { p, ctx } = await open({ viewport: { width: 1280, height: 800 } });
    let info = await p.evaluate(() => window.KWB.map.info());
    ok((info.F === 2 || info.F === 3) && info.w === 812 * info.F && info.h === 676 * info.F, '영토 그림이 칸당 ' + info.F + '픽셀 (' + info.w + '×' + info.h + ')');
    await p.evaluate(() => { for (let k = 0; k < 6000 && Sim.S.year < 75; k++) Sim.update(1 / 15); });
    await p.waitForTimeout(600);
    const t0 = Date.now(); const chk = await p.evaluate(() => window.KWB.map.terrCheck());
    ok(chk.diff === 0, '15년 동안 바뀐 곳만 칠한 그림이 전체를 새로 칠한 그림과 같음 (다른 픽셀 ' + chk.diff + '/' + chk.px + ', ' + (Date.now() - t0) + 'ms)');
    info = await look(p, 1.25);
    const facN = await p.evaluate(() => [...Sim.S.facs.values()].filter(f => !f.bandit).length);
    ok(info.names.length >= 3, '전체 보기에서 나라 이름 ' + info.names.length + '개가 놓임 (나라 ' + facN + '개): ' + info.names.slice(0, 8).map(n => n.txt + ' ' + n.px + 'px').join(', '));
    ok(!overlaps(info.names), '나라 이름끼리 겹치지 않음' + (overlaps(info.names) ? ' — ' + overlaps(info.names) : ''));
    ok(info.names.every(n => n.px >= 12 && n.px <= 48), '글자 크기 12~48px 안');
    ok(info.names.some(n => n.px >= 20), '큰 나라 이름은 20px 넘게 크게 씀');
    await shot(p, 'map-desk-whole');
    const fid = await p.evaluate(() => { let best = null; for (const f of Sim.S.facs.values()) if (!f.bandit && (!best || f.pop > best.pop)) best = f; Sim.S.myFid = best.id; return best.base; });
    info = await look(p, 1.3);
    ok(info.names[0] && info.names[0].txt === fid && info.names[0].mine, '내 나라(' + fid + ') 이름이 먼저 금색으로 놓임');
    Object.assign(info, await look(p, 3.2, 127.5, 37.5));
    ok(info.names.length >= 1, '조금 다가가도(×3.2) 이름이 보임: ' + info.names.length + '개');
    await shot(p, 'map-desk-mid');
    info = await look(p, 8, 127.5, 37.5);
    ok(info.names.length === 0, '가까이 가면(×8) 나라 이름이 사라짐');
    await shot(p, 'map-desk-near');
    await ctx.close();
    for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      console.log('2. 휴대폰 ' + vp.width + '×' + vp.height);
      const m = await open({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const inf = await look(m.p, vp.width < vp.height ? 1.6 : 1.4);
      ok(inf.names.length >= 2, '나라 이름 ' + inf.names.length + '개가 놓임: ' + inf.names.slice(0, 6).map(n => n.txt + ' ' + n.px + 'px').join(', '));
      ok(!overlaps(inf.names), '겹치지 않음' + (overlaps(inf.names) ? ' — ' + overlaps(inf.names) : ''));
      ok(inf.names.every(n => n.px >= 12 && n.px <= 34), '글자 크기 12~34px 안 (휴대폰)');
      await shot(m.p, 'map-phone-' + vp.width + 'x' + vp.height);
      await m.ctx.close();
    }
    ok(errs.length === 0, '오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));
  } catch (e) { fails.push('점검 중단: ' + e.message); console.log(e); }
  await browser.close(); srv.kill();
  if (fails.length) { console.log('\n실패 ' + fails.length + '개'); process.exit(1); }
  console.log('\n지도 점검 모두 통과');
})();
