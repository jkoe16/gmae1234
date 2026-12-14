'use strict';
// 한반도 월드박스 시뮬레이션 — 신의 시험 (v3.4)
// 한 판에 과제 하나를 걸고 이기거나 진다. 세 가지가 있다.
//   unify : 내 나라로 한반도 본토의 고을을 모두 차지한다 (200년)
//   hold  : 큰 적에게 몰린 나라를 신이 골라 맡기고, 50년 동안 지킨다. 그 적과의 전쟁은 스스로 끝나지 않는다 (신탁으로 화친은 된다)
//   kings : 요괴를 한 번도 부르지 않고, 시험을 받은 뒤 새로 선 왕국 10개가 한꺼번에 서 있게 한다 (KINGS_YEARS년)
//           세계가 저절로 흘러가면 새 세계에서 왕국 10개는 90년쯤 걸린다. 기한을 그보다 짧게 잡아 신이 거들어야 이루게 했다.
// 판정은 철마다 한 번 하고 rnd()를 쓰지 않는다. 시험이 없으면 아무것도 하지 않으므로 세계는 예전과 똑같이 흘러간다.
const TRIALS = {
  unify: { name: '반도 통일', years: 200, goal: '내 나라로 한반도 본토의 고을을 모두 차지하라', need: 'my' },
  hold: { name: '기울어 가는 나라 지키기', years: 50, goal: '무너져 가는 나라를 맡아 50년 동안 지켜라', need: 'none' },
  kings: { name: '요괴 없이 왕국 열 나라', years: 82, goal: '요괴를 부르지 말고, 시험을 받은 뒤 새로 선 왕국 10개가 함께 서게 하라', need: 'none' }
};
const TRIAL_KINGS = 10;
const TRIAL_UNIFY_MIN = 40; // 본토가 텅 빈 틈(기근·전란으로 고을이 몇 곳 안 남았을 때)에 거저 이루지 않게, 본토 고을이 이만큼은 있어야 통일로 친다
function onKorea(s) { return T.korea[Math.floor(s.y) * W + Math.floor(s.x)] === 1; }
// 본토 고을 가운데 내 나라 것의 수
function trialUnifyCount(fid) { let tot = 0, mine = 0; for (const s of S.sets.values()) { if (!onKorea(s)) continue; tot++; if (s.fid === fid) mine++; } return { tot, mine }; }
function trialKingCount(tr) { let k = 0; const pre = tr.pre || []; for (const f of S.facs.values()) if (!f.bandit && f.rank === 3 && pre.indexOf(f.id) < 0) k++; return k; }
// 무너져 가는 나라: 왕국이 되기 전이라도 마을 이상, 고을 둘 이상, 자기보다 1.5배 넘게 큰 적과 싸우는 중. 그중 가장 몰린 나라.
function trialHoldPick() {
  let best = null, bv = 0, foe = null;
  for (const f of S.facs.values()) {
    if (f.bandit || f.rank < 1 || setsOf(f).length < 2) continue;
    let en = 0, eo = null; for (const id in f.war) { const o = S.facs.get(+id); if (o && !o.bandit && (o.pop || 0) > en) { en = o.pop || 0; eo = o; } }
    const r = en / Math.max(1, f.pop || 0);
    if (r >= 1.5 && r <= 6 && (r > bv || (r === bv && best && f.id < best.id))) { bv = r; best = f; foe = eo; }
  }
  return best ? { f: best, r: bv, foe } : null;
}
function trialBind(f, why) {
  const tr = S.trial; tr.fid = f.id; tr.fname = Sim_facName(f); tr.y0 = S.year; tr.s0 = S.season; tr.phase = 'on'; S.myFid = f.id; S.myName = tr.fname;
  const [x, y] = capXY(f);
  news('trial', '신의 시험 · ' + TRIALS[tr.kind].name, tr.fname + why, x, y);
}
function startTrial(kind) {
  const D = TRIALS[kind]; if (!D) return { err: '없는 시험입니다.' };
  if (S.trial && !S.trial.res) return { err: '이미 시험을 치르는 중입니다.' };
  const tr = { id: (S.trialId = (S.trialId || 0) + 1), kind, fid: null, fname: '', y0: S.year, s0: S.season, years: D.years, phase: 'on', res: null, prog: 0, best: 0, k: 0 };
  S.trial = tr;
  if (kind === 'unify') {
    const f = S.myFid != null ? S.facs.get(S.myFid) : null;
    if (f && !f.bandit) trialBind(f, '이(가) 신의 시험을 받았다. "' + D.years + '년 안에 한반도를 하나로 묶어라."');
    else tr.phase = 'pick'; // 내 나라를 고르면 그때부터 잰다
  } else if (kind === 'hold') {
    const c = trialHoldPick();
    if (c) { tr.foe = c.foe.id; tr.foeName = Sim_facName(c.foe); trialBind(c.f, '이(가) ' + tr.foeName + '에 밀려 무너져 가고 있다. 신이 이 나라를 지키는 시험을 받았다. "' + D.years + '년을 버텨라." 적은 스스로 물러나지 않는다.'); }
    else tr.phase = 'wait'; // 몰린 나라가 나올 때까지 기다린다
  } else {
    tr.pre = []; for (const f of S.facs.values()) if (!f.bandit && f.rank === 3) tr.pre.push(f.id);
    news('trial', '신의 시험 · ' + D.name, '신이 시험을 받았다. "요괴를 부르지 말고, ' + D.years + '년 안에 새 왕국 ' + TRIAL_KINGS + '개가 함께 서게 하라."', null, null);
  }
  trialSeason(true);
  return { tr };
}
function quitTrial() { const tr = S.trial; if (!tr || tr.res) return false; trialEnd('quit', '시험을 그만두었다.'); return true; }
function trialEnd(res, why) {
  why = josa(why); const tr = S.trial; tr.res = res; tr.why = why; tr.y1 = S.year; tr.s1 = S.season;
  const R = S.trialRec || (S.trialRec = {}); const r = R[tr.kind] || (R[tr.kind] = { ok: 0, fail: 0, quit: 0, best: null }); r[res] = (r[res] || 0) + 1;
  if (res === 'ok') { const yrs = tr.y1 - tr.y0; if (r.best == null || yrs < r.best) r.best = yrs; }
  const H = S.trialHist || (S.trialHist = []); H.unshift({ kind: tr.kind, res, y0: tr.y0, y1: tr.y1, fname: tr.fname, why }); if (H.length > 20) H.pop();
  const f = tr.fid != null ? S.facs.get(tr.fid) : null, [x, y] = f ? capXY(f) : [null, null], D = TRIALS[tr.kind];
  if (res === 'ok') { news('trial', '신의 시험을 이루다 · ' + D.name, why, x, y); if (f) deed(f, '신의 시험을 이룸 · ' + D.name); }
  else if (res === 'fail') news('trial', '신의 시험에 지다 · ' + D.name, why, x, y);
  else log('신의 시험(' + D.name + ')을 그만두었다.', 'info');
}
function trialLeft(tr) { tr = tr || S.trial; if (!tr || tr.phase !== 'on') return null; return Math.max(0, tr.y0 + tr.years - S.year); }
// 철마다 (12-main의 마지막 철 조각). quick은 시험을 막 받았을 때 진행도만 채운다.
function trialSeason(quick) {
  const tr = S.trial; if (!tr || tr.res) return;
  const D = TRIALS[tr.kind];
  if (tr.phase === 'pick') { const f = S.myFid != null ? S.facs.get(S.myFid) : null; if (f && !f.bandit) trialBind(f, '이(가) 신의 시험을 받았다. "' + D.years + '년 안에 한반도를 하나로 묶어라."'); else return; }
  if (tr.phase === 'wait') { if (S.season !== 0 && !quick) return; const c = trialHoldPick(); if (!c) return; tr.foe = c.foe.id; tr.foeName = Sim_facName(c.foe); trialBind(c.f, '이(가) ' + tr.foeName + '에 밀려 무너져 가고 있다. 신이 이 나라를 지키는 시험을 받았다. "' + D.years + '년을 버텨라." 적은 스스로 물러나지 않는다.'); }
  const f = tr.fid != null ? S.facs.get(tr.fid) : null;
  const over = S.year >= tr.y0 + tr.years;
  if (tr.kind === 'unify') {
    if (!f) return quick ? undefined : trialEnd('fail', tr.fname + '이(가) 무너져 반도 통일의 꿈이 사라졌다.');
    tr.fname = Sim_facName(f);
    const c = trialUnifyCount(f.id); tr.prog = c.tot ? c.mine / c.tot : 0; tr.mine = c.mine; tr.tot = c.tot; if (tr.prog > tr.best) tr.best = tr.prog;
    if (c.tot >= TRIAL_UNIFY_MIN && c.mine === c.tot) return trialEnd('ok', tr.fname + '이(가) 본토의 고을 ' + c.tot + '곳을 모두 차지해 한반도를 하나로 묶었다. 시험을 받은 지 ' + (S.year - tr.y0) + '년 만이다.');
    if (over) return trialEnd('fail', D.years + '년이 지났지만 ' + tr.fname + '은(는) 본토 고을 ' + c.tot + '곳 가운데 ' + c.mine + '곳만 얻었다.');
  } else if (tr.kind === 'hold') {
    if (!f) return quick ? undefined : trialEnd('fail', tr.fname + '이(가) ' + (S.year - tr.y0) + '년 만에 무너졌다. 신도 지켜 내지 못했다.');
    tr.fname = Sim_facName(f); tr.prog = Math.min(1, (S.year - tr.y0) / tr.years); tr.best = tr.prog;
    if (over) return trialEnd('ok', tr.fname + '이(가) ' + tr.years + '년을 버텨 냈다. 무너져 가던 나라가 다시 일어섰다.');
  } else {
    const k = trialKingCount(tr); tr.k = k; tr.prog = k / TRIAL_KINGS; tr.kbest = Math.max(tr.kbest || 0, k); tr.best = tr.kbest / TRIAL_KINGS;
    if (k >= TRIAL_KINGS) return trialEnd('ok', '새 왕국 ' + k + '개가 함께 섰다. 요괴 없이 사람의 힘만으로 이룬 시대다. 시험을 받은 지 ' + (S.year - tr.y0) + '년 만이다.');
    if (over) return trialEnd('fail', D.years + '년 동안 새 왕국은 많아야 ' + tr.kbest + '개였다.');
  }
}
// 요괴를 부르면 '요괴 없이' 시험은 깨진다 (summonBeast에서 부른다)
function trialBeast() { const tr = S.trial; if (tr && !tr.res && tr.kind === 'kings') trialEnd('fail', '신이 요괴를 불러 시험이 깨졌다.'); }
Object.assign(Sim, { TRIALS, TRIAL_KINGS, TRIAL_UNIFY_MIN, startTrial, quitTrial, trialLeft, trialPoke: () => trialSeason(true) });
