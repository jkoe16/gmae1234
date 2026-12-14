'use strict';
// 한반도 월드박스 시뮬레이션 — 작전계획 (합동 공격·상륙 작전·개척 원정)
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- operations (작전계획: 합동 공격 · 상륙 작전 · 개척 원정) ----------
const OP_KIND = { joint: '합동 공격', amph: '상륙 작전', colony: '개척 원정' };
const OP_W = ['백두', '한라', '청룡', '백호', '주작', '현무', '천둥', '벼락', '비룡', '맹호', '철벽', '파도', '해일', '태풍', '은하', '북두', '삼족오', '봉황', '해동', '새벽', '달빛', '무궁', '태백', '불새', '검은매', '흰수리', '쇠뿔', '화살비', '물안개', '동풍'];
function opName(kind) { const w = pick(OP_W); return kind === 'amph' ? w + ' 상륙작전' : kind === 'colony' ? w + ' 원정' : w + ' 작전'; }
function opOf(a) { if (!a || !a.op || !S.ops) return null; for (const o of S.ops) if (o.id === a.op) return o; return null; }
function sigm(x) { return 1 / (1 + Math.exp(-x)); }
// 공격력 E가 방어력 D의 1.15배를 넘어야 성이 떨어진다. 싸움의 운(±15%)을 감안한 대략의 승산
function winP(E, D) { return clamp(sigm((E / Math.max(1, D * 1.15) - 1) * 5.5), 0.02, 0.98); }
function defSupport(t) { let d = 0; for (const o of S.sets.values()) if (o.id !== t.id && o.fid === t.fid && o.castle && o.garrison > 6 && Math.hypot(o.x - t.x, o.y - t.y) < 14) d += o.garrison * (o.post === 'def' ? 0.6 : 0.4); return d; }
function sectorsOf(pts, t) { const s = new Set(); for (const p of pts) { const an = Math.atan2(p.y - t.y, p.x - t.x); s.add(((Math.floor((an + Math.PI) / (Math.PI / 2)) % 4) + 4) % 4); } return s.size; }
// 협공 보너스: 방향이 하나 늘 때마다 +12%, 부대가 하나 늘 때마다 +4% (최대 +45%)
function flankM(nArmies, nSec) { return clamp(1 + 0.12 * Math.max(0, nSec - 1) + 0.04 * Math.max(0, nArmies - 1), 1, 1.45); }
function planPow(f, size) { return size * 1.2 * (ft(f, 'martial') ? 1.12 : 1) * ((f.treasury > 0 || f.rank < 3) ? 1 : 0.8) * (0.92 + 0.16 * clamp(((f.gdpPc || 0) - 6) / 6, 0, 1)); }
function opMain(op) { return S.armies.filter(a => a.op === op.id && a.opRole === 'main' && a.state !== 'dead' && a.state !== 'return'); }
function opLog(op, msg, kind) { msg = josa(msg); op.notes.push({ y: S.year, s: S.season, msg }); if (op.notes.length > 8) op.notes.shift(); log(msg, kind || 'war'); }
function newOp(f, kind, t, o) { const op = Object.assign({ id: ++S.opidc, fid: f.id, kind, tid: t ? t.id : -1, tname: t ? setName(t) : '', tfid: t ? t.fid : -1, tx: t ? t.x : 0, ty: t ? t.y : 0, name: opName(kind), stage: 'muster', t0: S.clock, y0: S.year, p: 0, pNow: 0, n: 0, size: 0, size0: 0, lead: -1, leadName: '', notes: [], sec: 1 }, o || {}); S.ops.push(op); return op; }
function opCount(f, kind) { let n = 0; for (const o of S.ops) if (!o.done && o.fid === f.id && (!kind || o.kind === kind)) n++; return n; }
function opTargeted(tid) { return S.ops.some(o => !o.done && o.tid === tid); }
function stagePoint(t, from, R) {
  const dx = from.x - t.x, dy = from.y - t.y, d = Math.hypot(dx, dy) || 1;
  for (const r of [R, R - 1.5, R + 1.5, R - 3]) { const j = nearestWalk(t.x + dx / d * r, t.y + dy / d * r); if (j >= 0 && T.comp[j] === t.comp) return [j % W + 0.5, ((j / W) | 0) + 0.5]; }
  return null;
}
function armyFrom(f, s, am, ag) {
  if (s.castle) return s.outpost ? (s.post === 'atk' && s.garrison >= 22 ? Math.floor(s.garrison * 0.6) : 0) : (s.garrison >= 24 ? Math.floor(s.garrison * 0.6 * Math.min(1.4, am)) : 0);
  if (s.pop < 40) return 0;
  return Math.floor(Math.min(s.pop * 0.35, s.pop * (0.14 + 0.12 * ag) * am * (f.rank === 3 ? 1.45 : 1.15)));
}
function pickLead(arr) { let L = null, ls = -1; for (const a of arr) { const v = (a.cmd.king ? 5 : 0) + (a.cmd.skill || 1) + a.size * 0.002; if (v > ls) { ls = v; L = a; } } return L; }
// --- 육상 합동 공격 작전 ---
// 목표 하나에 대해 가까운 출병 고을(srcs) 중 최대 perAxis곳을 골라 승산을 따진다
function jointTarget(f, srcs, slots, perAxis, R, avoid) {
  let best = null;
  for (const t of S.sets.values()) {
    if (!f.war[t.fid] || t.fid === f.id || opTargeted(t.id)) continue;
    if (!(t.castle || t.capital || t.pop >= 45 || t.han || t.port)) continue;
    if (avoid && avoid.some(o => dist(o, t) < 7)) continue; // 다른 축과 같은 성을 노리지 않는다
    const c = jointEval(f, srcs, slots, perAxis, R, t, false);
    if (c && (!best || c.sc > best.sc)) best = c;
  }
  return best;
}
// 목표 하나의 승산과 점수. loose: 신탁 목표는 한 군으로도 넉넉해도 합동 작전으로 친다
function jointEval(f, srcs, slots, perAxis, R, t, loose) {
  const near = srcs.filter(([s]) => s.comp === t.comp && dist(s, t) <= R).sort((p, q) => (q[1] / (dist(q[0], t) + 8)) - (p[1] / (dist(p[0], t) + 8))).slice(0, Math.min(perAxis, slots));
  if (near.length < 2) return null;
  const D = defend(t) * 1.05 + defSupport(t);
  const single = winP(planPow(f, near[0][1]), D);
  let tot = 0; for (const [, z] of near) tot += z;
  const sec = sectorsOf(near.map(x => x[0]), t);
  const E = planPow(f, tot) * flankM(near.length, sec);
  const p = winP(E, D);
  if (!loose && p < single + 0.12) return null; // 한 군으로도 넉넉하면 굳이 합동 작전을 짜지 않는다
  const val = (t.pop * 2 + (t.castle ? 90 : 0) + (t.capital ? 120 : 0) + t.wealth * 0.3 + (t.port ? 40 : 0)) * (t.han ? 2.5 : 1);
  const sc = p * val / (near.reduce((x, [s]) => x + dist(s, t), 0) / near.length + 10);
  return { t, near, p, E, D, sc, sec };
}
// 큰 왕국은 한 번에 여러 축으로 나눠 여러 성을 동시에 친다 (대공세). 축마다 하나의 작전이 되고 같은 이름(제1축·제2축…)을 쓴다.
function planJointOp(f, sets, slots) {
  if (f.rank < 2 || slots < 2 || !Object.keys(f.war).length) return 0;
  const big = f.rank === 3 && f.n >= 10, maxOps = big ? 3 : (f.rank === 3 ? 2 : 1);
  if (opCount(f, 'joint') >= maxOps) return 0;
  const ag = aggr(f), am = armyMult(f);
  let orT = oracleTake(f); if (orT && opTargeted(orT.id)) orT = null; // 신탁 목표가 있으면 망설이지 않고 그곳부터 본다
  if (!orT && rnd() > 0.3 + 0.4 * ag) return 0;
  const srcs = []; for (const s of sets) if (s.cd <= 0 && !s.build) { const z = armyFrom(f, s, am, ag); if (z >= 10) srcs.push([s, z]); }
  if (srcs.length < 2) return 0;
  const R = 22 + 8 * f.rank, perAxis = f.rank === 3 ? 6 : 4, need = clamp(0.62 - 0.28 * ag, 0.38, 0.6);
  const ops = [], targets = [], usedSrc = new Set(); let total = 0, base = null;
  while (slots - total >= 2 && opCount(f, 'joint') < maxOps) {
    const avail = srcs.filter(([s]) => !usedSrc.has(s.id)); if (avail.length < 2) break;
    let best = null, orc = false;
    if (orT && !ops.length) { const c = jointEval(f, avail, slots - total, perAxis, R + 16, orT, true); if (c && c.p >= Math.max(0.3, need - 0.2)) { best = c; orc = true; } } // 신탁: 더 멀리서, 더 낮은 승산에도 나선다
    if (orT && !ops.length && !best && rnd() > 0.3 + 0.4 * ag) break;
    if (!best) best = jointTarget(f, avail, slots - total, perAxis, R, targets);
    if (!best || (!orc && best.p < need + (ops.length ? 0.05 : 0))) break; // 승산이 낮으면 작전을 미룬다 (둘째 축부터는 조금 더 깐깐하게)
    const t = best.t; if (!base) base = opName('joint');
    const op = newOp(f, 'joint', t, { p: best.p, pNow: best.p, E: best.E, D: best.D, sec: best.sec, name: ops.length ? base + ' 제' + (ops.length + 1) + '축' : base, camp: base, phase: 1, taken: [] });
    if (ops.length === 1) ops[0].name = base + ' 제1축';
    total += launchJoint(f, sets, op, best);
    for (const [s] of best.near) usedSrc.add(s.id);
    ops.push(op); targets.push(t);
    if (!big) break;
  }
  if (!ops.length) return 0;
  for (const op of ops) {
    const tf = S.facs.get(op.tfid);
    const msg = f.base + '이(가) ' + op.name + '을(를) 세웠다. ' + (tf ? tf.base + '의 ' : '') + op.tname + '을(를) ' + op.n + '개 군 ' + Math.round(op.size) + '명으로 ' + op.sec + '방향에서 협공한다. 총사령관 ' + op.leadName + ', 예상 성공률 ' + Math.round(op.p * 100) + '%' + (op.feintT ? ' · 양동군이 ' + op.feintT + '을(를) 견제' : '') + (op.cutOn ? ' · 별동대가 보급로를 끊음' : '') + '. 성을 떨어뜨리면 재정비해 다음 성으로 진격한다.';
    opLog(op, msg, 'war');
  }
  if (ops.length >= 2) {
    const tot = ops.reduce((x, o) => x + o.size, 0);
    news('op', base + ' 대공세 · ' + ops.length + '축 동시 공격', f.base + '이(가) ' + Math.round(tot) + '명을 ' + ops.length + '갈래로 나눠 ' + ops.map(o => o.tname).join('·') + '을(를) 한꺼번에 친다. 축마다 성을 떨어뜨리면 재정비해 다음 성으로 밀고 들어간다.', ops[0].tx, ops[0].ty);
  } else if (ops[0].size >= 40 || f.rank === 3) news('op', ops[0].name + ' 개시 · ' + ops[0].tname, ops[0].notes[ops[0].notes.length - 1].msg, ops[0].tx, ops[0].ty);
  return total;
}
// 작전 하나에 군대를 내보낸다: 본대는 방향별 집결지로, 군이 셋 이상이면 양동군, 운이 닿으면 보급로를 끊을 별동대
function launchJoint(f, sets, op, best) {
  const t = best.t, used = [];
  for (const [s, size] of best.near) {
    const sp = stagePoint(t, s, 6.5);
    launch(s, f, 'conquer', size, t); const a = S.armies[S.armies.length - 1];
    a.op = op.id; a.opRole = 'main'; if (sp) { a.rx = sp[0]; a.ry = sp[1]; }
    used.push(a);
  }
  const L = pickLead(used); op.lead = L.id; op.leadName = L.cmd.title + ' ' + L.cmd.name;
  // 양동: 군이 셋 이상이면 가장 작은 군이 이웃 고을을 쳐서 적의 원군을 묶는다
  if (used.length >= 3 && rnd() < 0.55) {
    const fa = used.filter(x => x !== L).sort((p, q) => p.size - q.size)[0]; let f2 = null, fd = 1e9;
    for (const o of S.sets.values()) { if (o.fid !== t.fid || o.id === t.id || o.comp !== t.comp) continue; const d = dist(o, t); if (d < 16 && d < fd && defend(o) < fa.size * 1.6) { fd = d; f2 = o; } }
    if (f2) { fa.opRole = 'feint'; fa.tid = f2.id; fa.kind = 'raid'; fa.rx = null; op.feintT = setName(f2); op.feint = fa.id; }
  }
  // 별동대: 목표로 들어가는 보급로를 끊는다
  let cut = false; if (S.roads && rnd() < 0.6) { const before = S.armies.length; tryCutFor(f, sets, t); if (S.armies.length > before) { const c = S.armies[S.armies.length - 1]; c.op = op.id; c.opRole = 'cut'; cut = true; } }
  op.cutOn = cut;
  const mains = used.filter(a => a.opRole === 'main'); op.n = mains.length; op.size = op.size0 = mains.reduce((x, a) => x + a.size, 0);
  return used.length + (cut ? 1 : 0);
}
// --- 진격 이어가기: 성을 떨어뜨린 본대는 그 성에서 재정비한 뒤, 승산이 서면 가까운 다음 성으로 밀고 들어간다 ---
const OP_PHASES = 4, REGROUP_T = 10;
// 작전 본대가 목표를 차지했을 때 흩어지지 않고 그 자리에 모인다 (decideNext·행군에서 부른다)
function opRegroupArmy(a) {
  const op = opOf(a); if (!op || op.done || op.kind !== 'joint' || a.opRole !== 'main') return false;
  a.state = 'muster'; a.rx = null; a.stuck = 0; return true;
}
function opBeginRegroup(op, F, t) {
  op.taken = op.taken || []; op.taken.push(op.tname); op.stage = 'regroup'; op.tr = S.clock;
  for (const a of S.armies) if (a.op === op.id && a.opRole === 'main' && (a.state === 'march' || a.state === 'siege' || a.state === 'hold' || a.state === 'muster')) { a.state = 'muster'; a.rx = null; a.stuck = 0; }
  opLog(op, F.base + '의 ' + op.name + ': ' + op.tname + '을(를) 떨어뜨렸다. 본대가 성안에서 군량을 채우고 대오를 정비한다. (' + op.taken.length + '곳째)');
}
// 재정비가 끝나면 다음 목표를 고른다. 못 고르면 작전을 마친다.
function opNextTarget(op, F, from) {
  const main = opMain(op); if (!main.length) return false;
  if ((op.phase || 1) >= OP_PHASES) return false;
  const ag = aggr(F), mor = main.reduce((x, a) => x + a.morale, 0) / main.length, sup = main.reduce((x, a) => x + a.supply, 0) / main.length;
  if (mor < 45 || sup < 35) return false; // 지치고 굶주린 군대는 더 밀고 나가지 않는다
  let E = 0; for (const a of main) E += a.size * armyPow(a) * 1.15;
  const R = 16 + 4 * F.rank; let best = null;
  for (const t of S.sets.values()) {
    if (!F.war[t.fid] || t.fid === F.id || t.comp !== from.comp || opTargeted(t.id)) continue;
    const d = dist(from, t); if (d > R) continue;
    const D = defend(t) * 1.05 + defSupport(t), p = winP(E * flankM(main.length, Math.min(main.length, 2)), D);
    if (p < clamp(0.55 - 0.2 * ag, 0.4, 0.55)) continue;
    const val = (t.pop * 2 + (t.castle ? 90 : 0) + (t.capital ? 120 : 0) + t.wealth * 0.3 + (t.port ? 40 : 0) + 20) * (t.han ? 2.5 : 1);
    const sc = p * val / (d + 8);
    if (!best || sc > best.sc) best = { t, p, D, sc };
  }
  if (!best) return false;
  const t = best.t, tf = S.facs.get(t.fid);
  Object.assign(op, { tid: t.id, tname: setName(t), tfid: t.fid, tx: t.x, ty: t.y, stage: 'muster', t0: S.clock, p: best.p, pNow: best.p, D: best.D, phase: (op.phase || 1) + 1, feint: null, feintT: null });
  for (const a of main) { a.tid = t.id; a.kind = 'conquer'; a.state = 'march'; a.stuck = 0; const sp = stagePoint(t, a, 6.5); a.rx = sp ? sp[0] : null; a.ry = sp ? sp[1] : null; }
  op.sec = sectorsOf(main.map(a => ({ x: a.rx != null ? a.rx : a.x, y: a.ry != null ? a.ry : a.y })), t);
  const msg = F.base + '의 ' + op.name + ': 재정비를 마친 본대 ' + main.length + '개 군 ' + Math.round(main.reduce((x, a) => x + a.size, 0)) + '명이 ' + (tf ? tf.base + '의 ' : '') + op.tname + '(으)로 진격한다. (' + op.phase + '단계 · 승산 ' + Math.round(best.p * 100) + '%)';
  opLog(op, msg); if (op.phase === 2 && (F.rank === 3 || main.length >= 3)) news('op', op.name + ', 다음 목표 ' + op.tname, msg, t.x, t.y);
  return true;
}
// 작전 중인 군대는 아직 오는 아군이 있거나 총사령관이 있으면 마지막 돌격을 미룬다
function opHold(a, t) {
  const op = opOf(a); if (!op || op.tid !== t.id) return false;
  if (op.stage !== 'assault') return S.clock - op.t0 < 60; // 아직 집결·상륙 중: 먼저 닿은 군은 에워싸고 기다린다
  if (S.clock - op.ta > 16) return false;
  if (S.ships.some(sh => sh.op === op.id && sh.army && !sh.dead)) return true;
  for (const b of S.armies) {
    if (b === a || b.op !== op.id || b.opRole !== 'main') continue;
    if ((b.state === 'march' || b.state === 'breach' || b.state === 'melee' || b.state === 'muster') && dist(b, t) < 20) return true;
    if (b.id === op.lead && a.id !== op.lead && b.state === 'siege' && b.tid === t.id) return true;
  }
  return false;
}
// --- 상륙 작전 ---
function seaNear(x, y, R) { const cx = Math.floor(x), cy = Math.floor(y); let best = -1, bd = 1e9; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const xx = cx + dx, yy = cy + dy; if (!inb(xx, yy)) continue; const i = yy * W + xx; if (!T.ocean[i]) continue; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } } return best; }
function beachesFor(t, n) {
  // 목표 둘레에서 뭍에 맞닿은 바다 칸을 서로 떨어지게 골라 여러 갈래로 내린다
  const out = [], cand = []; const cx = Math.floor(t.x), cy = Math.floor(t.y);
  for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) { const x = cx + dx, y = cy + dy; if (!inb(x, y)) continue; const i = y * W + x; if (!T.ocean[i] || T.sdist[i] !== 1) continue; const d = Math.hypot(dx, dy); if (d < 2 || d > 8) continue; const j = nearestWalk(x + 0.5, y + 0.5); if (j < 0 || T.comp[j] !== t.comp) continue; cand.push([i, d]); }
  cand.sort((p, q) => p[1] - q[1]);
  for (const [i] of cand) { if (out.length >= n) break; const x = i % W, y = (i / W) | 0; if (out.some(k => Math.hypot(k % W - x, ((k / W) | 0) - y) < 3.5)) continue; out.push(i); }
  if (!out.length && t.dock >= 0) out.push(t.dock);
  return out;
}
function loadTroops(F, sh, max) {
  const home = S.sets.get(sh.home); if (!home || home.fid !== F.id) return null;
  let size = 0; const take = [];
  const pool = [home].concat(setsOf(F).filter(o => o !== home && o.comp === home.comp && !o.outpost && o.cd <= 0 && dist(o, home) < 11));
  for (const o of pool) { if (size >= max) break; const can = o.castle ? Math.max(0, o.garrison - 12) * 0.5 : (o.pop >= 45 ? o.pop * 0.28 : 0); const z = Math.min(can, max - size); if (z >= 4) { take.push([o, z]); size += z; } }
  return size >= 14 ? { size, take } : null;
}
function planAmphOp(f, sets) {
  if (opCount(f, 'amph') >= 1) return false;
  const idle = S.ships.filter(sh => sh.fid === f.id && sh.type === 'land' && sh.state === 'dock' && !sh.op && !sh.army && !sh.colony && sh.hp >= sh.maxhp * 0.7);
  if (!idle.length) return false;
  const war = Object.keys(f.war).length > 0, ag = aggr(f);
  let orT = oracleTake(f); if (orT && (orT.dock < 0 || opTargeted(orT.id) || sets.some(o => o.comp === orT.comp))) orT = null; // 신탁 목표가 바다 건너면 상륙 작전으로 친다
  if (!orT) {
    if (!war && !(ag > 0.45 && (f.island || rnd() < 0.3))) return false;
    if (rnd() > 0.45 + 0.4 * ag) return false;
  }
  const loads = []; for (const sh of idle) { const L = loadTroops(f, sh, SHIPS.land.cap); if (L) loads.push([sh, L]); }
  if (!loads.length) return false;
  const escorts = S.ships.filter(sh => sh.fid === f.id && sh.type === 'war' && !sh.op && (sh.state === 'dock' || sh.state === 'patrol') && sh.hp > sh.maxhp * 0.6);
  let best = null;
  for (const t of S.sets.values()) {
    if (orT && t !== orT) continue;
    if (t.fid === f.id || t.fid === S.bid || t.dock < 0 || opTargeted(t.id)) continue;
    const tf = S.facs.get(t.fid); if (!tf || f.truce[t.fid] > S.year) continue;
    const atWar = !!f.war[t.fid], across = !sets.some(o => o.comp === t.comp);
    if (!atWar && !(across && ag > 0.45)) continue;
    const L2 = loads.map(([sh, L]) => [sh, L, Math.hypot(t.x - sh.x, t.y - sh.y)]).filter(x => x[2] < 110).sort((p, q) => p[2] - q[2]).slice(0, 8); // 대규모 상륙: 상륙선 8척까지 한꺼번에
    if (!L2.length) continue;
    let foeWar = 0; for (const o of S.ships) if (o.type === 'war' && o.fid === t.fid && Math.hypot(o.x - t.x, o.y - t.y) < 35) foeWar++;
    const nEsc = Math.min(escorts.slice(0, 4).reduce((n, o) => n + (o.hulls || 1), 0), 8); // 함대는 여러 척 몫으로 센다
    const lossF = clamp(0.14 * foeWar - 0.09 * nEsc, 0, 0.6); // 적 판옥선에 길목에서 잃을 몫
    const troops = L2.reduce((x, [, L]) => x + L.size, 0);
    const E = planPow(f, troops) * (1 - lossF) * 0.9 * flankM(L2.length, Math.min(3, L2.length)) + nEsc * 6;
    const D = defend(t) * 1.05 + defSupport(t);
    const p = winP(E, D);
    const val = (t.pop * 2 + t.wealth * 0.2 + (t.capital ? 90 : 0) + (t.port ? 40 : 0) + (t.yard ? 80 : 0)) * (t.han ? 2.5 : 1) * (across ? 2 : 1);
    const sc = p * val / (L2[0][2] + 20);
    if (!best || sc > best.sc) best = { t, L2, p, E, D, sc, nEsc, foeWar, lossF };
  }
  if (!best) return false;
  const thr = clamp(0.6 - 0.25 * ag, 0.38, 0.6) - (orT ? 0.15 : 0);
  if (best.p < thr) { if (best.p > thr - 0.25) f.wantLand = S.year + 3; return false; } // 배가 모자라 승산이 낮으면 상륙선을 더 짓는다
  const t = best.t, tf = S.facs.get(t.fid);
  if (!f.war[t.fid]) declareWar(f, tf, '바다를 건너 허를 찌르기로 했다.');
  const op = newOp(f, 'amph', t, { stage: 'load', p: best.p, pNow: best.p, E: best.E, D: best.D, foeWar: best.foeWar, sec: Math.min(3, best.L2.length) });
  const beaches = beachesFor(t, Math.min(3, best.L2.length));
  const lead = best.L2[0][0], dd = Math.hypot(t.x - lead.x, t.y - lead.y) || 1, k0 = Math.min(10, dd * 0.3);
  let wp = seaNear(lead.x + (t.x - lead.x) / dd * k0, lead.y + (t.y - lead.y) / dd * k0, 5); if (wp < 0) wp = seaNear(lead.x, lead.y, 4);
  op.wp = wp; op.beaches = beaches; op.sec = Math.max(1, beaches.length);
  const armies = []; let k = 0;
  for (const [sh] of best.L2) {
    const L3 = loadTroops(f, sh, SHIPS.land.cap); if (!L3) continue;
    const [s0, z0] = L3.take[0]; launch(s0, f, 'conquer', z0, t); const a = S.armies.pop();
    for (let q = 1; q < L3.take.length; q++) { const [o, z] = L3.take[q]; if (o.castle) o.garrison -= z; else o.pop -= z; o.cd = Math.max(o.cd, 3); a.size += z; }
    a.size0 = a.size; a.state = 'embark'; a.op = op.id; a.opRole = 'main';
    sh.army = a; sh.op = op.id; sh.to = t.id; sh.beach = beaches.length ? beaches[k % beaches.length] : t.dock; sh.wp = wp >= 0 ? wp : null; sh.state = 'sail'; sh.stuck = 0;
    armies.push(a); k++;
  }
  if (!k) { op.done = true; return false; }
  let e = 0; for (const sh of escorts) { if (e >= Math.min(4, Math.max(1, k))) break; sh.op = op.id; sh.state = 'escort'; sh.to = t.id; e++; }
  f.navEscort = { id: t.id, t: S.clock };
  const L = pickLead(armies); op.lead = L.id; op.leadName = L.cmd.title + ' ' + L.cmd.name;
  op.n = k; op.esc = e; op.size = op.size0 = armies.reduce((x, a) => x + a.size, 0);
  const msg = f.base + '이(가) ' + op.name + '을(를) 세웠다. 상륙선 ' + k + '척에 군사 ' + Math.round(op.size) + '명을 싣고' + (e ? ' 판옥선 ' + e + '척의 호위를 받으며' : '') + ' ' + (tf ? tf.base + '의 ' : '') + op.tname + ' 해안에 ' + beaches.length + '갈래로 내린다. 총사령관 ' + op.leadName + ', 예상 성공률 ' + Math.round(op.p * 100) + '%' + (best.foeWar ? ' · 적 판옥선 ' + best.foeWar + '척이 바닷길을 지킨다' : '') + '.';
  opLog(op, msg, 'war'); news('op', op.name + ' 개시 · ' + op.tname, msg, t.x, t.y);
  return true;
}
function amphStep(op, F, t, main, afloat) {
  if (op.stage === 'load') {
    const going = S.ships.filter(sh => sh.op === op.id && sh.type === 'land' && sh.army && !sh.dead);
    const waiting = going.filter(sh => sh.state === 'opwait').length;
    if ((going.length && waiting === going.length) || S.clock - op.t0 > 28) {
      op.stage = 'cross'; op.tc = S.clock;
      for (const sh of going) { sh.wp = null; if (sh.state === 'opwait') sh.state = 'sail'; }
      opLog(op, F.base + '의 ' + op.name + ': 상륙선 ' + going.length + '척이 바다 위에 모여 ' + op.tname + '(으)로 뱃머리를 돌렸다.' + (op.esc ? ' 판옥선 ' + op.esc + '척이 앞뒤를 지킨다.' : ''));
    }
  } else if (op.stage === 'cross') { if (S.clock - op.tc > 70) endOp(op, 'fail', '바다를 건너지 못함'); }
  else if (op.stage === 'land') {
    if (!afloat.length || S.clock - op.landT > 12) {
      op.stage = 'assault'; op.ta = S.clock;
      for (const a of main) { a.rx = null; if (a.state === 'muster') { a.state = 'march'; a.stuck = 0; } }
      const msg = F.base + '의 ' + op.name + ': ' + main.length + '개 부대 ' + Math.round(main.reduce((x, a) => x + a.size, 0)) + '명이 해안에 교두보를 세우고 ' + op.tname + '(으)로 진격한다.';
      opLog(op, msg); news('op', op.tname + ' 해안 상륙', msg, op.tx, op.ty);
      for (const sh of S.ships) if (sh.op === op.id && sh.type === 'war') { sh.op = null; sh.state = 'raid'; sh.to = t.id; sh.bT = 0; } // 호위 판옥선은 포구를 두들겨 돕는다
    }
  }
}
// --- 개척 원정: 상륙선에 백성을 태워 바다 건너 빈 땅(탐라·산동·요동·왜 등)에 고을을 세운다 ---
function colonySpots() { if (T.colSpots) return T.colSpots; const out = []; for (let y = 2; y < H - 2; y += 2) for (let x = 2; x < W - 2; x += 2) { const i = y * W + x; if (!T.build[i] || T.fert[i] < 0.22 || T.cdist[i] > 3) continue; if (findDock(x, y) < 0) continue; out.push(i); } T.colSpots = out; return out; }
function regionOf(x, y) { const lat = GEO.LAT0 - y / H * (GEO.LAT0 - GEO.LAT1), lon = GEO.LON0 + x / W * (GEO.LON1 - GEO.LON0); const il = T.isle[clamp(Math.floor(y), 0, H - 1) * W + clamp(Math.floor(x), 0, W - 1)]; if (il === 2) return lat > 45.8 ? '사할린' : '에조'; if (il === 3) return '류큐'; if (il === 4) return lon > 131.5 ? '독도' : '울릉도'; if (lat < 33.9 && lon > 125.9 && lon < 127.2) return '탐라'; if (lat < 38.3 && lon < 123.0) return '산동'; if (lon < 124.0 && lat > 38.6 && lat < 41.0) return '요동'; if ((lon > 129.0 && lat < 34.9) || isWaLL(lon, lat)) return '왜'; if (lat > 42.6 && lon > 129.4) return lat > 47.5 ? '흑룡강' : '연해주'; return null; }
function planColony(f, sets) {
  if (opCount(f, 'colony') >= 1 || S.sets.size >= facCap(f) + 5) return false;
  const war = Object.keys(f.war).length, expand = f.rank === 3 && f.pol && f.pol.stance === 2;
  const orC = oracleSeaSpot(f, sets); // 신탁이 정한 바다 건너 빈 땅이 있으면 망설이지 않고 그곳으로
  if (!orC && rnd() > (war ? 0.12 : 0.35) + (ft(f, 'sea') ? 0.15 : 0) + (f.island ? 0.1 : 0) + (expand ? 0.12 : 0)) return false;
  const ports = sets.filter(o => o.port && o.dock >= 0 && !o.castle); if (!ports.length) return false;
  const spots = orC ? [] : colonySpots(); if (!orC && !spots.length) return false;
  // 고을을 16칸 격자에 나눠 담아, 후보지마다 둘레 격자만 살핀다 (예전엔 후보지 260곳 × 모든 고을을 다 쟀다). 고르는 결과는 같다.
  const G = 16, GW = Math.ceil(W / G), grid = new Map();
  for (const s of S.sets.values()) { const k = Math.floor(s.y / G) * GW + Math.floor(s.x / G); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(s); }
  let best = null;
  if (orC) { const i = Math.floor(orC.y) * W + Math.floor(orC.x); best = { i, x: orC.x, y: orC.y, sc: 1, reg: regionOf(orC.x, orC.y) }; }
  for (let q = 0; q < (orC ? 0 : 260); q++) {
    const i = spots[Math.floor(rnd() * spots.length)]; const x = i % W + 0.5, y = ((i / W) | 0) + 0.5, ci = T.comp[i];
    let pd = 1e9; for (const p of ports) pd = Math.min(pd, Math.hypot(p.x - x, p.y - y));
    if (pd > 120 || pd < 10) continue;
    let ok = true; const gx = Math.floor(x / G), gy = Math.floor(y / G);
    for (let yy = gy - 1; yy <= gy + 1 && ok; yy++) for (let xx = gx - 1; xx <= gx + 1 && ok; xx++) { if (xx < 0 || xx >= GW) continue; const a = grid.get(yy * GW + xx); if (!a) continue; for (const s of a) { const d = Math.hypot(s.x - x, s.y - y); if (d < 8 || (s.comp === ci && s.fid !== f.id && d < 14)) { ok = false; break; } } }
    if (!ok) continue;
    let mine = false, md = 1e9; for (const o of sets) if (o.comp === ci) { mine = true; md = Math.min(md, Math.hypot(o.x - x, o.y - y)); }
    if (mine && md < 30) continue; // 걸어서 닿는 가까운 땅은 이민으로 넉넉하다
    const reg = regionOf(x, y);
    const sc = (T.fert[i] + 0.3) * (mine ? 1 : 1.6) * ({ 탐라: 1.5, 산동: 1.7, 요동: 1.2 }[reg] || 1) / (pd + 25);
    if (!best || sc > best.sc) best = { i, x, y, sc, reg };
  }
  if (!best) return false;
  let sh = null, sd = 1e9;
  for (const o of S.ships) { if (o.fid !== f.id || o.type !== 'land' || o.state !== 'dock' || o.op || o.army || o.colony || o.hp < o.maxhp * 0.6) continue; const h = S.sets.get(o.home); if (!h || h.pop < 60) continue; const d = Math.hypot(h.x - best.x, h.y - best.y); if (d < sd) { sd = d; sh = o; } }
  if (!sh) { f.colonyWant = S.year + 3; return false; } // 배가 없으면 상륙선을 지으라고 표시
  if ((f.treasury || 0) < 60) return false;
  const beach = seaNear(best.x, best.y, 5); if (beach < 0) return false;
  const home = S.sets.get(sh.home); const pop = Math.min(42, home.pop * 0.25); if (pop < 14) return false;
  const food = Math.max(0, Math.min(home.food * 0.35, pop * 6));
  f.treasury -= 60; home.pop -= pop; home.food -= food; home.cd = Math.max(home.cd, 2);
  const op = newOp(f, 'colony', null, { stage: 'sail', tx: best.x, ty: best.y, site: best.i, reg: best.reg, tname: (best.reg ? best.reg + ' ' : '') + '바닷가 빈 땅', p: 0.85, pNow: 0.85, n: 1, size: pop, size0: pop });
  sh.op = op.id; sh.colony = { pop, food, x: best.x, y: best.y }; sh.beach = beach; sh.state = 'colony'; sh.to = -1; sh.stuck = 0;
  const msg = f.base + '이(가) ' + op.name + '을(를) 떠나보냈다. ' + setName(home) + '의 백성 ' + Math.round(pop) + '명과 곡식 ' + Math.round(food) + '섬을 상륙선에 싣고 ' + (best.reg ? best.reg + ' 땅' : '바다 건너 새 땅') + '을(를) 일구러 간다.';
  opLog(op, msg, 'info'); news('colony', f.base + ', ' + (best.reg || '새 땅') + ' 개척 원정', msg, best.x, best.y);
  return true;
}
function colonyLand(sh) {
  const c = sh.colony; const op = opOf(sh); const i0 = Math.floor(c.y) * W + Math.floor(c.x);
  const free = (x, y) => { for (const s of S.sets.values()) if (Math.hypot(s.x - x, s.y - y) < 6) return false; return true; };
  let site = (T.build[i0] && free(c.x, c.y)) ? { x: c.x, y: c.y } : findSite(c.x, c.y, 1, 8, { sep: 6, fert: 0.15, comp: T.comp[i0] });
  if (!site) { const j = nearestWalk(sh.x, sh.y); if (j >= 0) site = findSite(j % W + 0.5, ((j / W) | 0) + 0.5, 1, 8, { sep: 6, fert: 0.15 }); }
  if (!site) { if (op) endOp(op, 'fail', '내릴 땅을 찾지 못함'); return false; }
  const ns = newSettlement(site.x, site.y, sh.fid, c.pop, { food: c.food }); ns.live = c.pop * 0.2; ns.colony = S.year; sh.colony = null; S.dirty = true; rebuildByFac();
  const F2 = S.facs.get(sh.fid); const reg = (op && op.reg) || regionOf(site.x, site.y);
  const msg = (F2 ? Sim_facName(F2) + '의 ' : '') + '개척민 ' + Math.round(c.pop) + '명이 ' + (reg ? reg + ' 땅에 ' : '바다 건너 ') + setName(ns) + '을(를) 세웠다. 새 영토가 생겼다.';
  if (F2) deed(F2, (reg || ns.base) + ' 개척');
  if (op) { op.tid = ns.id; op.tname = setName(ns); op.tx = ns.x; op.ty = ns.y; opLog(op, msg, 'good'); endOp(op, 'success'); } else log(msg, 'good');
  return true;
}
function endOp(op, res, why) {
  if (op.done) return; op.done = true; op.res = res; op.why = why || ''; op.yEnd = S.year; op.sEnd = S.season;
  for (const a of S.armies) if (a.op === op.id) { a.op = null; a.rx = null; if (res !== 'success' && (a.state === 'muster' || (a.state === 'march' && a.opRole !== 'cut'))) a.state = 'return'; else if (a.state === 'muster') a.state = 'march'; }
  for (const sh of S.ships) if (sh.op === op.id) { sh.op = null; sh.wp = null; if (sh.state === 'opwait' || sh.state === 'escort') sh.state = 'back'; if (res !== 'success' && sh.army && sh.state === 'sail') sh.state = 'back'; }
  const F = S.facs.get(op.fid);
  // 진격 도중 멈춘 작전: 앞서 떨어뜨린 성이 있으면 성공으로 친다 (군대는 위에서 이미 물렸다)
  // 전적에는 성공으로 세지만, 마지막 목표는 떨어뜨리지 못했으므로 '부분 성공'으로 따로 표시한다 (op.partial).
  // 예전엔 '성공' 옆에 '공격군이 무너지거나 물러남' 같은 실패 까닭이 붙어 헷갈렸고, 함락이 한 곳이면 멈춘 성이 떨어졌다고 잘못 적었다
  const taken = op.taken || []; let stall = '';
  if (res === 'fail' && taken.length) { res = 'success'; op.res = res; op.partial = true; stall = op.why; op.why = op.tname + ' 앞에서 멈춤' + (stall ? ' (' + stall + ')' : ''); }
  if (F) {
    F.opRec = F.opRec || { w: 0, l: 0 }; if (res === 'success') F.opRec.w++; else if (res === 'fail') F.opRec.l++;
    const head = op.name + (op.partial ? ' 부분 성공' : res === 'success' ? ' 성공' : res === 'fail' ? ' 실패' : ' 중지');
    let msg;
    if (op.kind === 'colony') msg = res === 'success' ? F.base + '의 ' + op.name + '이(가) 뜻을 이루었다. ' + op.tname + '이(가) 새 영토가 되었다.' : F.base + '의 ' + op.name + '이(가) 뜻을 이루지 못했다. (' + op.why + ')';
    else if (op.partial) msg = F.base + '의 ' + op.name + '이(가) 뜻을 일부만 이루었다. ' + taken.join(' → ') + '을(를) 떨어뜨렸으나 ' + op.tname + ' 앞에서 멈추었다. (출병 ' + Math.round(op.size0) + '명 · ' + taken.length + '곳 함락' + (stall ? ' · 멈춘 까닭: ' + stall : '') + ')';
    else if (res === 'success' && taken.length > 1) msg = F.base + '의 ' + op.name + '이(가) 성공했다. ' + taken.join(' → ') + '을(를) 차례로 떨어뜨렸다. (출병 ' + Math.round(op.size0) + '명 · ' + taken.length + '곳 함락' + (op.why ? ' · ' + op.why : '') + ')';
    else msg = res === 'success' ? F.base + '의 ' + op.name + '이(가) 성공했다. ' + op.tname + '이(가) 떨어졌다. (출병 ' + Math.round(op.size0) + '명 · 계획 때 승산 ' + Math.round(op.p * 100) + '%)' : F.base + '의 ' + op.name + '이(가) ' + (res === 'fail' ? '실패했다' : '중지되었다') + '. ' + op.tname + ' 공략을 거두었다. (' + op.why + ' · 계획 때 승산 ' + Math.round(op.p * 100) + '%)';
    msg = josa(msg); op.notes.push({ y: S.year, s: S.season, msg }); log(msg, res === 'success' ? 'epic' : 'bad');
    if (res !== 'void' && (op.kind !== 'joint' || op.size0 >= 40 || F.rank === 3)) news(op.kind === 'colony' ? 'colony' : 'op', head, msg, op.tx, op.ty);
    if (res === 'success') deed(F, op.name + (op.partial ? ' 부분 성공' : ' 성공'));
  }
  S.opHist.unshift(op); if (S.opHist.length > 30) S.opHist.pop();
}
function opsStep(dt) {
  if (!S.ops.length) return;
  for (const op of S.ops) {
    if (op.done) continue;
    const F = S.facs.get(op.fid); if (!F) { endOp(op, 'fail', '나라가 사라짐'); continue; }
    if (op.kind === 'colony') { if (!S.ships.some(sh => sh.op === op.id && sh.colony && !sh.dead)) endOp(op, 'fail', '개척선을 잃음'); else if (S.clock - op.t0 > 120) endOp(op, 'fail', '항해가 너무 길어짐'); continue; }
    const t = S.sets.get(op.tid);
    if (op.stage === 'regroup') { // 재정비: 떨어뜨린 성에서 쉬다가 다음 목표를 고른다
      if (!opMain(op).length) { endOp(op, 'success', '본대가 흩어짐'); continue; }
      if (S.clock - op.tr >= REGROUP_T && !opNextTarget(op, F, t || { x: op.tx, y: op.ty, comp: T.comp[Math.floor(op.ty) * W + Math.floor(op.tx)] })) endOp(op, 'success');
      continue;
    }
    if (!t) { if (S.razed[op.tid] === op.fid) endOp(op, 'success', '목표를 불태워 없앰'); else endOp(op, 'void', '목표가 사라짐'); continue; }
    if (t.fid === op.fid) { if (op.kind === 'joint') opBeginRegroup(op, F, t); else endOp(op, 'success'); continue; }
    if (t.fid !== op.tfid) { // 목표를 다른 나라가 먼저 차지했다
      const nf = S.facs.get(t.fid);
      if (F.war[t.fid] && nf) { op.tfid = t.fid; opLog(op, F.base + '의 ' + op.name + ': ' + nf.base + '이(가) 먼저 ' + op.tname + '을(를) 차지했지만, 그들과도 싸우는 중이라 공략을 이어 간다.'); }
      else { endOp(op, 'void', (nf ? nf.base : '다른 세력') + '이(가) 목표를 먼저 차지함'); continue; }
    }
    if (!F.war[t.fid]) { endOp(op, 'cancel', '화친으로 군을 거둠'); continue; }
    const main = opMain(op), afloat = S.ships.filter(sh => sh.op === op.id && sh.army && !sh.dead);
    if (!main.length && !afloat.length) { endOp(op, 'fail', op.kind === 'amph' && !op.landT ? (op.seaLoss || '상륙선이 바다를 건너지 못함') : '공격군이 무너지거나 물러남'); continue; }
    op.tk = (op.tk || 0) + dt;
    if (op.tk >= 1) {
      op.tk = 0; let E = 0, n = 0; for (const a of main) { E += a.size * armyPow(a) * 1.15; n++; } for (const sh of afloat) { E += sh.army.size * 1.05; n++; }
      op.size = main.reduce((x, a) => x + a.size, 0) + afloat.reduce((x, sh) => x + sh.army.size, 0);
      const feintOn = op.feint && S.armies.some(a => a.id === op.feint && a.state !== 'return');
      op.pNow = winP(E * flankM(n, op.sec || 1), defend(t) * 1.05 + defSupport(t) * (feintOn ? 0.5 : 1));
    }
    if (op.stage === 'muster') {
      const ready = main.filter(a => a.state === 'muster').length, moving = main.length - ready;
      if ((ready && !moving) || (ready && S.clock - op.t0 > 30) || S.clock - op.t0 > 45) {
        op.stage = 'assault'; op.ta = S.clock;
        for (const a of main) { a.rx = null; if (a.state === 'muster') { a.state = 'march'; a.stuck = 0; } }
        opLog(op, F.base + '의 ' + op.name + ': ' + ready + '개 군이 집결을 마치고 ' + op.tname + '에 총공격을 시작했다. (지금 승산 ' + Math.round(op.pNow * 100) + '%)');
      }
    } else if (op.stage === 'load' || op.stage === 'cross' || op.stage === 'land') amphStep(op, F, t, main, afloat);
    else if (op.stage === 'assault' && S.clock - op.ta > 75) endOp(op, 'fail', '공세가 꺾임');
  }
  S.ops = S.ops.filter(o => !o.done);
}

