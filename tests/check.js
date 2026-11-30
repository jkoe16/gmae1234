// 한반도 월드박스 자동 점검
// 게임을 실제 브라우저(헤드리스 Chromium)로 열어 아래를 확인한다. 하나라도 어긋나면 실패(종료 코드 1).
//  1. 오류 없이 켜진다 (스크립트 오류·콘솔 오류 없음)
//  2. 150년을 빨리 돌려도 오류가 없고, 고을·세력이 남아 있다
//  3. 한 걸음이 너무 오래 걸리지 않는다 (화면이 뚝 끊기는 원인)
//  4. 저장 → 불러오기 하면 세계가 저장 때와 똑같다
//  5. 2배속으로 실제 화면을 돌려 초당 프레임을 잰다 (참고용으로만 출력)
// 실행: npm test   (처음 한 번은 npx playwright install chromium 이 필요할 수 있다)
'use strict';
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const PORT = 3000 + Math.floor(Math.random() * 2000) + 1000;
const YEARS = +(process.env.CHECK_YEARS || 150);
const STEP_LIMIT_MS = +(process.env.CHECK_STEP_MS || 150); // CI 기계는 느리므로 넉넉하게
const fails = [];
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fails.push(msg); };

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: Object.assign({}, process.env, { PORT: String(PORT) }), stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const errs = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const open = async hash => {
      const p = await ctx.newPage();
      p.on('pageerror', e => errs.push('스크립트 오류: ' + e.message));
      p.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text()) && !/ERR_(NAME|INTERNET|CONNECTION|TUNNEL|PROXY)/.test(m.text())) errs.push('콘솔 오류: ' + m.text()); });
      await p.goto('http://localhost:' + PORT + '/' + (hash || ''));
      if (process.env.CHECK_DEBUG) p.on('console', m => console.log('   [page]', m.type(), m.text()));
      await p.waitForFunction(() => window.KWB && typeof Sim !== 'undefined' && Sim.S && Sim.S.sets.size > 0 && !document.getElementById('boot'), null, { timeout: 90000 });
      return p;
    };

    console.log('1. 켜기');
    const p = await open('#seed=20261130');
    await p.waitForTimeout(1500);
    ok(errs.length === 0, '오류 없이 켜짐' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));
    ok(await p.evaluate(() => Sim.S.sets.size >= 40), '처음 부족들이 자리 잡음');

    console.log('2. ' + YEARS + '년 빨리 돌리기');
    await p.evaluate(() => document.querySelector('[data-speed="0"]').click());
    const r = await p.evaluate(years => {
      const steps = []; let k = 0, prev = Sim.S.timer;
      while (k < years * 4) { const t = performance.now(); Sim.update(1 / 15); steps.push(performance.now() - t); if (Sim.S.timer < prev) k++; prev = Sim.S.timer; }
      steps.sort((a, b) => a - b); const q = f => +steps[Math.floor(steps.length * f)].toFixed(1);
      const t = Sim.totals();
      return { year: Sim.S.year, n: steps.length, avg: +(steps.reduce((a, b) => a + b, 0) / steps.length).toFixed(2), p99: q(0.99), max: +steps[steps.length - 1].toFixed(1), sets: t.sets, facs: t.facs, armies: t.armies, ships: t.ships };
    }, YEARS);
    console.log('    ' + JSON.stringify(r));
    ok(errs.length === 0, YEARS + '년 동안 오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));
    ok(r.sets > 100 && r.facs > 3, '고을 ' + r.sets + '곳 · 세력 ' + r.facs + '곳이 남아 있음');

    console.log('3. 한 걸음 시간');
    ok(r.max < STEP_LIMIT_MS, '가장 오래 걸린 걸음 ' + r.max + 'ms (기준 ' + STEP_LIMIT_MS + 'ms 미만) · 평균 ' + r.avg + 'ms · 99% ' + r.p99 + 'ms');

    console.log('4. 저장 → 불러오기');
    const sig = () => { const S = Sim.S; let h = 0; for (const s of S.sets.values()) h = (h * 31 + Math.round(s.pop * 10) + s.fid * 7 + Math.round(s.x * 100)) | 0; for (const a of S.armies) h = (h * 31 + Math.round(a.x * 100) + Math.round(a.size)) | 0; let o = 0; for (let i = 0; i < S.owner.length; i += 7) o = (o * 31 + S.owner[i]) | 0; return [S.year, S.season, S.sets.size, S.facs.size, S.armies.length, S.ships.length, h, o].join(','); };
    const saved = await p.evaluate(() => KWB.saveTo('s3', true));
    ok(saved === true, '저장됨');
    const before = await p.evaluate(sig);
    const p2 = await open();
    const loaded = await p2.evaluate(() => KWB.loadFrom('s3'));
    const after = await p2.evaluate(sig);
    ok(loaded === true && before === after, '불러온 세계가 저장 때와 같음');
    await p2.evaluate(() => { for (let i = 0; i < 300; i++) Sim.update(1 / 15); });
    ok(errs.length === 0, '불러온 뒤 이어서 돌려도 오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));
    await p2.close();

    console.log('5. 2배속 화면 (참고)');
    await p.evaluate(() => document.querySelector('[data-speed="2"]').click());
    await p.waitForTimeout(2000);
    const fps = await p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(f); else res(+(n * 1000 / (performance.now() - t0)).toFixed(1)); })(); }));
    console.log('    초당 ' + fps + '프레임 (헤드리스 브라우저라 실제 기기와 다를 수 있음)');
    ok(errs.length === 0, '화면을 돌리는 동안 오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));

    console.log('6. 내 나라·역사·업적');
    const h = await p.evaluate(() => { let b = null; for (const f of Sim.S.facs.values()) if (!f.bandit && (!b || f.pop > b.pop)) b = f; Sim.S.myFid = b.id; return { snaps: (Sim.S.snaps || []).length, chron: (Sim.S.chron || []).length }; });
    ok(h.snaps >= YEARS / 2 - 2 || h.snaps >= 100, '영토 변화 기록 ' + h.snaps + '장');
    ok(h.chron > 0, '연표 ' + h.chron + '건');
    await p.waitForTimeout(1200);
    ok(await p.evaluate(() => !document.getElementById('mychip').hidden), '내 나라 표시가 지도에 뜸');
    for (const t of ['chron', 'replay', 'ach']) { await p.evaluate(tab => { document.getElementById('open-hist').click(); document.querySelector('[data-ht="' + tab + '"]').click(); }, t); await p.waitForTimeout(300); }
    await p.evaluate(() => document.getElementById('rp-play').click()); await p.waitForTimeout(1000);
    await p.evaluate(() => document.getElementById('close-hist').click());
    ok(errs.length === 0, '역사 창(연표·영토 변화·업적)을 열어도 오류 없음' + (errs.length ? ' — ' + errs.slice(0, 3).join(' / ') : ''));

    console.log('7. 인터넷 없이 켜기');
    const fs = require('fs'), pub = path.join(__dirname, '..', 'public');
    const sw = fs.readFileSync(path.join(pub, 'sw.js'), 'utf8'), core = new Set((/const CORE = \[([\s\S]*?)\];/.exec(sw) || ['', ''])[1].match(/'[^']+'/g).map(x => x.slice(1, -1)));
    const walk = d => fs.readdirSync(path.join(pub, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
    const missing = walk('').map(f => f.split(path.sep).join('/')).filter(f => f !== 'sw.js' && !core.has(f));
    ok(missing.length === 0, '게임 파일이 모두 기기 사본 목록(sw.js)에 있음' + (missing.length ? ' — 빠짐: ' + missing.join(', ') : ''));
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500);
    await ctx.setOffline(true);
    const p3 = await open('#seed=1');
    ok(await p3.evaluate(() => Sim.S.sets.size > 0), '인터넷을 끊어도 게임이 켜짐');
    await ctx.setOffline(false);
  } catch (e) {
    fails.push(String(e && e.stack || e)); console.error(e);
  } finally {
    await browser.close(); srv.kill();
  }
  console.log(fails.length ? '\n실패 ' + fails.length + '건' : '\n모두 통과');
  process.exit(fails.length ? 1 : 0);
})();
