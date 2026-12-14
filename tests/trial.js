// 한반도 월드박스 — 신의 시험 점검 (헤드리스 Chromium)
//  1. 새 세계에서 받기: 과제를 고르면 새 세계가 열리고 지도에 진행 표시가 뜬다
//  2. 반도 통일: 내 나라가 없으면 고를 때까지 기다리고, 고르면 시계가 간다. 시험 중에는 다른 나라로 못 바꾼다
//  3. 기한이 지나면 결과 창이 뜨고 게임이 멈추며, 다시 켜도 같은 결과 창이 또 뜨지 않는다
//  4. '요괴 없이' 시험은 요괴를 부르면 깨진다
//  5. 저장했다 불러오면 시험이 그대로 이어진다
//  6. 휴대폰 크기 화면에서도 시험 창의 단추가 화면 안에 들어온다
'use strict';
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const PORT = 3000 + Math.floor(Math.random() * 2000) + 5000;
const fails = [];
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails.push(msg); };
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errs = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const open = async (c, hash) => {
      const p = await c.newPage();
      p.on('pageerror', e => errs.push('스크립트 오류: ' + e.message));
      p.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text()) && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL|PROXY)/.test(m.text())) errs.push('콘솔 오류: ' + m.text()); });
      p.on('dialog', d => d.accept());
      await p.goto('http://localhost:' + PORT + '/' + (hash || ''));
      await p.waitForFunction(() => window.KWB && typeof Sim !== 'undefined' && Sim.S && Sim.S.sets.size > 0 && !document.getElementById('boot'), null, { timeout: 90000 });
      return p;
    };
    const p = await open(ctx, '#seed=4242');
    await p.click('[data-speed="0"]');

    console.log('1. 새 세계에서 받기 (요괴 없이 왕국 열 나라)');
    const seed0 = await p.evaluate(() => Sim.getSeed());
    await p.click('#new-toggle'); await p.click('#open-trial');
    ok(await p.isVisible('#trial'), '시험 창이 열림');
    ok(await p.locator('#trial-list li').count() === 3, '시험 세 가지가 보임');
    await p.click('[data-tnew="kings"]');
    await p.waitForTimeout(300);
    const s1 = await p.evaluate(() => ({ seed: Sim.getSeed(), tr: Sim.S.trial && { kind: Sim.S.trial.kind, phase: Sim.S.trial.phase, y0: Sim.S.trial.y0 }, year: Sim.S.year, chip: !document.getElementById('trialchip').hidden, txt: document.getElementById('trialchip').textContent }));
    ok(s1.seed !== seed0 && s1.year === 0, '새 세계가 열림 (씨앗 ' + seed0 + ' → ' + s1.seed + ')');
    ok(s1.tr && s1.tr.kind === 'kings' && s1.tr.phase === 'on', '시험이 걸림');
    ok(s1.chip && /새 왕국 0\/10/.test(s1.txt), '지도에 진행 표시: ' + s1.txt);

    console.log('4. 요괴를 부르면 깨짐');
    await p.evaluate(() => { const s = [...Sim.S.sets.values()][0]; Sim.summonBeast('tiger', s.x, s.y); });
    await p.evaluate(() => new Promise(r => setTimeout(r, 900)));
    const s4 = await p.evaluate(() => ({ res: Sim.S.trial.res, why: Sim.S.trial.why, modal: !document.getElementById('trialres').hidden, title: document.getElementById('tres-title').textContent, speed: document.querySelector('[data-speed][aria-pressed="true"]').dataset.speed }));
    ok(s4.res === 'fail' && /요괴/.test(s4.why), '시험이 깨짐: ' + s4.why);
    ok(s4.modal && /졌습니다/.test(s4.title), '결과 창: ' + s4.title);
    await p.click('#tres-ok');
    ok(await p.isHidden('#trialres'), '결과 창 닫힘');
    ok(await p.evaluate(() => ((Sim.S.chron || []).some(c => c.k === 'trial'))), '연표에 시험이 남음');

    console.log('2. 반도 통일: 나라 고르기');
    await p.click('#new-toggle'); await p.click('#open-trial');
    await p.click('[data-tnow="unify"]');
    const s2 = await p.evaluate(() => ({ phase: Sim.S.trial.phase, my: Sim.S.myFid, txt: document.getElementById('trialchip').textContent }));
    ok(s2.phase === 'pick' && s2.my == null, '내 나라가 없으면 고를 때까지 기다림: ' + s2.txt);
    // 세력 목록에서 첫 나라를 골라 ☆ 내 나라로
    const pickId = await p.evaluate(() => { const b = [...document.querySelectorAll('#fac-list [data-fid]')].find(x => { const f = Sim.S.facs.get(+x.dataset.fid); return f && !f.bandit; }); return b ? +b.dataset.fid : null; });
    await p.evaluate(id => document.querySelector('#fac-list [data-fid="' + id + '"]').click(), pickId);
    await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('#sel-body [data-my]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    await p.waitForTimeout(200);
    const s3 = await p.evaluate(() => ({ phase: Sim.S.trial.phase, fid: Sim.S.trial.fid, my: Sim.S.myFid, txt: document.getElementById('trialchip').textContent }));
    ok(s3.phase === 'on' && s3.fid === s3.my && s3.fid != null, '내 나라를 고르자 시험이 시작됨: ' + s3.txt);
    // 다른 나라로 바꾸려 하면 막힌다
    const other = await p.evaluate(fid => { const b = [...document.querySelectorAll('#fac-list [data-fid]')].find(x => { const f = Sim.S.facs.get(+x.dataset.fid); return f && !f.bandit && f.id !== fid; }); return b ? +b.dataset.fid : null; }, s3.fid);
    await p.evaluate(id => { const b = document.querySelector('#fac-list [data-fid="' + id + '"]'); if (b) b.click(); }, other);
    await p.waitForTimeout(200);
    await p.evaluate(() => { const b = document.querySelector('#sel-body [data-my]'); if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
    ok(await p.evaluate(fid => Sim.S.myFid === fid, s3.fid), '시험 중에는 내 나라가 바뀌지 않음');

    console.log('5. 저장 → 불러오기');
    await p.evaluate(() => { Sim.S.trial.y0 -= 7; });
    const before = await p.evaluate(() => JSON.stringify({ k: Sim.S.trial.kind, f: Sim.S.trial.fid, y: Sim.S.trial.y0, id: Sim.S.trial.id }));
    await p.evaluate(() => KWB.saveTo('s1', true));
    await p.evaluate(() => { const S = Sim.S; S.trial.y0 = 999; });
    await p.evaluate(() => KWB.loadFrom('s1'));
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => JSON.stringify({ k: Sim.S.trial.kind, f: Sim.S.trial.fid, y: Sim.S.trial.y0, id: Sim.S.trial.id }));
    ok(before === after, '시험이 그대로 이어짐 ' + after);

    console.log('3. 기한이 지나면');
    await p.evaluate(() => { Sim.S.trial.y0 = Sim.S.year - 300; Sim.trialPoke(); });
    await p.evaluate(() => new Promise(r => setTimeout(r, 900)));
    const s5 = await p.evaluate(() => ({ res: Sim.S.trial.res, modal: !document.getElementById('trialres').hidden, why: document.getElementById('tres-why').textContent, chip: document.getElementById('trialchip').hidden }));
    ok(s5.res === 'fail' && s5.modal, '기한이 지나 결과 창: ' + s5.why);
    ok(s5.chip, '진행 표시가 사라짐');
    await p.click('#tres-ok');
    await p.evaluate(() => KWB.saveTo('s2', true));
    await p.evaluate(() => KWB.loadFrom('s2'));
    await p.evaluate(() => new Promise(r => setTimeout(r, 900)));
    ok(await p.isHidden('#trialres'), '불러와도 같은 결과 창이 또 뜨지 않음');
    await p.close();

    console.log('6. 휴대폰 화면');
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const m = await open(mctx, '#seed=4242');
    await m.click('[data-speed="0"]');
    await m.click('#new-toggle'); await m.click('#open-trial');
    const fit = await m.evaluate(() => [...document.querySelectorAll('#trial button')].filter(b => b.offsetParent).every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5 && r.height >= 30; }));
    ok(fit, '시험 창 단추가 화면 안에 들어오고 누를 만큼 큼');
    await m.close();
    ok(errs.length === 0, '오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));
  } catch (e) { fails.push('예외: ' + e.message); console.log(e); }
  await browser.close(); srv.kill();
  if (fails.length) { console.log('\n실패 ' + fails.length + '개'); process.exit(1); }
  console.log('\n신의 시험 점검 모두 통과');
})();
