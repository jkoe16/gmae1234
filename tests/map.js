// 한반도 월드박스 — 지도 점검 (v3.6.0 나라 경계·이름, v3.7.0 지도 보기)
//  1. 영토 그림이 칸당 2~3픽셀로 그려지고, 조금씩 칠한 결과가 전체를 새로 칠한 결과와 똑같음
//  2. 멀리서 보면 나라 이름이 땅 위에 크게 쓰이고, 서로 겹치지 않으며, 글자 크기가 읽을 만함
//  3. 가까이 가면 나라 이름이 사라져 고을 이름에 자리를 내줌
//  4. 내 나라 이름은 금색으로 먼저 놓임
//  5. 세로·가로 휴대폰에서도 이름이 놓이고 겹치지 않음
//  6. 지도 보기(인구·민심·식량·전쟁): 단추로 바꾸고, 고을·나라 색이 단계와 맞고, 색 풀이가 뜨고, 조금씩 칠한 그림이 전체를 새로 칠한 그림과 같음
//  7. 휴대폰에서 보기 목록과 색 풀이가 화면 안에 들어오고 단추와 겹치지 않음
//  8. (v3.8) 가장 멀리 보거나 '전체'를 눌러도 지도가 화면을 꽉 채움 (지도 밖 빈 바다가 안 보임)
//  9. (v3.8) 보기를 바꿀 때 영토를 한 프레임에 몰아 칠하지 않고 나눠 칠함 (끊김 점검)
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
  // 지도가 화면을 덮는지: 왼쪽 위·오른쪽 아래 끝으로 가장 멀리 가도, 축소 단추를 여러 번 눌러도, '전체'를 눌러도
  const covered = c => c.l <= 0.5 && c.t <= 0.5 && c.r >= -0.5 && c.b >= -0.5;
  const coverCheck = async (p, label) => {
    const res = [];
    for (const [lon, lat] of [[114.5, 50.6], [145.8, 30.0]]) { await p.evaluate(([lon, lat]) => window.KWB.map.zoom(0.2, lon, lat), [lon, lat]); res.push(await p.evaluate(() => window.KWB.map.cover())); }
    for (let k = 0; k < 12; k++) await p.click('#zout');
    await p.waitForTimeout(200); res.push(await p.evaluate(() => window.KWB.map.cover()));
    await p.click('#zfit'); await p.waitForTimeout(300); const fit = await p.evaluate(() => window.KWB.map.cover()); res.push(fit);
    ok(res.every(covered), label + ': 가장 멀리 봐도 지도가 화면을 꽉 채움 (배율 ' + res.map(c => c.s.toFixed(2)).join('/') + ', 화면 덮는 배율 ' + res[0].cover.toFixed(2) + ')');
    ok(Math.abs(fit.s - fit.cover) < 0.01, label + ": '전체'를 누르면 가장 멀리 본 화면이 됨");
    await shot(p, 'cover-' + label.replace(/[^0-9a-z×]/gi, ''));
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
    ok(info.names.every(n => n.px >= 11 && n.px <= 28), '글자 크기 11~28px 안');
    ok(info.names.some(n => n.px >= 15), '큰 나라 이름은 15px 넘게 씀');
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
    await coverCheck(p, '컴퓨터');
    console.log('1-2. 지도 보기 바꾸기 (컴퓨터)');
    let switchMax = 0;
    await look(p, 2.2, 127.6, 37.0);
    await p.click('#zmode'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !document.getElementById('mapmodes').hidden), '보기 단추를 누르면 보기 목록이 열림');
    const legendRgb = { pop: [[255, 240, 170], [253, 205, 110], [245, 150, 70], [225, 90, 60], [180, 40, 80], [110, 20, 90]], mood: [[200, 40, 40], [240, 130, 50], [235, 210, 90], [140, 200, 90], [40, 150, 80]], food: [[200, 40, 40], [240, 130, 50], [235, 210, 90], [140, 200, 90], [40, 150, 80]], war: [[255, 205, 60], [215, 40, 40], [240, 120, 50], [90, 150, 220], [150, 170, 150]] };
    for (const m of ['pop', 'mood', 'food', 'war']) {
      await p.evaluate(() => window.KWB.map.terrStat(true));
      if (m === 'pop') { await p.click('#mapmodes [data-mode="pop"]'); } else await p.evaluate(m => window.KWB.map.mode(m), m);
      await p.waitForTimeout(500);
      { const st = await p.evaluate(() => window.KWB.map.terrStat()); switchMax = Math.max(switchMax, st.max); ok(!st.pending, m + ': 나눠 칠하기가 0.5초 안에 끝남'); }
      const r = await p.evaluate(m => { const S = Sim.S, M = window.KWB.map, i = M.info(); const lg = document.getElementById('maplegend');
        // 큰 고을 여섯 곳 한가운데 픽셀이 그 단계의 색(또는 경계선 색)인지
        const big = [...S.sets.values()].filter(s => !s.outpost && S.ownerSet[Math.floor(s.y) * Sim.W + Math.floor(s.x)] === s.id).sort((a, b) => b.pop - a.pop).slice(0, 6);
        const px = big.map(s => { const id = m === 'pop' || m === 'food' ? s.id : s.fid; return { lv: M.level(m, id), c: M.pixel(Math.floor(s.x), Math.floor(s.y)) }; });
        return { i, lg: !lg.hidden && lg.textContent, btn: document.getElementById('zmode').textContent, menu: document.getElementById('mapmodes').hidden, px, lvs: [...(m === 'pop' || m === 'food' ? S.sets.keys() : S.facs.keys())].map(id => M.level(m, id)) }; }, m);
      const good = r.px.filter(q => { if (q.lv < 0) return true; const L = legendRgb[m][q.lv], near = (k) => Math.abs(q.c[0] - L[0] * k) <= 8 && Math.abs(q.c[1] - L[1] * k) <= 8 && Math.abs(q.c[2] - L[2] * k) <= 8; return q.c[3] > 100 && (near(1) || near(0.6) || near(0.45)); }).length;
      const kinds = new Set(r.lvs.filter(v => v >= 0)).size;
      ok(r.i.mode === m && r.i.drawn === m, m + ' 보기로 바뀌고 영토를 그 보기로 다시 칠함');
      ok(good === r.px.length, m + ': 큰 고을 ' + r.px.length + '곳의 땅 색이 단계 색과 맞음 (' + good + '곳) · 단계 ' + kinds + '가지');
      ok(!!r.lg && r.lg.length > 6 && r.btn !== '보기', m + ': 색 풀이가 뜨고 단추에 보기 이름이 나옴 (' + r.btn + ' · ' + (r.lg || '').slice(0, 40) + ')');
      if (m === 'pop') ok(r.menu, '목록에서 고르면 목록이 닫힘');
      if (m === 'food' || m === 'war') {
        await p.evaluate(() => { const y0 = Sim.S.year; for (let k = 0; k < 6000 && Sim.S.year < y0 + 2; k++) Sim.update(1 / 15); });
        await p.waitForTimeout(700);
        const chk = await p.evaluate(() => window.KWB.map.terrCheck());
        ok(chk.diff === 0, m + ': 철이 지나며 바뀐 곳만 칠한 그림이 전체를 새로 칠한 그림과 같음 (다른 픽셀 ' + chk.diff + ')');
      }
      await shot(p, 'mode-desk-' + m);
    }
    { const full = await p.evaluate(() => { const a = window.KWB.map.fullPaintMs(), b = window.KWB.map.fullPaintMs(); return Math.min(a, b); });
      ok(switchMax <= Math.max(14, full * 0.6), '보기를 바꿀 때 영토 칠하기가 한 프레임에 ' + switchMax.toFixed(1) + 'ms를 넘지 않음 (한 번에 다 칠하면 ' + full.toFixed(1) + 'ms)'); }
    await p.keyboard.press('v'); await p.waitForTimeout(300);
    ok((await p.evaluate(() => window.KWB.map.info().mode)) === 'nation', 'V 키로 다음 보기(전쟁 → 나라)로 넘어감');
    ok(await p.evaluate(() => document.getElementById('maplegend').hidden && document.getElementById('zmode').textContent === '보기'), '나라 보기로 돌아오면 색 풀이가 사라짐');
    await p.evaluate(() => window.KWB.map.mode('food'));
    await p.reload(); await p.waitForFunction(() => window.KWB && window.KWB.map && Sim.S && Sim.S.sets.size > 0 && !document.getElementById('boot'), null, { timeout: 90000 });
    ok((await p.evaluate(() => window.KWB.map.info().mode)) === 'food', '고른 보기가 다시 켜도 남음');
    await p.evaluate(() => window.KWB.map.mode('nation'));
    await ctx.close();
    for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      console.log('2. 휴대폰 ' + vp.width + '×' + vp.height);
      const m = await open({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const inf = await look(m.p, vp.width < vp.height ? 1.6 : 1.4);
      ok(inf.names.length >= 2, '나라 이름 ' + inf.names.length + '개가 놓임: ' + inf.names.slice(0, 6).map(n => n.txt + ' ' + n.px + 'px').join(', '));
      ok(!overlaps(inf.names), '겹치지 않음' + (overlaps(inf.names) ? ' — ' + overlaps(inf.names) : ''));
      ok(inf.names.every(n => n.px >= 11 && n.px <= 20), '글자 크기 11~20px 안 (휴대폰)');
      await coverCheck(m.p, '휴대폰 ' + vp.width + '×' + vp.height);
      await shot(m.p, 'map-phone-' + vp.width + 'x' + vp.height);
      await m.p.click('#zmode'); await m.p.waitForTimeout(150); await m.p.click('#mapmodes [data-mode="food"]'); await m.p.waitForTimeout(500);
      await m.p.click('#zmode'); await m.p.waitForTimeout(150);
      const lay = await m.p.evaluate(() => { const r = id => { const b = document.getElementById(id).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; }; const v = r('vp'), mm = r('mapmodes'), lg = r('maplegend'), z = document.querySelector('.zoom').getBoundingClientRect();
        const inside = (a) => a.l >= v.l - 0.5 && a.r <= v.r + 0.5 && a.t >= v.t - 0.5 && a.b <= v.b + 0.5; const hit = (a, c) => a.l < c.right && a.r > c.left && a.t < c.bottom && a.b > c.top;
        const btnH = Math.min(...[...document.querySelectorAll('#mapmodes button')].map(b => b.getBoundingClientRect().height));
        const zb = [...document.querySelectorAll('.zoom button')].filter(b => b.offsetParent).map(b => { const q = b.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; });
        return { menuIn: inside(mm), lgIn: inside(lg), lgZoom: hit(lg, z), menuZoom: hit(mm, z), btnH, lgH: Math.round(lg.b - lg.t), zoomIn: zb.every(inside), zoomN: zb.length }; });
      ok(lay.menuIn && !lay.menuZoom, '보기 목록이 지도 안에 들어오고 확대 단추와 겹치지 않음');
      ok(lay.zoomIn, '확대·전체·보기 단추 ' + lay.zoomN + '개가 모두 지도 안에 보임');
      ok(lay.btnH >= 36, '보기 목록 단추가 누를 만큼 큼 (' + Math.round(lay.btnH) + 'px)');
      ok(lay.lgIn && !lay.lgZoom, '색 풀이가 지도 안에 들어오고 확대 단추와 겹치지 않음 (높이 ' + lay.lgH + 'px)');
      await shot(m.p, 'mode-phone-' + vp.width + 'x' + vp.height);
      await m.ctx.close();
    }
    ok(errs.length === 0, '오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));
  } catch (e) { fails.push('점검 중단: ' + e.message); console.log(e); }
  await browser.close(); srv.kill();
  if (fails.length) { console.log('\n실패 ' + fails.length + '개'); process.exit(1); }
  console.log('\n지도 점검 모두 통과');
})();
