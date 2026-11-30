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
    const inT = [sets[0]]; const rest = sets.slice(1);
    while (rest.length) {
      let best = null, bd = 1e9, bi = -1;
      for (let i = 0; i < rest.length; i++) for (const a of inT) { if (a.comp !== rest[i].comp) continue; const d = dist(a, rest[i]); if (d < bd) { bd = d; best = [a, rest[i]]; bi = i; } }
      if (!best || bd > 36) { inT.push(rest.shift()); continue; }
      roads.push({ a: best[0].id, b: best[1].id, fid, cut: false, ph: rnd(), pa: [best[0].x, best[0].y], pb: [best[1].x, best[1].y] });
      inT.push(rest.splice(bi, 1)[0]);
    }
  }
  const old = new Map((S.roads || []).map(r => [r.a + '-' + r.b, r]));
  for (const r of roads) { const o = old.get(r.a + '-' + r.b); if (o) { r.cut = o.cut; r.logT = o.logT; } }
  S.roads = roads;
}
function supplyStep(dt) {
  S.supT = (S.supT || 0) + dt; if (S.supT < 0.4) return; const d = S.supT; S.supT = 0;
  const roads = S.roads || []; const hasRoad = new Set();
  for (const r of roads) {
    const a = S.sets.get(r.a), b = S.sets.get(r.b); if (!a || !b) { r.dead = true; r.cut = false; continue; }
    hasRoad.add(a.id); hasRoad.add(b.id);
    let cut = false;
    for (const ar of S.armies) if (ar.fid !== r.fid && (ar.state === 'march' || ar.state === 'siege' || ar.state === 'hold') && distSeg(ar.x, ar.y, r.pa, r.pb) < 2.4) { cut = true; break; }
    if (!cut) for (const o of S.sets.values()) if (o.outpost && o.fid !== r.fid && distSeg(o.x, o.y, r.pa, r.pb) < 3.5) { cut = true; break; }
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

