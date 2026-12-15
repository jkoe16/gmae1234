// 한반도 월드박스 — 위기 때 신의 선택 점검 (헤드리스 Chromium)
//  1. 내 나라에 반란이 닥치면 카드가 뜨고 시간이 멈춘다. 돕기를 고르면 나라가 쪼개지지 않는다
//  2. 왕의 죽음: 돕기는 10년에 한 번이라 막혀 있고, 벌하기를 고르면 용맹한 장군이 왕이 된다
//  3. 대기근: 두고 보기를 고르면 연표에 남는다
//  4. 묻는 중에 저장했다 불러오면 같은 카드가 다시 뜬다
//  5. 설정에서 끄면 위기가 와도 묻지 않고 세계가 스스로 흘러간다
//  6. 휴대폰 세로·가로 화면에서 세 단추가 화면 안에 들어온다
'use strict';
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const PORT = 3000 + Math.floor(Math.random() * 2000) + 7000;
const fails = [];
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails.push(msg); };
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errs = [];
  try {
    const open = async (c, hash) => {
      const p = await c.newPage();
      p.on('pageerror', e => errs.push('스크립트 오류: ' + e.message));
      p.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text()) && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL|PROXY)/.test(m.text())) errs.push('콘솔 오류: ' + m.text()); });
      p.on('dialog', d => d.accept());
      await p.goto('http://localhost:' + PORT + '/' + (hash || ''));
      await p.waitForFunction(() => window.KWB && typeof Sim !== 'undefined' && Sim.S && Sim.S.sets.size > 0 && !document.getElementById('boot'), null, { timeout: 90000 });
      return p;
    };
    // 내 나라 정하기: 세력 목록에서 도적이 아닌 가장 큰 나라를 눌러 ☆ 단추를 누른다
    const pickMy = async p => {
      // 반란이 나려면 도성 말고 고을이 둘 넘게 있어야 하므로 고을이 가장 많은 나라를 고른다
      const id = await p.evaluate(() => { let best = null, bn = -1; for (const x of document.querySelectorAll('#fac-list [data-fid]')) { const f = Sim.S.facs.get(+x.dataset.fid); if (!f || f.bandit) continue; const n = (Sim.S.byFac.get(f.id) || []).filter(s => !s.capital && !s.castle).length; if (n > bn) { bn = n; best = f.id; } } return best; });
      await p.evaluate(id => document.querySelector('#fac-list [data-fid="' + id + '"]').click(), id);
      await p.waitForTimeout(200);
      await p.evaluate(() => document.querySelector('#sel-body [data-my]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      await p.waitForTimeout(200);
      return p.evaluate(() => Sim.S.myFid);
    };
    // 위기를 일부러 부른다 (세계 쪽 함수는 전역에 있다)
    const poke = (p, kind) => p.evaluate(kind => { if (Sim.S.crisis) Sim.crisisAnswer('watch', true); const f = Sim.S.facs.get(Sim.S.myFid); const d = kind === 'rebel' ? crisisRebelData : kind === 'king' ? { old: f.king ? f.king.name : '늙은 왕', age: 71 } : { dead: 120, res: 0.4 }; return crisisAsk(f, kind, d); }, kind);
    const wait = (p, ms) => p.evaluate(ms => new Promise(r => setTimeout(r, ms)), ms || 900);
    const state = p => p.evaluate(() => ({ c: Sim.S.crisis && Sim.S.crisis.kind, modal: !document.getElementById('crisis').hidden, pick: !document.getElementById('cr-pick').hidden, done: !document.getElementById('cr-done').hidden, title: document.getElementById('cr-title').textContent, text: document.getElementById('cr-text').textContent, res: document.getElementById('cr-res').textContent, speed: document.querySelector('[data-speed][aria-pressed="true"]').dataset.speed, help: document.querySelector('#cr-pick [data-cr="help"]').disabled, helpTx: document.getElementById('cr-help').textContent }));

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const p = await open(ctx, '#seed=4242');
    await p.click('[data-speed="0"]');
    await p.evaluate(() => { const big = () => { for (const f of Sim.S.facs.values()) if (!f.bandit && (Sim.S.byFac.get(f.id) || []).length >= 6) return true; return false; }; for (let k = 0; k < 20000 && (Sim.S.year < 40 || !big()); k++) Sim.update(1 / 15); });
    await wait(p, 600);
    const my = await pickMy(p);
    ok(my != null && await p.evaluate(() => (Sim.S.byFac.get(Sim.S.myFid) || []).filter(s => !s.capital && !s.castle).length >= 2), '내 나라를 정함 (' + my + ', 태초 ' + await p.evaluate(() => Sim.S.year) + '년)');
    await p.click('[data-speed="1"]');

    console.log('1. 반란');
    ok(await poke(p, 'rebel'), '반란 위기를 물음');
    await wait(p);
    let s = await state(p);
    ok(s.modal && s.pick && /반란 위기/.test(s.title), '카드가 뜸: ' + s.title);
    ok(/민심/.test(s.text) && /신은 어떻게/.test(s.text), '무슨 일인지 설명함: ' + s.text);
    ok(s.speed === '0', '고르는 동안 시간이 멈춤');
    // 나라 수는 시간이 멈춘 뒤에 센다 (1배속으로 도는 동안 다른 곳에서 나라가 생기거나 사라질 수 있다)
    const nf1 = await p.evaluate(() => Sim.S.facs.size);
    await p.click('#cr-pick [data-cr="help"]');
    s = await state(p);
    ok(s.done && !s.c && /길조/.test(s.res), '돕기 결과: ' + s.res);
    ok(await p.evaluate(n => Sim.S.facs.size === n && Sim.S.facs.get(Sim.S.myFid).loyalty >= 45, nf1), '나라가 쪼개지지 않고 민심이 45 이상');
    await p.click('#cr-ok');
    s = await state(p);
    ok(!s.modal && s.speed === '1', '카드가 닫히고 시간이 다시 감');

    console.log('2. 왕의 죽음');
    await p.click('[data-speed="0"]');
    await p.evaluate(() => { const f = Sim.S.facs.get(Sim.S.myFid); if (!f.king) { crown(f); } });
    ok(await poke(p, 'king'), '왕의 죽음 위기를 물음');
    await wait(p);
    s = await state(p);
    ok(s.modal && /왕의 죽음/.test(s.title), '카드가 뜸: ' + s.title);
    ok(s.help && /년 뒤에 다시/.test(s.helpTx), '돕기는 막혀 있음: ' + s.helpTx);
    await p.click('#cr-pick [data-cr="punish"]');
    s = await state(p);
    ok(s.done && /장군/.test(s.res), '벌하기 결과: ' + s.res);
    ok(await p.evaluate(() => Sim.S.facs.get(Sim.S.myFid).king.trait === 'brave'), '용맹한 장군이 왕이 됨');
    await p.click('#cr-ok');

    console.log('3. 대기근');
    ok(await poke(p, 'famine'), '대기근 위기를 물음');
    await wait(p);
    s = await state(p);
    ok(s.modal && /대기근/.test(s.title) && /굶어 죽었다/.test(s.text), '카드가 뜸: ' + s.text);
    await p.click('#cr-pick [data-cr="watch"]');
    s = await state(p);
    ok(s.done && /지켜보기만/.test(s.res), '두고 보기 결과: ' + s.res);
    await p.click('#cr-ok');
    const rec = await p.evaluate(() => ({ r: Sim.S.crisisRec, ch: (Sim.S.chron || []).filter(c => c.k === 'crisis').length, ach: JSON.parse(localStorage.getItem('kwb-ach') || '{}') }));
    ok(rec.r && rec.r.help === 1 && rec.r.punish === 1 && rec.r.watch === 1, '세계에 기록됨 ' + JSON.stringify(rec.r));
    ok(rec.ch >= 6, '연표에 위기와 신의 답이 남음 (' + rec.ch + ')');
    ok(rec.ach.crisis1 && rec.ach.crisis_all, '업적: 신의 응답 · 세 갈래 길');

    console.log('4. 저장 → 불러오기');
    await p.evaluate(() => { Sim.S.crisisHelpAt = null; });
    await poke(p, 'rebel'); await wait(p);
    const id0 = await p.evaluate(() => Sim.S.crisis.id);
    await p.evaluate(() => KWB.saveTo('s1', true));
    await p.evaluate(() => { Sim.S.crisis = null; });
    await wait(p, 700);
    ok(await p.isHidden('#crisis'), '위기가 사라지면 카드도 닫힘');
    await p.evaluate(() => KWB.loadFrom('s1'));
    await wait(p);
    s = await state(p);
    ok(s.modal && s.c === 'rebel' && await p.evaluate(id => Sim.S.crisis.id === id, id0), '불러오자 같은 카드가 다시 뜸');

    console.log('5. 설정에서 끄기');
    ok(await p.evaluate(() => document.getElementById('crisison').checked), '설정에 켜짐으로 보임');
    await p.evaluate(() => { const c = document.getElementById('crisison'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); });
    await wait(p, 300);
    s = await state(p);
    ok(!s.modal && !s.c, '끄자 묻던 위기는 두고 보기로 넘어감');
    ok(!(await poke(p, 'king')), '꺼 두면 위기가 와도 묻지 않음');
    ok(await p.evaluate(() => localStorage.getItem('kwb-crisis') === '0'), '기기에 기억됨');
    await p.evaluate(() => { const c = document.getElementById('crisison'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.close();

    console.log('6. 휴대폰 화면');
    for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
      const mctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const m = await open(mctx, '#seed=4242');
      await m.evaluate(() => { for (let k = 0; k < 2000 && Sim.S.year < 30; k++) Sim.update(1 / 15); });
      await m.evaluate(() => { localStorage.setItem('kwb-crisis', '1'); Sim.setCrisisOn(true); let b = null; for (const f of Sim.S.facs.values()) if (!f.bandit && (!b || f.pop > b.pop)) b = f; Sim.S.myFid = b.id; });
      await poke(m, 'famine'); await wait(m);
      const fit = await m.evaluate(() => { const bs = [...document.querySelectorAll('#cr-pick .cr-opt')]; const box = document.querySelector('#crisis .mbox').getBoundingClientRect(); return { n: bs.length, all: bs.every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5 && r.top >= 0 && r.bottom <= innerHeight + 0.5 && r.height >= 40; }), box: [Math.round(box.top), Math.round(box.bottom), innerHeight] }; });
      ok(fit.n === 3 && fit.all, vp.width + '×' + vp.height + ': 세 단추가 화면 안에 들어오고 누를 만큼 큼 (카드 ' + fit.box.join('/') + ')');
      if (process.env.SHOTS_LOG) { const b = await m.screenshot({ type: 'jpeg', quality: 55 }); console.log('@@SHOT crisis-' + vp.width + 'x' + vp.height + ' ' + b.toString('base64')); }
      await m.close();
    }
    ok(errs.length === 0, '오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));
  } catch (e) { fails.push('예외: ' + e.message); console.log(e); }
  await browser.close(); srv.kill();
  if (fails.length) { console.log('\n실패 ' + fails.length + '개'); process.exit(1); }
  console.log('\n위기 때 신의 선택 점검 모두 통과');
})();
