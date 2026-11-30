'use strict';
// 한반도 월드박스 시뮬레이션 — 교역·도로·보급로
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- trade ----------
function tradeSpawn() {
  if (S.caravans.length >= 40) return; let made = 0;
  const list = [...S.sets.values()].filter(s => s.spec && !s.castle && s.pop >= 30 && s.goods >= 8 && !(s.blkUntil > S.clock) && !s.cut); shuffle(list);
  for (const s of list) {
    if (made >= 7 || S.caravans.length >= 40) break; if (rnd() > 0.4) continue;
    const f = S.facs.get(s.fid); if (!f) continue; let best = null, bs = 0;
    for (const t of S.sets.values()) {
      if (t === s || t.castle || t.comp !== s.comp || t.pop < 25 || t.spec === s.spec || t.blkUntil > S.clock) continue;
      const d = dist(s, t); if (d > 45 || d < 4) continue;
      if (t.fid !== s.fid && f.war[t.fid]) continue;
      const lack = (t.has[s.spec] || -1) >= S.year ? 0.4 : 1;
      const sc = (t.pop + t.wealth * 0.2) * lack * (t.fid !== s.fid ? 1.3 : 1) * (1 + 0.015 * d) / (d + 12);
      if (sc > bs) { bs = sc; best = t; }
    }
    if (!best) continue;
    const qty = Math.min(s.goods, 6 + s.pop * 0.15); s.goods -= qty;
    S.caravans.push({ id: ++S.cidc, from: s.id, to: best.id, ofid: s.fid, fid: -2, good: s.spec, qty, x: s.x, y: s.y, hdx: 1, hdy: 0, stuck: 0, state: 'march', d0: dist(s, best) }); made++;
  }
}
function arrive(c, t) {
  const s = S.sets.get(c.from); const foreign = t.fid !== c.ofid; const k = c.good;
  const v = c.qty * GOODS[k].price * (1 + 0.015 * c.d0) * (foreign ? 1.3 : 1) * ((s && s.han) || t.han ? 1.3 : 1);
  if (s) { s.wealth += v * 0.5; s.tradeQ += v * 0.5; }
  t.wealth += v * 0.2; t.tradeQ += v * 0.3; t.has[k] = S.year + 2;
  const of = S.facs.get(c.ofid), tf = S.facs.get(t.fid);
  if (of && of.rank >= 1) of.treasury += v * 0.08; if (tf && tf.rank >= 1 && foreign) tf.treasury += v * 0.08;
  S.tradeYear += v; S.goodVol[k] = (S.goodVol[k] || 0) + v;
  if (of) { of.exp = of.exp || {}; of.exp[k] = (of.exp[k] || 0) + v; }
  if (foreign && of && tf) { of.partners = of.partners || {}; tf.partners = tf.partners || {}; of.partners[tf.id] = (of.partners[tf.id] || 0) + v; tf.partners[of.id] = (tf.partners[of.id] || 0) + v; }
}
function updateCaravans(dt) {
  for (const c of S.caravans) {
    const t = S.sets.get(c.to); if (!t) { c.dead = true; continue; }
    for (const a of S.armies) {
      if (Math.abs(a.x - c.x) > 1.6 || Math.abs(a.y - c.y) > 1.6) continue;
      const F = S.facs.get(a.fid); if (!F) continue;
      if (!isFoe(F, c.ofid) && !isFoe(F, t.fid)) continue;
      const v = c.qty * GOODS[c.good].price; F.treasury += v * 0.6; a.morale = Math.min(100, a.morale + 3); c.dead = true;
      if (v > 25 && S.clock - (S.raidLog || -99) > 6) { S.raidLog = S.clock; log(F.base + '의 군대가 ' + GOODS[c.good].name + ' 상단을 털어 ' + Math.round(v * 0.6) + '냥을 빼앗았다.', 'war'); }
      break;
    }
    if (c.dead) continue;
    if (dist(c, t) < 1.3) { arrive(c, t); c.dead = true; continue; }
    if (!armyGo(c, t.x, t.y, 2.2 * dt) || c.stuck > 50) c.dead = true;
  }
  S.caravans = S.caravans.filter(c => !c.dead);
}

function buildRoads() {
  const roads = [];
  for (const [fid, sets] of S.byFac) {
    if (sets.length < 2) continue;
    // 남은 고을마다 '이미 이은 고을 중 가장 가까운 곳'과 그 거리를 기억해 두고, 새로 이을 때마다 그 고을 기준으로만 고친다.
    // (예전엔 한 번 이을 때마다 모든 쌍을 다시 재서 고을이 많은 나라에서 무척 느렸다. 고르는 길은 예전과 같다)
    const rest = sets.slice(1), kd = [], ka = [];
    const touch = n => { for (let i = 0; i < rest.length; i++) { const r = rest[i]; if (n.comp !== r.comp) continue; const d = dist(n, r); if (d < kd[i]) { kd[i] = d; ka[i] = n; } } };
    for (let i = 0; i < rest.length; i++) { kd.push(1e9); ka.push(null); }
    touch(sets[0]);
    while (rest.length) {
      let bi = -1, bd = 1e9;
      for (let i = 0; i < rest.length; i++) if (kd[i] < bd) { bd = kd[i]; bi = i; }
      if (bi < 0 || bd > 36) { const n = rest.shift(); kd.shift(); ka.shift(); touch(n); continue; }
      const a = ka[bi], b = rest[bi];
      roads.push({ a: a.id, b: b.id, fid, cut: false, ph: rnd(), pa: [a.x, a.y], pb: [b.x, b.y] });
      rest.splice(bi, 1); kd.splice(bi, 1); ka.splice(bi, 1); touch(b);
    }
  }
  const old = new Map((S.roads || []).map(r => [r.a + '-' + r.b, r]));
  for (const r of roads) { const o = old.get(r.a + '-' + r.b); if (o) { r.cut = o.cut; r.logT = o.logT; } }
  S.roads = roads;
}
function supplyStep(dt) {
  S.supT = (S.supT || 0) + dt; if (S.supT < 0.4) return; const d = S.supT; S.supT = 0;
  const roads = S.roads || []; const hasRoad = new Set();
  // 길을 끊을 수 있는 것(움직이는 군대·전초)만 미리 골라 두고, 길 둘레 상자 밖은 거리 계산 없이 건너뛴다 (결과는 같다)
  const movers = [], posts = [];
  for (const ar of S.armies) if (ar.state === 'march' || ar.state === 'siege' || ar.state === 'hold') movers.push(ar);
  for (const o of S.sets.values()) if (o.outpost) posts.push(o);
  for (const r of roads) {
    const a = S.sets.get(r.a), b = S.sets.get(r.b); if (!a || !b) { r.dead = true; r.cut = false; continue; }
    hasRoad.add(a.id); hasRoad.add(b.id);
    let cut = false;
    const lx = Math.min(r.pa[0], r.pb[0]), hx = Math.max(r.pa[0], r.pb[0]), ly = Math.min(r.pa[1], r.pb[1]), hy = Math.max(r.pa[1], r.pb[1]);
    for (const ar of movers) if (ar.fid !== r.fid && ar.x > lx - 2.4 && ar.x < hx + 2.4 && ar.y > ly - 2.4 && ar.y < hy + 2.4 && distSeg(ar.x, ar.y, r.pa, r.pb) < 2.4) { cut = true; break; }
    if (!cut) for (const o of posts) if (o.fid !== r.fid && o.x > lx - 3.5 && o.x < hx + 3.5 && o.y > ly - 3.5 && o.y < hy + 3.5 && distSeg(o.x, o.y, r.pa, r.pb) < 3.5) { cut = true; break; }
    if (cut && !r.cut && (!r.logT || S.year - r.logT >= 2)) { const f = S.facs.get(r.fid); if (f && (f.rank >= 2 || a.castle || b.castle)) { log(Sim_facName(f) + '의 ' + setName(a) + '~' + setName(b) + ' 보급로가 적에게 끊겼다.', 'bad'); r.logT = S.year; } }
    r.cut = cut;
  }
  const par = new Map(); for (const s of S.sets.values()) par.set(s.id, s.id);
  const find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
  for (const r of roads) if (!r.cut && !r.dead) par.set(find(r.a), find(r.b));
  for (const [fid, sets] of S.byFac) {
    const f = S.facs.get(fid); if (!f) continue;
    let src = S.sets.get(f.capital); if (!src || src.fid !== fid) src = sets.filter(s => !s.castle).sort((x, y) => y.pop - x.pop)[0] || sets[0];
    const root = find(src.id);
    for (const s of sets) {
      const was = s.cut; const blk = s.blkUntil > S.clock;
      s.cut = blk || (s !== src && hasRoad.has(s.id) && find(s.id) !== root);
      if (blk) { s.morale = Math.max(0, s.morale - 1.3 * d); s.food *= (1 - 0.02 * d); }
      if (s.cut) { s.morale = Math.max(0, s.morale - 1.2 * d); s.food *= (1 - 0.012 * d); if (s.morale < 20 && s.garrison > 0) s.garrison = Math.max(0, s.garrison - 0.5 * d); if (!was && (s.castle || s.pop > 60) && (!s.cutLog || S.year - s.cutLog >= 3)) { s.cutLog = S.year; log(setName(s) + '이(가) 보급이 끊겨 식량과 사기가 떨어진다.', 'bad'); } }
      else s.morale = Math.min(100, s.morale + 0.8 * d);
    }
  }
}
function Sim_hanXY() { return ll(127.0, 37.55); }
function Sim_facName(f) { return f.bandit ? '도적떼' : f.base + ' ' + RANKS[f.rank]; }

