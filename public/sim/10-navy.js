'use strict';
// 한반도 월드박스 시뮬레이션 — 해군·함대·증원·바닷길
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- navy ----------
const SEA = new Map();
const ADM_RANKS = ['수군 만호', '수군 첨사', '수군 우후', '수군 절도사', '수군 통제사'], ADM_XP = [0, 90, 240, 480, 850];
const ADM_FAMOUS = ['이순신', '장보고', '최무선', '정지', '이억기', '권준', '어영담', '정운', '나대용', '송희립', '이운룡', '배설', '원균', '이영남', '김완'];
function refreshAdm(g) { let r = 0; for (let k = 0; k < 5; k++) if (g.xp >= ADM_XP[k]) r = k; g.rank = r; g.title = ADM_RANKS[r]; g.skill = (0.95 + 0.08 * r + g.talent) * (g.genius ? 1.5 : 1); }
function newAdmiral(f) { const free = ADM_FAMOUS.filter(n => !S.admUsed.has(n)); const name = free.length && rnd() < 0.6 ? pick(free) : pick(SUR2) + pick(GIV2) + pick(GIV2); S.admUsed.add(name); const g = { name, xp: 0, rank: 0, talent: (rnd() - 0.5) * 0.1, wins: 0, sunk: 0, lost: 0, naval: true, fid: f.id }; refreshAdm(g); f.adms = f.adms || []; f.adms.push(g); if (f.adms.length > 10) f.adms.shift(); return g; }
function admXp(sh, x) { const g = sh.cmd; if (!g || g.dead) return; const b = g.rank; g.xp += x; refreshAdm(g); if (g.rank > b) { const F = S.facs.get(sh.fid); const msg = (F ? F.base + '의 ' : '') + g.name + '이(가) 바다에서 공을 세워 ' + g.title + '(으)로 올랐다.'; log(msg, 'epic'); if (g.rank >= 3) news('naval', g.name + ', ' + g.title + ' 승진', msg + ' 그가 이끄는 배는 포를 더 잘 맞히고 더 세게 때린다.', sh.x, sh.y); } }
function navalBattleNote(sh, en) {
  if (sh.type !== 'war' || en.type !== 'war') return; S.nbs = S.nbs || [];
  let b = S.nbs.find(x => Math.hypot(x.x - sh.x, x.y - sh.y) < 14 && S.clock - x.last < 12);
  if (!b) { b = { x: (sh.x + en.x) / 2, y: (sh.y + en.y) / 2, start: S.clock, last: S.clock, side: {}, sunk: {}, adm: {} }; S.nbs.push(b); }
  // 함대는 배 여러 척이 한 덩어리라, 해전 기록에는 배 수(hulls)를 적는다 (가장 많았을 때 기준)
  b.last = S.clock; for (const o of [sh, en]) { b.side[o.fid] = b.side[o.fid] || new Map(); b.side[o.fid].set(o.id, Math.max(b.side[o.fid].get(o.id) || 0, o.hulls || 1)); if (o.cmd && (!b.adm[o.fid] || (o.cmd.rank || 0) > (b.adm[o.fid].rank || 0))) b.adm[o.fid] = o.cmd; }
}
function navalBattleSink(sh) { for (const b of (S.nbs || [])) if (b.side[sh.fid] && b.side[sh.fid].has(sh.id)) { b.sunk[sh.fid] = (b.sunk[sh.fid] || 0) + 1; b.last = S.clock; } }
const hsum = m => { let n = 0; for (const v of m.values()) n += v; return n; };
function navalBattleEnd() {
  for (const b of (S.nbs || [])) { if (S.clock - b.last < 12 || b.done) continue; b.done = true;
    const fids = Object.keys(b.side).map(Number); if (fids.length < 2) continue; const total = fids.reduce((x, k) => x + hsum(b.side[k]), 0); if (total < 3) continue;
    fids.sort((p, q) => ((b.sunk[p] || 0) / hsum(b.side[p])) - ((b.sunk[q] || 0) / hsum(b.side[q]))); const wf = S.facs.get(fids[0]), lf = S.facs.get(fids[1]); if (!wf || !lf) continue;
    let near = null, nd0 = 45; for (const o of S.sets.values()) { const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < nd0) { nd0 = d; near = o; } } const place = near ? setName(near).split(' ')[0] + ' 앞바다' : '먼바다';
    const wa = b.adm[fids[0]], la = b.adm[fids[1]];
    const msg = wf.base + '의 ' + (wa ? wa.title + ' ' + wa.name + '이(가) 이끈 ' : '') + '판옥선 ' + hsum(b.side[fids[0]]) + '척이 ' + lf.base + '의 함대 ' + hsum(b.side[fids[1]]) + '척과 ' + place + '에서 맞붙어 ' + (b.sunk[fids[1]] || 0) + '척을 가라앉히고 ' + (b.sunk[fids[0]] || 0) + '척을 잃었다.';
    log(msg, 'war'); news('naval', place + ' 해전, ' + wf.base + ' 승리', msg, b.x, b.y); deed(wf, place + ' 해전 승리'); deed(lf, place + ' 해전 패배');
    if (wa) wa.wins = (wa.wins || 0) + 1;
  }
  if (S.nbs) S.nbs = S.nbs.filter(x => !x.done || S.clock - x.last < 30);
}
const SHIPS = {
  trade: { name: '무역선', cost: 220, time: 4, hp: 50, spd: 3.2, up: 3 },
  war: { name: '판옥선', cost: 520, time: 7, hp: 150, spd: 2.7, up: 8 },
  land: { name: '상륙선', cost: 380, time: 6, hp: 100, spd: 2.5, up: 5, cap: 70 }
};
const SHIP_CAP = 45;
function shipsBuilding() { let n = 0; for (const o of S.sets.values()) if (o.shipBuild) n++; return n; }
function shipsOf(fid, type) { let n = 0; for (const sh of S.ships) if (sh.fid === fid && (!type || sh.type === type)) n += sh.hulls || 1; return n; }
// --- 함대: 판옥선이 한 포구에 3척 이상 모이면 하나의 함대로 묶고, 가장 뛰어난 수군 장수를 총사령관으로 세운다 ---
// 배 하나하나를 따로 움직이지 않으니 배가 지나치게 많아지지 않고(길찾기·그리기 부담도 준다), 해전에서는 함대 전체가 한 몸으로 싸운다.
const FLEET_MIN = 3, FLEET_MAX = 12;
// 함대의 선체(hp)가 배 한 척 몫씩 줄 때마다 한 척씩 가라앉는다
function hullLoss(sh, by) {
  const per = SHIPS[sh.type].hp; let lost = 0;
  while ((sh.hulls || 1) > 1 && sh.hp <= (sh.hulls - 1) * per) { sh.hulls--; sh.maxhp -= per; lost++; navalBattleSink(sh); if (by) { by.kills++; if (by.cmd) by.cmd.sunk = (by.cmd.sunk || 0) + 1; }
    S.fx.push({ t: 'splash', x: sh.x + (rnd() - 0.5) * 2, y: sh.y + (rnd() - 0.5) * 2, age: 0, life: 1.4, big: true }); S.wrecks = S.wrecks || []; S.wrecks.push({ x: sh.x + (rnd() - 0.5) * 3, y: sh.y + (rnd() - 0.5) * 3, type: sh.type, ang: Math.atan2(sh.hdy || 0, sh.hdx || 1), t: S.clock, fid: sh.fid }); if (S.wrecks.length > 20) S.wrecks.shift(); }
  if (lost) { const F = S.facs.get(sh.fid); log((F ? F.base + '의 ' : '') + '함대에서 판옥선 ' + lost + '척이 가라앉았다. 남은 배 ' + sh.hulls + '척.', 'war'); }
}
function mergeFleets(f) {
  // 집결: 판옥선이 모두 FLEET_MIN척 이상이면, 따로 정박한 배들을 주력 함대(배가 가장 많은 모항)로 불러 모은다
  { const war = S.ships.filter(sh => !sh.dead && sh.fid === f.id && sh.type === 'war');
    if (war.reduce((n, o) => n + (o.hulls || 1), 0) >= FLEET_MIN) {
      const cnt = new Map(); for (const sh of war) cnt.set(sh.home, (cnt.get(sh.home) || 0) + (sh.hulls || 1));
      let rally = null, rb = 0; for (const [hid, n] of cnt) { const h = S.sets.get(hid); if (h && h.fid === f.id && h.port && h.dock >= 0 && n > rb) { rb = n; rally = h; } }
      if (rally) for (const sh of war) { if (sh.home === rally.id || sh.op || sh.state !== 'dock' || (sh.hulls || 1) >= FLEET_MAX) continue; const h0 = S.sets.get(sh.home); if (h0 && Math.hypot(h0.x - rally.x, h0.y - rally.y) > 140) continue; sh.home = rally.id; sh.state = 'back'; sh.stuck = 0; }
    } }
  const byHome = new Map();
  for (const sh of S.ships) { if (sh.dead || sh.fid !== f.id || sh.type !== 'war' || sh.op || (sh.state !== 'dock' && sh.state !== 'patrol')) continue; const h = S.sets.get(sh.home); if (!h || h.dock < 0 || Math.hypot(h.dock % W + 0.5 - sh.x, ((h.dock / W) | 0) + 0.5 - sh.y) > 3) continue; let a = byHome.get(sh.home); if (!a) byHome.set(sh.home, a = []); a.push(sh); }
  for (const [hid, list] of byHome) {
    if (list.length < 2) continue; const total = list.reduce((n, o) => n + (o.hulls || 1), 0); if (total < FLEET_MIN) continue;
    const cs = o => o.cmd && !o.cmd.dead ? (o.cmd.rank || 0) * 1000 + (o.cmd.xp || 0) : -1; list.sort((p, q) => cs(q) - cs(p));
    const flag = list[0]; let added = 0;
    for (const o of list.slice(1)) { if ((flag.hulls || 1) + (o.hulls || 1) > FLEET_MAX) continue; flag.hulls = (flag.hulls || 1) + (o.hulls || 1); flag.hp += o.hp; flag.maxhp += o.maxhp; flag.kills += o.kills || 0; o.dead = true; added += o.hulls || 1; }
    if (!added) continue;
    const first = !flag.fleet; flag.fleet = true; const g = flag.cmd; const h = S.sets.get(hid);
    const msg = f.base + '이(가) ' + (h ? setName(h) + '에 ' : '') + '모인 판옥선을 ' + (first ? '하나의 함대로 묶었다' : '함대에 더했다') + '. 이제 ' + flag.hulls + '척이 ' + (g ? '총사령관 ' + g.title + ' ' + g.name + '의 지휘 아래 ' : '') + '한 몸으로 움직인다.';
    log(msg, 'war'); if (first || flag.hulls >= 6) news('naval', f.base + ' 함대 ' + flag.hulls + '척', msg, flag.x, flag.y);
  }
}
function fleetPlan(f, sets) {
  const ports = sets.filter(o => o.port && o.dock >= 0); f.navTarget = null; if (!ports.length) return;
  let threat = null, td = 35;
  for (const o of S.ships) { if (o.type !== 'war' || o.fid === f.id || !f.war[o.fid]) continue; for (const p of ports) { const d = dist(o, p); if (d < td) { td = d; threat = p; } } }
  if (threat) { f.navTarget = threat.id; f.navMode = 'defend'; return; }
  if (f.navEscort && S.clock - f.navEscort.t < 40 && S.sets.has(f.navEscort.id)) { f.navTarget = f.navEscort.id; f.navMode = 'escort'; return; }
  if (!Object.keys(f.war).length) return;
  let best = null, bs = 0; const c0 = ports[0];
  for (const t of S.sets.values()) { if (!f.war[t.fid] || t.dock < 0) continue; const d = dist(t, c0); if (d > 90) continue; const enemyFleet = S.ships.filter(o => o.fid === t.fid && o.type === 'war').length; const sc = (t.pop + (t.port ? 60 : 0) + (t.yard ? 160 : 0) + enemyFleet * 80) / (d + 15); if (sc > bs) { bs = sc; best = t; } }
  if (best) { f.navTarget = best.id; f.navMode = 'attack'; }
}
function navyFac(f, sets) {
  fleetPlan(f, sets);
  const myShips = S.ships.filter(sh => sh.fid === f.id);
  for (const sh of myShips) { const up = SHIPS[sh.type].up * (sh.hulls || 1); if (f.treasury >= up) f.treasury -= up; else { sh.hp -= 12 * (sh.hulls || 1); hullLoss(sh, null); if (sh.hp <= 0) { sh.dead = true; log(f.base + '이(가) 돈이 없어 ' + SHIPS[sh.type].name + '을(를) 돌보지 못해 배가 썩어 버렸다.', 'bad'); } } }
  mergeFleets(f);
  const orSea = !!oracleSeaSpot(f, sets); // 신탁이 바다 건너 땅을 정했다
  for (const s of sets) {
    if (!s.yard) continue;
    if (s.shipBuild) {
      s.shipBuild.left--;
      if (s.shipBuild.left <= 0 && s.dock >= 0) {
        const type = s.shipBuild.type; s.shipBuild = null; const B = SHIPS[type];
        const sh = { id: ++S.shidc, type, fid: f.id, home: s.id, x: s.dock % W + 0.5, y: ((s.dock / W) | 0) + 0.5, hp: B.hp, maxhp: B.hp, state: 'dock', wait: 2 + rnd() * 4, hdx: 1, hdy: 0, stuck: 0, cargo: null, army: null, kills: 0, sT: 0 };
        if (type !== 'trade') { const idle = (f.adms || []).filter(g => !g.dead && !S.ships.some(o => o.cmd === g)).sort((a, b) => b.xp - a.xp)[0]; sh.cmd = idle || newAdmiral(f); }
        S.ships.push(sh);
        const msg = f.base + ' ' + RANKS[f.rank] + '이(가) ' + setName(s) + ' 조선소에서 ' + B.name + '을(를) 띄웠다.'; log(msg, 'build'); if (type !== 'trade') news('naval', B.name + ' 진수', msg, s.x, s.y);
      }
      continue;
    }
    // 배 상한은 짓고 있는 배까지 세어야 한다 (예전엔 여러 조선소가 동시에 지어 40척 상한을 넘어 80척까지 늘었다)
    if (S.season !== 1 || S.ships.length + shipsBuilding() >= SHIP_CAP + (orSea && shipsOf(f.id, 'land') < 1 ? 3 : 0)) continue; // 신탁의 개척선은 상한을 조금 넘겨서라도 짓는다
    const yards = sets.filter(o => o.yard).length; const war = Object.keys(f.war).length > 0;
    const isl = sets.filter(o => o.comp !== T.mainComp).length > sets.length / 2; f.island = isl;
    const wantL = (f.wantLand || 0) >= S.year, wantC = (f.colonyWant || 0) >= S.year;
    const lim = { trade: 1 + yards + (ft(f, 'sea') ? 1 : 0), war: 3 * yards + (isl ? 1 : 0) + (ft(f, 'sea') ? 1 : 0), land: yards + 1 + (isl ? 1 : 0) + (wantL ? 1 : 0) + (f.reinf ? 1 : 0) }; // 상륙선이 놀면서 쌓이지 않게 (점검 때 25척까지 쌓였다)
    let type = null;
    if (war && wantL && shipsOf(f.id, 'land') < lim.land && f.treasury >= SHIPS.land.cost * 1.3) type = 'land'; // 상륙 작전에 배가 모자란다
    else if (war && shipsOf(f.id, 'war') < lim.war && f.treasury >= SHIPS.war.cost * 1.6) type = 'war';
    else if (war && shipsOf(f.id, 'land') < lim.land && f.treasury >= SHIPS.land.cost * 1.6 && rnd() < 0.6) type = 'land';
    else if ((!war || orSea) && (wantC || orSea) && shipsOf(f.id, 'land') < 1 + (isl ? 1 : 0) && f.treasury >= SHIPS.land.cost * (orSea ? 1.1 : 1.5)) type = 'land'; // 개척선 (신탁이 바다 건너 땅을 정하면 싸우는 중에도 짓는다)
    else if (shipsOf(f.id, 'trade') < lim.trade && f.treasury >= SHIPS.trade.cost * 1.4) type = 'trade';
    else if (!war && shipsOf(f.id, 'war') < (isl ? 2 : 1) && f.treasury >= SHIPS.war.cost * (isl ? 1.8 : 2.5)) type = 'war';
    else if (isl && f.ag > 0.45 && shipsOf(f.id, 'land') < lim.land && f.treasury >= SHIPS.land.cost * 1.8) type = 'land';
    else if (!war && shipsOf(f.id, 'war') < 2 && S.ships.some(o => o.type === 'war' && o.fid !== f.id && dist(o, s) < 40) && f.treasury >= SHIPS.war.cost * 1.8) type = 'war';
    if (type) { const cm = ft(f, 'sea') ? 0.75 : 1; f.treasury -= Math.round(SHIPS[type].cost * cm); s.shipBuild = { type, left: SHIPS[type].time }; log(setName(s) + ' 조선소에서 ' + SHIPS[type].name + '을(를) 짓기 시작했다. (' + SHIPS[type].cost + '냥, ' + SHIPS[type].time + '철)', 'build'); }
  }
  // 바다 건너 교두보에 증원군부터 보낸다. 그다음 작전계획: 상륙 작전이 먼저, 할 일이 없으면 개척 원정
  sendReinforcements(f);
  if (!planAmphOp(f, sets)) planColony(f, sets);
}
// --- 증원: 상륙해 빼앗은 고을(교두보)로 상륙선이 군사를 실어 나른다. 판옥선은 그 앞바다를 지킨다 ---
function sendReinforcements(f) {
  const R = f.reinf; if (!R) return;
  const t = S.sets.get(R.tid);
  if (!t || t.fid !== f.id || S.clock > R.until || R.sent >= 6) { f.reinf = null; return; }
  f.navEscort = { id: t.id, t: S.clock };
  for (const sh of S.ships) {
    if (R.sent >= 6) break;
    if (sh.fid !== f.id || sh.type !== 'land' || sh.state !== 'dock' || sh.op || sh.army || sh.colony || sh.reinf || sh.hp < sh.maxhp * 0.6) continue;
    const home = S.sets.get(sh.home); if (!home || home.comp === t.comp || Math.hypot(home.x - t.x, home.y - t.y) > 130) continue;
    const L = loadTroops(f, sh, SHIPS.land.cap); if (!L) continue;
    for (const [o, z] of L.take) { if (o.castle) o.garrison -= z; else o.pop -= z; o.cd = Math.max(o.cd, 2); }
    sh.reinf = { size: L.size, tid: t.id }; sh.to = t.id; sh.beach = t.dock; sh.wp = null; sh.state = 'sail'; sh.stuck = 0; sh.bestD = null; R.sent++;
    log(f.base + '의 상륙선이 증원군 ' + Math.round(L.size) + '명을 싣고 ' + setName(home) + '에서 ' + setName(t) + '(으)로 떠났다.', 'war');
  }
}
// 바닷길: 목표에서 거꾸로 퍼져 나가는 거리 지도. 예전엔 바다 전체(넓은 지도에선 30만 칸 넘게)를 매번 다 훑어서
// 배가 적선을 쫓느라 목표가 바뀔 때마다 0.1~0.2초씩 끊겼다. 이제는 길을 묻는 배가 있는 곳까지만 훑고 멈추며,
// 훑은 범위의 네모 칸만 1/8칸 단위 정수로 저장한다. 다른 배가 더 먼 곳에서 같은 목표를 물으면 그때 범위를 넓혀 다시 잰다.
// (멈춘 시점까지 꺼낸 칸의 거리는 확정값이고, 배는 지금 칸보다 가까운 칸으로만 나아가므로 길은 예전과 같다)
const SEA_FAR = 65535;
// 바닷길 그림을 넉넉히 기억해 둔다 (90개일 때는 배가 늘면 같은 목적지를 자꾸 다시 계산했다). 메모리는 칸 수로 따로 묶는다.
const SEA_MAX = 300, SEA_CELLS_MAX = 12e6; let seaCells = 0;
function sval(F, j) { const x = j % W - F.x0, y = ((j / W) | 0) - F.y0; return (x >= 0 && y >= 0 && x < F.w && y < F.h) ? F.Q[y * F.w + x] : SEA_FAR; }
// 먼 바닷길을 한 걸음에 다 재면(바다 수십만 칸) 한 번에 수십 ms가 걸려 화면이 뚝 끊겼다.
// 그래서 바닷길 재기를 '일감' 하나로 두고, 걸음마다 정해진 칸 수(SEA_JOB_POPS)만큼만 이어서 잰다.
// 다 잴 때까지 그 길을 묻는 배는 제자리에서 기다린다. 걸음마다 같은 양을 재므로 같은 씨앗·같은 속도면 결과도 같다.
const SEA_JOB_POPS = 12000;
let SJ = null, SJ_D = null, SJ_T = null, SJ_HD = null, SJ_HI = null;
function seaJobStart(ti, ci, minLim) {
  const N = W * H; if (!SJ_D) { SJ_D = new Float32Array(N).fill(1e9); SJ_T = new Int32Array(N); SJ_HD = new Float32Array(N); SJ_HI = new Int32Array(N); }
  SJ = { ti, ci, minLim, n: 0, nt: 0, stopAt: Infinity, x0: W, y0: H, x1: -1, y1: -1 };
  SJ_D[ti] = 0; SJ_T[SJ.nt++] = ti; seaJobPush(ti, 0);
}
function seaJobPush(i, d) {
  if (SJ.n >= SJ_HD.length) { const nd = new Float32Array(SJ_HD.length * 2), ni = new Int32Array(SJ_HI.length * 2); nd.set(SJ_HD); ni.set(SJ_HI); SJ_HD = nd; SJ_HI = ni; }
  const HD = SJ_HD, HI = SJ_HI; let k = SJ.n++; while (k > 0) { const p = (k - 1) >> 1; if (HD[p] <= d) break; HD[k] = HD[p]; HI[k] = HI[p]; k = p; } HD[k] = d; HI[k] = i;
}
// 일감을 pops칸만큼 이어서 잰다. 다 쟀으면 바닷길 그림을 만들어 기억해 두고 일감을 비운다
function seaJobStep(pops) {
  if (!SJ) return;
  const J = SJ, D = SJ_D, TCH = SJ_T, OC = T.ocean, SD = T.sdist;
  let HD = SJ_HD, HI = SJ_HI, n = J.n, nt = J.nt, stopAt = J.stopAt, x0 = J.x0, y0 = J.y0, x1 = J.x1, y1 = J.y1;
  const ci = J.ci, minLim = J.minLim;
  let done = false;
  while (pops-- > 0) {
    if (n <= 0) { done = true; break; }
    const d = HD[0]; if (d > stopAt) { done = true; break; }
    const i = HI[0]; n--; { const ld = HD[n], li = HI[n]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && HD[c + 1] < HD[c]) c++; if (HD[c] >= ld) break; HD[k] = HD[c]; HI[k] = HI[c]; k = c; } HD[k] = ld; HI[k] = li; }
    if (d > D[i]) continue;
    const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (i === ci) stopAt = Math.max(d + 2, minLim);
    const ec = SD[i] <= 1 ? 0.6 : 0;
    for (let q = 0; q < 8; q++) {
      const dx = NBX[q], dy = NBY[q], jx = x + dx, jy = y + dy; if (jx < 0 || jy < 0 || jx >= W || jy >= H) continue; const j = jy * W + jx; if (!OC[j]) continue; if (dx && dy && (!OC[y * W + jx] || !OC[jy * W + x])) continue;
      const nd = d + NBC[q] + ec;
      if (nd < D[j]) { if (D[j] >= 1e9) TCH[nt++] = j; D[j] = nd;
        if (n >= HD.length) { const a2 = new Float32Array(HD.length * 2), b2 = new Int32Array(HI.length * 2); a2.set(HD); b2.set(HI); SJ_HD = HD = a2; SJ_HI = HI = b2; }
        let k = n++; while (k > 0) { const p = (k - 1) >> 1; if (HD[p] <= nd) break; HD[k] = HD[p]; HI[k] = HI[p]; k = p; } HD[k] = nd; HI[k] = j; }
    }
  }
  J.n = n; J.nt = nt; J.stopAt = stopAt; J.x0 = x0; J.y0 = y0; J.x1 = x1; J.y1 = y1;
  if (!done) return;
  const full = J.n === 0 || J.stopAt === Infinity, lim = full ? Infinity : J.stopAt;
  const w = Math.max(1, x1 - x0 + 1), h = Math.max(1, y1 - y0 + 1), Q = new Uint16Array(w * h).fill(SEA_FAR);
  for (let k = 0; k < J.nt; k++) { const i = TCH[k], v = D[i]; if (v <= lim && v < 8000) { const x = i % W - x0, y = ((i / W) | 0) - y0; if (x >= 0 && y >= 0 && x < w && y < h) Q[y * w + x] = Math.round(v * 8); } D[i] = 1e9; }
  const F = { x0, y0, w, h, Q, lim, full }, key = J.ti;
  const prev = SEA.get(key); if (prev) seaCells -= prev.Q.length;
  SEA.delete(key); SEA.set(key, F); seaCells += Q.length;
  while (SEA.size > SEA_MAX || (seaCells > SEA_CELLS_MAX && SEA.size > 1)) { const k0 = SEA.keys().next().value; seaCells -= SEA.get(k0).Q.length; SEA.delete(k0); }
  SJ = null;
}
// 세계를 새로 만들거나 불러올 때 하던 일감을 버린다
function seaJobReset() { if (SJ && SJ_D) for (let k = 0; k < SJ.nt; k++) SJ_D[SJ_T[k]] = 1e9; SJ = null; }
function seaField(ti, ci) {
  const key = ti; const e = SEA.get(key);
  if (e && (e.full || sval(e, ci) < SEA_FAR)) return e;
  // 하던 일감이 있으면 그것부터 끝낸다 (일감은 걸음마다 update에서 이어서 잰다)
  if (SJ) return null;
  if (FF.sbudget <= 0) return null; FF.sbudget--;
  seaJobStart(ti, ci, e ? e.lim : 0);
  // 가까운 바닷길은 대개 이 걸음 안에 끝난다
  seaJobStep(SEA_JOB_POPS);
  return SJ ? null : SEA.get(key);
}
function shipGo(sh, ti, v) {
  let ci = Math.floor(sh.y) * W + Math.floor(sh.x);
  if (!T.ocean[ci]) { let best = -1, bd = 9; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = Math.floor(sh.x) + dx, y = Math.floor(sh.y) + dy; if (!inb(x, y) || !T.ocean[y * W + x]) continue; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = y * W + x; } } if (best < 0) return false; sh.x = best % W + 0.5; sh.y = ((best / W) | 0) + 0.5; ci = best; }
  const tx = ti % W + 0.5, ty = ((ti / W) | 0) + 0.5;
  if (ci === ti) { const d = Math.hypot(tx - sh.x, ty - sh.y); if (d > 0.05) { const s2 = Math.min(v, d); sh.x += (tx - sh.x) / d * s2; sh.y += (ty - sh.y) / d * s2; } return true; }
  const F = seaField(ti, ci); if (!F) return true; if (sval(F, ci) >= SEA_FAR) return false;
  let cur = ci, aim = ci, first = -1;
  for (let k = 0; k < 4; k++) { const x = cur % W, y = (cur / W) | 0, dc = sval(F, cur); let best = -1, bv = Infinity; for (let q = 0; q < 8; q++) { const dx = NBX[q], dy = NBY[q], c = NBD[q]; const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const j = ny * W + nx; if (!T.ocean[j]) continue; if (dx && dy && (!T.ocean[y * W + nx] || !T.ocean[ny * W + x])) continue; const dj = sval(F, j); if (dj < dc && dj + c * 8 < bv) { bv = dj + c * 8; best = j; } } if (best < 0) break; if (k === 0) first = best; cur = best; if (k === 0 || seaClear(sh, best)) aim = best; else break; }
  // 해안 모서리에 걸리면: 바로 옆 칸 → 지금 칸 한가운데 순으로 비켜 간다 (예전엔 여기서 영영 멈췄다)
  let nx = 0, ny = 0, dx = 0, dy = 0, d = 1, moved = false;
  for (const g of [aim, first, ci]) { if (g < 0) continue; const gx = g % W + 0.5, gy = ((g / W) | 0) + 0.5; dx = gx - sh.x; dy = gy - sh.y; d = Math.hypot(dx, dy); if (d < 1e-6) continue; const st = Math.min(v, d); nx = sh.x + dx / d * st; ny = sh.y + dy / d * st; if (T.ocean[Math.floor(ny) * W + Math.floor(nx)]) { moved = true; break; } }
  if (!moved) { sh.stuck++; return true; }
  sh.hdx += (dx / d - sh.hdx) * 0.15; sh.hdy += (dy / d - sh.hdy) * 0.15; const hl = Math.hypot(sh.hdx, sh.hdy) || 1; sh.hdx /= hl; sh.hdy /= hl;
  sh.x = nx; sh.y = ny; return true;
}
function orbitShip(sh, en, v) { const dx = sh.x - en.x, dy = sh.y - en.y, d = Math.hypot(dx, dy) || 1; const tx = -dy / d, ty = dx / d, rad = (d - 3.5) * 0.5; let mx = tx - dx / d * rad, my = ty - dy / d * rad; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml; const nx = sh.x + mx * v * 0.8, ny = sh.y + my * v * 0.8; if (T.ocean[Math.floor(ny) * W + Math.floor(nx)]) { sh.x = nx; sh.y = ny; sh.hdx += (mx - sh.hdx) * 0.2; sh.hdy += (my - sh.hdy) * 0.2; const hl = Math.hypot(sh.hdx, sh.hdy) || 1; sh.hdx /= hl; sh.hdy /= hl; } }
function coarseSea(x, y) { const cx = Math.round(x / 6) * 6 + 3, cy = Math.round(y / 6) * 6 + 3; let best = -1, bd = 1e9; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const xx = cx + dx, yy = cy + dy; if (!inb(xx, yy) || !T.ocean[yy * W + xx]) continue; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = yy * W + xx; } } return best >= 0 ? best : Math.floor(y) * W + Math.floor(x); }
function seaClear(sh, j) { const tx = j % W + 0.5, ty = ((j / W) | 0) + 0.5, L = Math.hypot(tx - sh.x, ty - sh.y), n = Math.ceil(L / 0.35); for (let k = 1; k <= n; k++) { const x = sh.x + (tx - sh.x) * k / n, y = sh.y + (ty - sh.y) * k / n; if (!T.ocean[Math.floor(y) * W + Math.floor(x)]) return false; } return true; }
function shipHome(sh) { let h = S.sets.get(sh.home); if (!h || h.fid !== sh.fid || !h.port) { h = null; let bd = 1e9; for (const o of S.sets.values()) if (o.fid === sh.fid && o.port && o.dock >= 0) { const d = Math.hypot(o.x - sh.x, o.y - sh.y); if (d < bd) { bd = d; h = o; } } if (h) sh.home = h.id; } return h; }
function sinkShip(sh, by) {
  sh.dead = true; const B = SHIPS[sh.type], F = S.facs.get(sh.fid), A = by && S.facs.get(by.fid); navalBattleSink(sh);
  if (sh.cmd && !sh.cmd.dead) { sh.cmd.lost = (sh.cmd.lost || 0) + 1; if (rnd() < 0.55) { sh.cmd.dead = true; if (F && F.adms) F.adms = F.adms.filter(g => g !== sh.cmd); log((F ? F.base + '의 ' : '') + sh.cmd.title + ' ' + sh.cmd.name + '이(가) 배와 함께 바다에 잠들었다.', 'war'); } }
  let msg = (F ? F.base + '의 ' : '') + B.name + '이(가) ' + (A ? A.base + '의 판옥선에 ' : '') + '격침되었다.';
  if (sh.army) { msg += ' 타고 있던 군사 ' + Math.round(sh.army.size) + '명이 바다에 잠겼다.'; const op = opOf(sh) || opOf(sh.army); if (op) op.seaLoss = '상륙선이 바다에서 격침됨'; }
  if (sh.reinf) { msg += ' 타고 있던 증원군 ' + Math.round(sh.reinf.size) + '명이 바다에 잠겼다.'; sh.reinf = null; }
  if (sh.colony) { msg += ' 타고 있던 개척민 ' + Math.round(sh.colony.pop) + '명이 바다에 잠겼다.'; const op = opOf(sh); if (op) endOp(op, 'fail', '개척선이 가라앉음'); sh.colony = null; }
  log(msg, 'war'); if (sh.type !== 'trade' || sh.army) news('naval', '해전: ' + B.name + ' 격침', msg, sh.x, sh.y);
  if (sh.army) { if (rnd() < 0.7) { const F2 = S.facs.get(sh.army.fid); if (sh.army.cmd.king && F2) kingFall(F2, '바다에서 배와 함께 가라앉아 죽었다', '해전에서 배와 함께 수장됨'); else if (!sh.army.cmd.king) { sh.army.cmd.dead = true; if (F2 && F2.gens) F2.gens = F2.gens.filter(x => x !== sh.army.cmd); } } else releaseGen(sh.army); }
  S.fx.push({ t: 'shock', x: sh.x, y: sh.y, age: 0, life: 0.9 }); S.fx.push({ t: 'splash', x: sh.x, y: sh.y, age: 0, life: 1.4, big: true });
  S.wrecks = S.wrecks || []; S.wrecks.push({ x: sh.x, y: sh.y, type: sh.type, ang: Math.atan2(sh.hdy || 0, sh.hdx || 1), t: S.clock, fid: sh.fid }); if (S.wrecks.length > 20) S.wrecks.shift();
}
function navalFight(sh, en, dt) {
  sh.sT += dt; const iv = sh.type === 'war' ? 1.5 : 1.2; if (sh.sT < iv) return; sh.sT -= iv;
  const d = Math.hypot(en.x - sh.x, en.y - sh.y); const shots = sh.type === 'war' ? 3 : 1; const base = sh.type === 'war' ? 6 : (sh.type === 'land' ? 4 : 2);
  let total = 0;
  for (let k = 0; k < shots; k++) {
    const delay = -k * 0.12; const ar = sh.cmd ? (sh.cmd.rank || 0) : 0; const hit = rnd() < 0.5 + 0.04 * ar + (d < 3 ? 0.2 : 0) - (d > 5 ? 0.15 : 0);
    if (hit) { const dm = base * (0.8 + rnd() * 0.4) * (sh.cmd ? sh.cmd.skill : 1) * (sh.hulls || 1); en.hp -= dm; total += dm; S.fx.push({ t: 'cannon', x: sh.x, y: sh.y, x1: en.x + (rnd() - 0.5) * 0.6, y1: en.y + (rnd() - 0.5) * 0.6, age: delay, life: 0.6 }); }
    else { const mx = en.x + (rnd() - 0.5) * 3, my = en.y + (rnd() - 0.5) * 3; S.fx.push({ t: 'cannon', x: sh.x, y: sh.y, x1: mx, y1: my, age: delay, life: 0.6, miss: true }); S.fx.push({ t: 'splash', x: mx, y: my, age: delay - 0.35, life: 0.9 }); }
  }
  sfx('cannon', sh.x, sh.y); if (total >= 0.5) S.fx.push({ t: 'dmg', x: en.x, y: en.y - 0.8, age: 0, life: 1, v: Math.round(total) });
  admXp(sh, 2 + total * 0.15); navalBattleNote(sh, en);
  if (!sh.engaged && en.type === 'war' && sh.type === 'war') { sh.engaged = en.engaged = true; const A = S.facs.get(sh.fid), Bf = S.facs.get(en.fid); if (A && Bf) log(A.base + '와(과) ' + Bf.base + '의 판옥선이 바다에서 포문을 열었다.', 'war'); }
  if (en.hulls > 1) hullLoss(en, sh);
  if (en.hp <= 0 && !en.dead) { sh.kills++; if (sh.cmd) sh.cmd.sunk = (sh.cmd.sunk || 0) + 1; admXp(sh, en.type === 'war' ? 40 : 20); sinkShip(en, sh); }
}
function enemyShipNear(sh, R) { const F = S.facs.get(sh.fid); if (!F) return null; let best = null, bd = R; for (const o of S.ships) { if (o === sh || o.dead || o.fid === sh.fid || !F.war[o.fid]) continue; const d = Math.hypot(o.x - sh.x, o.y - sh.y); if (d < bd) { bd = d; best = o; } } return best; }
function sellTrade(sh, t, from) {
  const k = sh.cargo.good, foreign = t.fid !== sh.fid; const v = sh.cargo.qty * GOODS[k].price * 1.4 * (foreign ? 1.3 : 1) * (t.han ? 1.3 : 1);
  const home = S.sets.get(sh.home); if (home) { home.wealth += v * 0.45; home.tradeQ += v * 0.45; }
  t.wealth += v * 0.2; t.tradeQ += v * 0.3; t.has[k] = S.year + 2;
  const F = S.facs.get(sh.fid), TF = S.facs.get(t.fid); if (F) F.treasury += v * 0.1; if (TF && foreign) TF.treasury += v * 0.08;
  S.tradeYear += v; S.goodVol[k] = (S.goodVol[k] || 0) + v; if (F) { F.exp = F.exp || {}; F.exp[k] = (F.exp[k] || 0) + v; }
  if (foreign && F && TF) { F.partners = F.partners || {}; TF.partners = TF.partners || {}; F.partners[TF.id] = (F.partners[TF.id] || 0) + v; TF.partners[F.id] = (TF.partners[F.id] || 0) + v; }
  sh.cargo = null; sh.earned = (sh.earned || 0) + v;
}
function landTarget(f, home) {
  let best = null, bs = 0;
  const fleetCap = SHIPS.land.cap * Math.max(1, S.ships.filter(o => o.fid === f.id && o.type === 'land' && o.state === 'dock').length);
  for (const t of S.sets.values()) { if (t.fid === f.id || t.fid === S.bid || t.dock < 0) continue; const atWar = f.war[t.fid]; const across = t.comp !== home.comp; if (!atWar && !(across && f.ag > 0.45 && (f.island || T.comp[t.cy * W + t.cx] !== T.mainComp))) continue; const d = Math.hypot(t.x - home.x, t.y - home.y); if (d > 100) continue; const D = defend(t); if (D > fleetCap * 1.3) continue; const sc = (t.pop * 2 + t.wealth * 0.2 + (t.capital ? 80 : 0)) * (t.han ? 2.5 : 1) * (across ? 2.5 : 1) / (d + 15); if (sc > bs) { bs = sc; best = t; } }
  return best;
}
function updateShips(dt) {
  for (const sh of S.ships) {
    if (sh.dead) continue; const B = SHIPS[sh.type]; const F = S.facs.get(sh.fid);
    if (!F) { sh.dead = true; continue; }
    const v = B.spd * dt; const home = shipHome(sh);
    if (!home) { sh.hp -= 2 * dt; if (sh.hp <= 0) sh.dead = true; continue; }
    if (sh.type === 'war') {
      const en = enemyShipNear(sh, sh.state === 'dock' ? 24 : 35);
      if (en && sh.hp > sh.maxhp * 0.3) { const d = Math.hypot(en.x - sh.x, en.y - sh.y); if (d > 5.5) { if (d < 14 && seaClear(sh, Math.floor(en.y) * W + Math.floor(en.x))) { sh.hdx = (en.x - sh.x) / d; sh.hdy = (en.y - sh.y) / d; const nx = sh.x + sh.hdx * v, ny = sh.y + sh.hdy * v; if (T.ocean[Math.floor(ny) * W + Math.floor(nx)]) { sh.x = nx; sh.y = ny; } } else shipGo(sh, coarseSea(en.x, en.y), v); } else { orbitShip(sh, en, v); navalFight(sh, en, dt); if (en.type === 'war' && !en.dead) navalFight(en, sh, dt); if (sh.hp <= 0 && !sh.dead) sinkShip(sh, en); } sh.state = 'hunt'; continue; }
      if (sh.state === 'hunt') sh.state = sh.op ? 'escort' : 'patrol';
      if (sh.state === 'escort') {
        // 상륙 함대 호위: 상륙선 무리의 한가운데를 따라간다
        const op = opOf(sh); const cv = op && !op.done ? S.ships.filter(o => o.op === op.id && o.type === 'land' && !o.dead) : [];
        if (!cv.length) { sh.op = null; const t0 = op && S.sets.get(op.tid); if (t0 && F.war[t0.fid]) { sh.state = 'raid'; sh.to = t0.id; sh.bT = 0; } else sh.state = 'back'; continue; }
        let cx = 0, cy = 0; for (const o of cv) { cx += o.x; cy += o.y; } cx /= cv.length; cy /= cv.length;
        const d = Math.hypot(cx - sh.x, cy - sh.y);
        if (d > 2.5) { const tj = Math.floor(cy) * W + Math.floor(cx); if (d < 12 && seaClear(sh, tj)) { sh.hdx = (cx - sh.x) / d; sh.hdy = (cy - sh.y) / d; const nx = sh.x + sh.hdx * v, ny = sh.y + sh.hdy * v; if (T.ocean[Math.floor(ny) * W + Math.floor(nx)]) { sh.x = nx; sh.y = ny; } } else shipGo(sh, coarseSea(cx, cy), v); }
        continue;
      }
    } else { const en = enemyShipNear(sh, 8); const guarded = sh.op && S.ships.some(o => o.op === sh.op && o.type === 'war' && Math.hypot(o.x - sh.x, o.y - sh.y) < 9); if (en && en.type === 'war') { if ((sh.state === 'sail' || sh.state === 'raid' || sh.state === 'colony') && !guarded) { sh.state = 'back'; if (sh.op) { const op = opOf(sh); sh.op = null; sh.wp = null; if (op) op.seaLoss = '상륙선이 적 판옥선을 피해 뱃머리를 돌림'; if (op && op.kind === 'colony') endOp(op, 'fail', '적 판옥선을 만나 뱃머리를 돌림'); } if (S.clock - (sh.fleeT || -99) > 20) { sh.fleeT = S.clock; const Ff = S.facs.get(sh.fid); if (Ff) log(Ff.base + '의 ' + SHIPS[sh.type].name + '이(가) 적 판옥선을 보고 뱃머리를 돌려 달아났다.', 'war'); } } if (Math.hypot(en.x - sh.x, en.y - sh.y) < 4) navalFight(sh, en, dt); if (sh.hp <= 0 && !sh.dead) sinkShip(sh, en); } }
    if (sh.state === 'dock') {
      if (Math.hypot(home.dock % W + 0.5 - sh.x, ((home.dock / W) | 0) + 0.5 - sh.y) > 1) { shipGo(sh, home.dock, v); continue; }
      sh.hp = Math.min(sh.maxhp, sh.hp + 3 * (sh.hulls || 1) * dt); sh.wait -= dt; if (sh.wait > 0) continue; sh.wait = 4 + rnd() * 4;
      if (sh.type === 'trade') {
        if (!home.spec || home.goods < 10 || home.blkUntil > S.clock) continue;
        let best = null, bs = 0;
        for (const t of S.sets.values()) { if (t === home || !t.port || t.dock < 0 || t.spec === home.spec || (t.fid !== sh.fid && F.war[t.fid]) || t.navBlk > S.clock) continue; const d = Math.hypot(t.x - home.x, t.y - home.y); if (d < 10) continue; const lack = (t.has[home.spec] || -1) >= S.year ? 0.5 : 1; const sc = (t.pop + t.wealth * 0.2) * lack * (t.fid !== sh.fid ? 1.3 : 1) * (t.han ? 1.5 : 1) * (1 + d * 0.01) / (d + 25); if (sc > bs) { bs = sc; best = t; } }
        if (!best) continue; const qty = Math.min(home.goods, 15 + home.pop * 0.2); home.goods -= qty; sh.cargo = { good: home.spec, qty }; sh.to = best.id; sh.state = 'sail';
      } else if (sh.type === 'war') {
        if (sh.hp < sh.maxhp * 0.8 || !F.navTarget) continue;
        const tgt = S.sets.get(F.navTarget); if (!tgt || tgt.dock < 0) continue;
        if (tgt.fid === sh.fid && tgt.id === home.id && F.navMode === 'defend') { sh.state = 'patrol'; sh.bT = 0; continue; }
        sh.to = tgt.id; sh.state = 'raid'; sh.bT = 0;
        if (S.clock - (F.fleetLog || -99) > 25) { F.fleetLog = S.clock; const n = S.ships.filter(o => o.fid === sh.fid && o.type === 'war' && (o.state === 'dock' || o.state === 'raid')).length; if (n >= 2) log(F.base + '의 판옥선 ' + n + '척이 ' + (sh.cmd ? sh.cmd.title + ' ' + sh.cmd.name + '의 지휘 아래 ' : '') + setName(tgt) + '(으)로 ' + ({ defend: '적 함대를 막으러', escort: '상륙을 호위하러', attack: '출진했다' }[F.navMode] || '출진했다') + (F.navMode === 'attack' ? '.' : ' 나섰다.'), 'war'); }
      }
      // 상륙선은 나라의 작전계획(상륙 작전·개척 원정)에 따라서만 움직인다 → planAmphOp / planColony
      continue;
    }
    if (sh.state === 'opwait') { const op = opOf(sh); if (!op || op.done || op.stage !== 'load') { sh.wp = null; sh.state = sh.army ? 'sail' : 'back'; } continue; }
    if (sh.state === 'colony') {
      if (!sh.colony) { sh.state = 'back'; continue; }
      const bx = sh.beach % W + 0.5, by = ((sh.beach / W) | 0) + 0.5;
      const bd0 = Math.hypot(bx - sh.x, by - sh.y); if (bd0 < (sh.bestD == null ? 1e9 : sh.bestD) - 0.3) { sh.bestD = bd0; sh.stuck = 0; } // 다가가고 있으면 막힌 게 아니다
      if (bd0 > 1.2) { if (!shipGo(sh, sh.beach, v) || sh.stuck > 80) { sh.bestD = null; const op = opOf(sh); if (op) endOp(op, 'fail', '뱃길이 막힘'); sh.state = 'back'; sh.stuck = 0; } continue; }
      colonyLand(sh); admXp(sh, 10); sh.state = 'back'; sh.bestD = null; continue;
    }
    if (sh.state === 'sail' || sh.state === 'raid') {
      const t = S.sets.get(sh.to);
      if (sh.wp != null && sh.wp >= 0) { const wx = sh.wp % W + 0.5, wy = ((sh.wp / W) | 0) + 0.5; if (Math.hypot(wx - sh.x, wy - sh.y) > 1.4) { if (!shipGo(sh, sh.wp, v) || sh.stuck > 60) { sh.wp = null; sh.stuck = 0; sh.state = 'opwait'; } } else sh.state = 'opwait'; continue; }
      if (sh.reinf && (!t || t.fid !== sh.fid)) { sh.state = 'back'; continue; } // 교두보가 이미 떨어졌으면 증원군을 싣고 되돌아간다
      if (!t || t.dock < 0 || (sh.type === 'land' && t.fid === sh.fid && !sh.army && !sh.reinf)) { sh.state = 'back'; continue; }
      const dk = (sh.type === 'land' && sh.beach != null && sh.beach >= 0) ? sh.beach : t.dock;
      const dx = dk % W + 0.5, dy = ((dk / W) | 0) + 0.5;
      if (sh.op) { const d0 = Math.hypot(dx - sh.x, dy - sh.y); if (d0 < (sh.bestD == null ? 1e9 : sh.bestD) - 0.3) { sh.bestD = d0; sh.stuck = 0; } }
      if (Math.hypot(dx - sh.x, dy - sh.y) > 1.1) { if (!shipGo(sh, dk, v) || sh.stuck > 60) { sh.state = 'back'; sh.stuck = 0; } continue; }
      if (sh.type === 'trade') { sellTrade(sh, t); if (t.spec && t.goods >= 8 && t.spec !== home.spec) { const q = Math.min(t.goods, 12 + t.pop * 0.15); t.goods -= q; sh.cargo = { good: t.spec, qty: q, back: true }; } sh.state = 'back'; continue; }
      if (sh.type === 'land' && sh.reinf) {
        const z = sh.reinf.size; sh.reinf = null; t.garrison += z * 0.7; t.pop += z * 0.3; t.morale = Math.min(100, (t.morale || 50) + 10); if (t.bh) t.bh.until = Math.max(t.bh.until, S.clock + 20); admXp(sh, 8);
        log((F ? F.base + '의 ' : '') + '증원군 ' + Math.round(z) + '명이 ' + setName(t) + '에 닿아 성벽에 올랐다.', 'war');
        sh.beach = null; sh.bestD = null; sh.state = 'back'; continue;
      }
      if (sh.type === 'land' && sh.army) {
        const a = sh.army; sh.army = null; let j = nearestWalk(dx, dy); if (j >= 0 && T.comp[j] !== t.comp && t.dock >= 0) { const j2 = nearestWalk(t.dock % W + 0.5, ((t.dock / W) | 0) + 0.5); if (j2 >= 0) j = j2; }
        if (j >= 0) {
          a.x = j % W + 0.5; a.y = ((j / W) | 0) + 0.5; a.state = 'march'; a.morale = Math.min(100, a.morale + 8); a.supply = 100; a.landed = true; S.armies.push(a); const AF = S.facs.get(a.fid); admXp(sh, 25);
          const op = opOf(a);
          if (op && !op.done && op.stage !== 'assault') { a.state = 'muster'; a.rx = a.x; a.ry = a.y; if (op.stage !== 'land') { op.stage = 'land'; op.landT = S.clock; } } // 교두보: 다른 배가 닿을 때까지 해안을 지킨다
          const msg = (AF ? AF.base + '의 ' : '') + a.cmd.title + ' ' + a.cmd.name + '이(가) 군사 ' + Math.round(a.size) + '명을 이끌고 ' + setName(t) + ' 앞바다에 상륙했다.' + (sh.cmd ? ' 배는 ' + sh.cmd.title + ' ' + sh.cmd.name + '이(가) 몰았다.' : '');
          if (op) opLog(op, msg); else { log(msg, 'war'); news('naval', setName(t) + ' 해안 상륙', msg, t.x, t.y); }
        }
        sh.op = null; sh.beach = null; sh.bestD = null; sh.state = 'back'; continue;
      }
      if (sh.type === 'war') {
        if (t.fid === sh.fid || !F.war[t.fid]) { sh.bT += dt; if (sh.bT > 25) sh.state = 'back'; continue; }
        sh.bT += dt; t.navBlk = S.clock + 1.5; sh.sT += dt;
        if (sh.sT >= 1.4) { sh.sT -= 1.4; const hn = Math.min(6, sh.hulls || 1); t.pop = Math.max(1, t.pop - 0.8 * hn); t.arrows = Math.max(0, t.arrows - 2 * hn); t.morale = Math.max(0, t.morale - 3 * Math.sqrt(hn)); t.wealth *= Math.pow(0.97, hn); t.burnUntil = S.clock + 3; sh.hp -= t.tower * 2 + (t.arrows > 5 ? 1 : 0); sfx('cannon', sh.x, sh.y); S.fx.push({ t: 'cannon', x: sh.x, y: sh.y, x1: t.x, y1: t.y, age: 0, life: 0.6 }); if (sh.hulls > 1) hullLoss(sh, null); if (sh.hp <= 0) { sinkShip(sh, null); continue; } }
        if (sh.bT > 20 || !F.war[t.fid] || sh.hp < sh.maxhp * 0.4) { sh.state = 'back'; if (S.clock - (F.navLog || -99) > 15) { F.navLog = S.clock; log(F.base + '의 판옥선이 ' + setName(t) + ' 포구를 두들기고 물러났다.', 'war'); } }
        continue;
      }
      sh.state = 'back'; continue;
    }
    if (sh.state === 'patrol' && sh.type === 'war') { sh.bT = (sh.bT || 0) + dt; if (sh.bT < 25) { sh.hp = Math.min(sh.maxhp, sh.hp + 1 * dt); continue; } }
    if (sh.state === 'back' || sh.state === 'patrol') {
      if (Math.hypot(home.dock % W + 0.5 - sh.x, ((home.dock / W) | 0) + 0.5 - sh.y) > 1.1) { if (!shipGo(sh, home.dock, v)) sh.stuck++; if (sh.stuck > 80) { sh.x = home.dock % W + 0.5; sh.y = ((home.dock / W) | 0) + 0.5; sh.stuck = 0; } continue; }
      if (sh.type === 'trade' && sh.cargo) { const k = sh.cargo.good; const v2 = sh.cargo.qty * GOODS[k].price * 1.3; home.wealth += v2 * 0.6; home.tradeQ += v2 * 0.4; home.has[k] = S.year + 2; S.tradeYear += v2; S.goodVol[k] = (S.goodVol[k] || 0) + v2; sh.cargo = null; }
      if (sh.army) { const a = sh.army; sh.army = null; home.pop += a.size * (1 - (a.mf || 0)); releaseGen(a); }
      if (sh.colony) { home.pop += sh.colony.pop; home.food += sh.colony.food; sh.colony = null; }
      if (sh.reinf) { home.pop += sh.reinf.size; sh.reinf = null; }
      if (sh.op) { const op = opOf(sh); sh.op = null; if (op && op.kind === 'colony') endOp(op, 'fail', '개척민이 되돌아옴'); }
      sh.beach = null; sh.wp = null; sh.bestD = null;
      sh.state = 'dock'; sh.wait = 3 + rnd() * 4;
    }
  }
  S.ships = S.ships.filter(sh => !sh.dead);
}

