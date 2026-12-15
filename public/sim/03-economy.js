'use strict';
// 한반도 월드박스 시뮬레이션 — 고을 경제 (농사·인구·세금·성벽)
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- economy ----------
const YPT = 28, FORAGE = 0.22;
// 풀린 논밭 칸 기록: 못 채운 고을이 철마다 후보 땅 전체를 다시 훑지 않도록, 자기 둘레에서 땅이 풀렸을 때만 다시 본다
const FREE_LOG = 4096;
function releaseClaim(i) { S.claim[i] = -1; if (!S.freeLog) { S.freeLog = new Int32Array(FREE_LOG); S.freeN = 0; } S.freeLog[S.freeN % FREE_LOG] = i; S.freeN++; }
function freedNear(s) {
  const n = S.freeN || 0, v = s.scanV || 0; if (n === v) return false; if (n - v > FREE_LOG) return true;
  let b = s.cbox; if (!b) { b = s.cbox = [W, H, -1, -1]; for (const i of s.cand) { const x = i % W, y = (i / W) | 0; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } }
  for (let k = v; k < n; k++) { const i = S.freeLog[k % FREE_LOG], x = i % W, y = (i / W) | 0; if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) return true; }
  return false;
}
function adjustFarm(s, want) {
  want = Math.min(want, s.cand.length);
  while (s.farm.length > want) { const i = s.farm.pop(); if (S.claim[i] === s.id) releaseClaim(i); }
  // 지난번에 후보 땅을 끝까지 훑고도 못 채웠고, 그 뒤로 내 후보 땅 둘레에서 풀린 땅이 없다면 다시 훑어 봐야 빈 땅이 없다 (결과는 같다)
  // 내 논밭은 이미 내 것(S.claim = 내 id)이라 '빈 땅(-1)'만 고르면 저절로 걸러진다
  if (s.farm.length < want && !(s.scanFull && !freedNear(s))) {
    for (const i of s.cand) { if (s.farm.length >= want) break; if (S.claim[i] === -1) { S.claim[i] = s.id; s.farm.push(i); } }
    s.scanFull = s.farm.length < want; s.scanV = S.freeN || 0;
  }
  let sum = 0; for (const i of s.farm) sum += T.fert[i]; s.avgFert = s.farm.length ? sum / s.farm.length : 0.2;
}
function defend(s) {
  const f = S.facs.get(s.fid); const men = s.pop * 0.28;
  const wm = 1 + 0.7 * s.wall; const hz = (f && f.rank === 3 && f.gov === 'clan') ? 1.25 : 1;
  // 교두보: 바다를 건너 갓 빼앗은 고을은 상륙군이 목책을 두르고 버틴다 (증원이 닿을 때까지)
  const bh = (s.bh && s.bh.fid === s.fid && S.clock < s.bh.until) ? 1.5 : 1;
  return bh * (s.terrM || 1) * (ft(f, 'build') ? 1.1 : 1) * (f ? equip(f) : 1) * (0.55 + 0.45 * (s.morale == null ? 1 : s.morale / 100)) * ((men + s.garrison) * wm * hz * (1 + 0.12 * s.bar) + s.arrows * 0.6 * (s.wall > 0 ? 1.2 : 0.6) * (1 + 0.2 * s.tower));
}
const WALL_POP = [18, 45, 100], WALL_COST = [50, 150, 400];
function pay(s, c) { const w = Math.min(s.wealth, c); s.wealth -= w; s.food -= c - w; }
function equip(f) { return f ? 1 + 0.35 * clamp(((f.gdpPc || 0) - 6) / 6, 0, 1) : 1; }
function econ(s) {
  const f = S.facs.get(s.fid); const g = (f && f.rank === 3 && f.gov) ? GOV[f.gov] : null;
  if (s.pop < 1) { destroySettlement(s, setName(s) + '이(가) 사라졌다.'); return; }
  const lw = localWeather(s);
  if (s.han) { if (S.weather.mode === 'natural') { lw.m = Math.max(lw.m, 1) * 1.3; lw.d = 0; } else lw.m *= 1.15; }
  const blk = s.blkUntil > S.clock;
  if (lw.d > 0.5) s.sawDrought = true;
  const L = s.pop * 0.62; const farmers = L * 0.6;
  adjustFarm(s, Math.max(1, Math.round(farmers / 1.4)));
  let prod = 0;
  if (S.season === 2) {
    const pen = 0.8 * lw.d * (1 - 0.3 * s.res - (T.rdist[s.cy * W + s.cx] >= 0 && T.rdist[s.cy * W + s.cx] < 5 ? 0.2 : 0));
    prod = s.farm.length * s.avgFert * YPT * lw.m * (g ? g.farm : 1) * farmPol(f) * (1 - clamp(pen, 0, 0.95)) * (!s.han && s.riv ? 1.1 : 1) * (ft(f, 'farm') ? 1.15 : 1);
    if (blk) prod *= 0.25;
    s.lastHarvest = prod;
  }
  const coastB = (T.cdist[s.cy * W + s.cx] < 5 ? 0.4 : 0) + (T.rdist[s.cy * W + s.cx] >= 0 && T.rdist[s.cy * W + s.cx] < 4 ? 0.25 : 0);
  const fg = blk ? 0 : s.pop * FORAGE * (S.season === 3 ? 0.5 : 1) * (1 + coastB) * (s.han ? 1.4 : 1);
  s.food += prod + fg;
  // crafts, commerce, GDP
  let crafts = 0;
  if (s.spec && !s.castle) { const q = s.pop * 0.04 * (s.capital ? 1.2 : 1) * (blk ? 0.3 : 1); s.goods = Math.min(s.pop * 1.5 + 10, s.goods + q); crafts = q * GOODS[s.spec].price; }
  let variety = 0; for (const k in s.has) if (s.has[k] >= S.year) variety++; s.variety = variety;
  const commerce = blk ? 0 : (s.landmark ? 1.12 : 1) * (s.wealth * 0.04 + s.pop * 0.15 * (1 + variety * 0.1) * (s.capital ? 1.5 : 1)) * (s.han ? 1.5 : 1) * (ft(f, 'trade') ? 1.25 : 1);
  const tq = s.tradeQ || 0; s.tradeQ = 0;
  s.gdp = s.gdp * 0.75 + prod + fg * 0.5 + crafts + commerce + tq;
  s.wealth = s.wealth * 0.96 + crafts * 0.5 + commerce * 0.3;
  s.taxBase = crafts + commerce + tq;
  const cap = Math.max(8, s.pasture * 5);
  if (S.season < 2) s.live += s.live * 0.22 * (1 - s.live / cap); else if (S.season === 3) s.live *= 0.94;
  s.food += s.live * 0.05;
  if (s.castle && f && !s.cut) { const give = Math.min(f.treasury, Math.max(0, (s.pop + s.garrison) * 2 - s.food)); s.food += give; f.treasury -= give; }
  const need = s.pop + s.garrison * 0.5;
  s.food -= need; s.starve = Math.max(0, s.starve - 1);
  if (s.food < 0 && !blk && s.wealth > 0) { const price = 1.5 * ((lw.d > 0.5 || lw.m < 0.7) ? 2 : 1); const buy = Math.min(-s.food, s.wealth / price); s.food += buy; s.wealth -= buy * price; s.bought = buy; }
  if (s.food < 0) {
    let def = -s.food; s.food = 0;
    const sl = Math.min(s.live, def / 3); s.live -= sl; def -= sl * 3;
    if (def > 0) {
      const deaths = Math.min(s.pop * 0.3, def * 0.9) * (ft(f, 'hardy') ? 0.6 : 1); s.pop -= deaths; s.starve = 3; if (s.fid === S.myFid && S.myFid != null) S.famD = (S.famD || 0) + deaths; // 대기근 위기 카드용
      if (deaths > Math.max(3, s.pop * 0.08) && S.season !== (s.lastFamine || -1) + 0) { if (!s.famLog || S.year - s.famLog >= 2) { log(setName(s) + '에 기근이 들어 ' + Math.round(deaths) + '명이 굶어 죽었다.', 'bad'); s.famLog = S.year; } }
    }
  }
  if (s.starve > 0 && f && f.rank === 3 && f.pol && f.pol.relief && f.treasury > 10 && !s.castle) { const give = Math.min(f.treasury, s.pop * 2); s.food += give; f.treasury -= give; s.starve = 0; }
  if (s.castle && s.food < 1 && s.garrison > 0) s.garrison *= 0.9;
  const fcap = 80 + s.pop * 3 * (1 + s.gran * 0.6);
  s.food *= (1 - 0.08 / (1 + s.gran));
  if (s.food > fcap) s.food = fcap;
  if (lw.plague) { const d = s.pop * 0.07 * (ft(f, 'hardy') ? 0.6 : 1); s.pop -= d; }
  const reserve = s.food / Math.max(1, s.pop);
  const gr = s.starve > 0 ? 0 : (reserve < 1.5 ? 0.002 : 0.004 + 0.008 * clamp((reserve - 2) / 6, 0, 1)) + 0.001 * clamp(s.wealth / (s.pop * 3 + 1), 0, 1) + variety * 0.0002 + (s.han && !s.starve ? 0.003 : 0) + (ft(f, 'fertile') && !s.starve ? 0.002 : 0);
  s.pop += s.pop * gr - s.pop * 0.003;
  s.arrows = Math.min(15 + s.tower * 25 + s.pop * 0.6 * (1 + s.wall * 0.5), s.arrows + s.pop * 0.03 * (1 + s.wall) * (reserve > 2 ? 1 : 0.3) * (ft(f, 'archer') ? 1.4 : 1));
  if (s.vetXp) s.vetXp *= 0.97;
  if (s.fear > 0) s.fear--;
  if (s.cd > 0) s.cd--;
  if (s.castle && f) { const gc = s.outpost ? (s.post === 'atk' ? 36 : 28) + s.wall * 6 : 40 + s.wall * 12 + s.bar * 15; s.garrison = Math.min(gc, s.garrison + 2 + (s.bar > 0 ? 1 : 0)); }
  if (s.outpost) s.pop = Math.min(s.pop, 8);
  // building
  if (s.build) {
    s.build.left--;
    if (s.build.left <= 0) {
      const b = s.build; s.build = null;
      if (b.kind === 'wall') { s.wall = Math.min(3, s.wall + 1); log(setName(s) + '에 ' + ['', '목책', '토성', '석성'][s.wall] + '이(가) 완성되었다.', 'build'); }
      else if (b.kind === 'gran') { s.gran++; log(setName(s) + '에 곳간이 늘었다.', 'build'); }
      else if (b.kind === 'res') { s.res++; log(setName(s) + '에 저수지를 쌓았다.', 'build'); }
      else if (b.kind === 'tower') { s.tower++; log(setName(s) + '에 망루가 섰다.', 'build'); }
      else if (b.kind === 'landmark') { const ff = S.facs.get(s.fid); const cu = CULTURES[(ff && ff.culture) || s.cult]; s.landmark = (ff && ff.culture) || s.cult; s.lmName = s.base + ' ' + cu.lm; const msg = (ff ? Sim_facName(ff) + '이(가) ' : '') + cu.name + '으로 ' + s.lmName + '을(를) 세웠다. ' + cu.lmd; log(msg, 'build'); news('culture', s.lmName + ' 완공', msg, s.x, s.y); deed(ff, s.lmName + ' 건립'); }
      else if (b.kind === 'port') { s.port = 1; log(setName(s) + '에 항구가 열렸다. 배가 드나들 수 있다.', 'build'); }
      else if (b.kind === 'yard') { s.yard = 1; const ff = S.facs.get(s.fid); const msg = (ff ? ff.base + ' ' + RANKS[ff.rank] + '이(가) ' : '') + setName(s) + '에 조선소를 세웠다. 이제 무역선과 판옥선, 상륙선을 지을 수 있다.'; log(msg, 'build'); news('naval', setName(s) + ' 조선소 완공', msg, s.x, s.y); }
      else if (b.kind === 'bar') { s.bar++; const ff = S.facs.get(s.fid); log(setName(s) + '에 ' + ((s.capital && ff && ff.gov === 'junta') ? '막부' : '군영') + '이(가) 세워졌다.', 'build'); }
    }
  } else if (!(f && f.bandit) && rnd() < 0.4) {
    const treas = (s.castle && f) ? f.treasury : s.food + s.wealth;
    const bm = ft(f, 'build') ? 0.7 : 1, sea = ft(f, 'sea');
    if (s.res < 2 && s.pop >= 40 && (s.sawDrought || rnd() < 0.04) && s.food >= 80 * (s.res + 1)) { s.food -= 80 * (s.res + 1); s.build = { kind: 'res', left: 3 }; s.sawDrought = false; }
    else if (s.wall < 3 && (s.fear > 0 || (f && f.rank >= 2) || s.pop > 60 || rnd() < 0.05) && (s.pop >= WALL_POP[s.wall] || (s.castle && s.wall < 3)) && treas >= WALL_COST[s.wall] * (s.castle ? 0.6 : 1) * bm) {
      const c = WALL_COST[s.wall] * (s.castle ? 0.6 : 1) * bm; if (s.castle && f) f.treasury -= c; else pay(s, c); s.build = { kind: 'wall', left: 2 + s.wall };
    } else if (s.gran < 3 && s.pop >= 30 && s.food > fcap * 0.75 && s.food >= 30 * (s.gran + 1)) { s.food -= 30 * (s.gran + 1); s.build = { kind: 'gran', left: 2 }; }
    else if (s.tower < 3 && s.wall >= 1 && (s.castle || s.fear > 0 || s.pop > 80) && treas >= 70 * (s.tower + 1) * bm) { if (s.castle && f) f.treasury -= 70 * (s.tower + 1) * bm; else pay(s, 70 * (s.tower + 1) * bm); s.build = { kind: 'tower', left: 2 }; }
    else if (!s.landmark && !s.castle && s.pop >= 150 && s.wealth >= 600 && f && f.rank >= 2 && rnd() < 0.04 && setsOf(f).filter(o => o.landmark || (o.build && o.build.kind === 'landmark')).length < 1 + Math.floor(f.n / 7)) { s.wealth -= 500; s.build = { kind: 'landmark', left: 6 }; }
    else if (!s.port && s.dock >= 0 && !s.castle && s.pop >= (s.comp !== T.mainComp || sea ? 35 : 55) && f && f.rank >= 1 && treas >= (sea ? 180 : 260) && rnd() < (sea ? 0.7 : 0.5)) { pay(s, sea ? 180 : 260); s.build = { kind: 'port', left: 4 }; }
    else if (s.port && !s.yard && f && f.rank >= (s.comp !== T.mainComp || sea ? 1 : 2) && f.treasury >= (s.comp !== T.mainComp ? 500 : sea ? 600 : 900) && setsOf(f).filter(o => o.yard).length < 1 + Math.floor(f.n / 10) && rnd() < 0.3) { f.treasury -= s.comp !== T.mainComp ? 400 : 600; s.build = { kind: 'yard', left: 8 }; }
    else if (s.bar < 2 && ((s.castle && !s.outpost) || s.capital) && f && f.rank >= 2 && treas >= 120 * (s.bar + 1)) { if (s.castle) f.treasury -= 120 * (s.bar + 1); else pay(s, 120 * (s.bar + 1)); s.build = { kind: 'bar', left: 3 }; }
  }
  // emigration
  let maxPop = (s.capital ? 2.2 : 1) * (42 + 12 * s.wall) * (s.castle ? 0.7 : 1) * (s.han ? 1.4 : 1);
  // 변경 고을: 둘레에 아무도 차지하지 않은 땅이 있으면 더 적은 인구로도 사람을 내보낸다 (v3.8).
  // 예전엔 변경의 작은 고을(인구 30명 안팎)이 42명을 못 넘어, 처음 10년은 거의 아무도 고을을 세우지 않았고
  // 100년이 지나도 만주·연해주·홋카이도의 기름진 땅 절반이 비어 있었다
  const front = !s.castle && !(f && f.bandit) && s.pop > maxPop * 0.7 && frontier(s);
  if (front) maxPop *= 0.7;
  // 상한에 가까워지면 갑자기 멈추지 않고 서서히 줄어든다. '팽창' 기조인 왕국은 상한을 더 받고 더 먼 곳까지 땅을 찾는다.
  // 빈 땅으로 나가는 변경 이주는 상한을 조금(5분의 1) 넘겨도 된다. 상한은 안쪽을 빽빽이 채우는 것만 막는다
  const room = facCap(f) - S.sets.size + (front ? Math.round(SET_CAP * 0.2) : 0), expand = f && f.rank === 3 && f.pol && f.pol.stance === 2;
  if (s.pop > maxPop && room <= 60 && !s.castle && !(f && f.bandit)) S.capHit = (S.capHit || 0) + 1; // 상한 때문에 못 나간 이주: 읍 통합의 신호
  if (s.pop > maxPop && room > 0 && !s.castle && !(f && f.bandit) && (room > 60 || rnd() < room / 60)) {
    // 초원(말갈·거란풍) 고을은 메마른 목초지에도 띄엄띄엄 자리 잡는다 (v3.0: 넓어진 초원이 비어 있지 않게)
    const stp = s.cult === 'steppe', o = { sep: stp ? 8 : 6.5, fert: stp ? 0.13 : 0.22 };
    // 변경 고을은 먼저 빈 땅에서 자리를 찾고, 없으면 예전처럼 아무 데나 찾는다
    let site = front ? findSite(s.x, s.y, stp ? 7 : 6, (expand ? 18 : 14) + (stp ? 3 : 0), { sep: o.sep, fert: o.fert, free: true }) : null;
    if (!site) site = findSite(s.x, s.y, stp ? 7 : 6, (expand ? 18 : 12) + (stp ? 3 : 0), o);
    if (site) {
      const k = s.pop * 0.34; s.pop -= k;
      const ns = newSettlement(site.x, site.y, s.fid, k, { food: Math.min(s.food * 0.3, k * 6) }); s.food *= 0.7; ns.live = s.live * 0.25; s.live *= 0.75;
      S.dirty = true;
    }
  }
}


// --- 읍 통합 ---
// 고을 수가 상한에 가까운데 이주하려는 고을이 있으면, 나라 안쪽(적 고을이 멀리 있는 곳)의 작은 고을을 가까운 큰 고을에 합친다.
// 그렇게 빈 자리에 변경의 새 고을이 들어선다. (예전엔 상한에 닿으면 빈 땅이 남아 있어도 확장이 뚝 끊겼다)
const MERGE_R = 8, MERGE_SAFE = 16;
// 이보다 먼 고을은 합병 상대도, 위협도 아니므로 거리 계산 전에 건너뛴다 (결과는 같고 훨씬 빠르다)
const MERGE_FAR = Math.max(MERGE_R, MERGE_SAFE) + 1;
function mergeStep() {
  const want = Math.min(4, Math.floor((S.capHit || 0) / 3)); S.capHit = 0;
  if (!want || S.sets.size < SET_CAP - 40) return;
  const arr = [...S.sets.values()], busy = new Set();
  for (const a of S.armies) busy.add(a.tid); for (const o of S.ops) if (!o.done) busy.add(o.tid);
  // 고을을 MERGE_FAR 크기 격자에 넣어 두고, 둘레 9칸만 살핀다 (순서는 arr 순서 그대로라 결과는 같다)
  const G = new Map(), gk = (gx, gy) => gx * 4096 + gy;
  for (let i = 0; i < arr.length; i++) { const o = arr[i], k = gk(Math.floor(o.x / MERGE_FAR), Math.floor(o.y / MERGE_FAR)); let c = G.get(k); if (!c) G.set(k, c = []); c.push(i); }
  const cand = [], near = [];
  for (const a of arr) {
    if (a.castle || a.capital || a.port || a.landmark || a.outpost || a.han || a.build || busy.has(a.id) || a.fid === S.bid || a.pop >= 160) continue;
    const F = S.facs.get(a.fid); if (!F) continue;
    near.length = 0; const gx = Math.floor(a.x / MERGE_FAR), gy = Math.floor(a.y / MERGE_FAR);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const c = G.get(gk(gx + dx, gy + dy)); if (c) for (const i of c) near.push(i); }
    near.sort((p, q) => p - q);
    let host = null, hd = MERGE_R, safe = true;
    for (const i of near) {
      const o = arr[i];
      if (o === a) continue; const ox = o.x - a.x, oy = o.y - a.y; if (ox > MERGE_FAR || ox < -MERGE_FAR || oy > MERGE_FAR || oy < -MERGE_FAR) continue; const d = Math.hypot(ox, oy);
      if (o.fid !== a.fid) { if (d < MERGE_SAFE && (F.war[o.fid] || o.fid === S.bid)) { safe = false; break; } continue; }
      if (o.comp === a.comp && !o.outpost && o.pop > a.pop && d < hd) { hd = d; host = o; }
    }
    if (safe && host) cand.push([a, host]);
  }
  cand.sort((p, q) => p[0].pop - q[0].pop);
  let n = 0; const gone = new Set();
  for (const [a, h] of cand) {
    if (n >= want) break; if (gone.has(a.id) || gone.has(h.id)) continue;
    h.pop += a.pop * 0.9; h.food += a.food; h.wealth += a.wealth; h.live += a.live || 0; h.garrison = (h.garrison || 0) + (a.garrison || 0);
    const F = S.facs.get(a.fid);
    if (h.pop >= 120 || (F && F.rank >= 2)) log((F ? F.base + '의 ' : '') + setName(a) + ' 백성이 이웃 ' + setName(h) + '(으)로 옮겨 가 한 고을이 되었다.', '');
    if (S.oracle && S.oracle.tid === a.id) { S.oracle.tid = h.id; S.oracle.tname = setName(h); S.oracle.x = h.x; S.oracle.y = h.y; } // 신탁의 고을이 이웃과 합쳐지면 합친 고을을 노린다
    destroySettlement(a, null); gone.add(a.id); gone.add(h.id); n++;
  }
  if (n) { rebuildByFac(); S.dirty = true; }
}


// 변경 고을인가: 고을에서 9~13칸 떨어진 열여섯 곳 가운데 아무도 차지하지 않은 기름진 땅이 있으면 그렇다 (난수를 쓰지 않는다)
const FRONT_D = []; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; FRONT_D.push([Math.cos(a), Math.sin(a)]); }
function frontier(s) {
  const comp = T.comp[s.cy * W + s.cx];
  for (const r of [9, 13]) for (const [dx, dy] of FRONT_D) {
    const x = Math.floor(s.x + dx * r), y = Math.floor(s.y + dy * r); if (!inb(x, y)) continue; const i = idx(x, y);
    if (S.owner[i] < 0 && T.build[i] && T.comp[i] === comp && T.fert[i] >= 0.2) return true;
  }
  return false;
}
