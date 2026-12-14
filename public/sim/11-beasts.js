'use strict';
// 한반도 월드박스 시뮬레이션 — 요괴·떠돌이·신의 도구
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- beasts (god-summoned only) ----------
const BEASTS = {
  tiger: { name: '호랑이', hp: 50, spd: 2.6, vul: 1, life: 320, desc: '산을 타고 다니며 사람과 가축을 물어 간다. 마을 사냥꾼과 군대가 잡을 수 있다.' },
  jsb: { name: '장산범', hp: 35, spd: 3.2, vul: 0.3, life: 240, desc: '흰 털이 치렁한 산짐승. 낯익은 목소리를 흉내 내 사람을 꾀어낸다. 가을·겨울에 더 날뛰고 좀처럼 잡히지 않는다.' },
  dokkaebi: { name: '도깨비', hp: 80, spd: 2.2, vul: 0.3, life: 180, desc: '부잣집 곳간을 털어 가난한 마을에 방망이로 재물을 내린다. 지나가는 군대에 씨름을 건다.' },
  gumiho: { name: '구미호', hp: 45, spd: 2.4, vul: 0, life: 260, desc: '사람으로 둔갑해 도성에 숨어든다. 민심과 국고를 갉아먹고 왕을 홀린다. 정체가 드러나면 쫓겨난다.' },
  bulgasari: { name: '불가사리', hp: 30, spd: 1.2, vul: 0, life: 1e9, desc: '쇠만 먹는 괴물. 작게 태어나 철 특산품, 화살촉, 군대의 무기, 철을 실은 상단을 먹으며 점점 커진다. 칼과 화살로는 죽지 않고, 천벌의 불로만 죽는다.' }
};
function summonBeast(type, x, y) {
  const B = BEASTS[type]; if (!B) return null; if (S.beasts.length >= 30) return { err: '요괴가 너무 많습니다.' };
  const j = nearestWalk(x, y); if (j < 0) return { err: '뭍을 고르세요.' };
  const bx = j % W + 0.5, by = ((j / W) | 0) + 0.5;
  const b = { size: type === 'bulgasari' ? 0.4 : 1, id: ++S.bidc, type, x: bx, y: by, hx: bx, hy: by, tx: bx, ty: by, hp: B.hp, maxhp: B.hp, cd: 1, think: 0, state: 'wander', rest: 0, age: 0, kills: 0, fid: -2, hdx: 1, hdy: 0, stuck: 0, tid: -1, mode: 'steal', loot: 0, court: 0, exposed: false, logT: -99 };
  if (type === 'bulgasari') b.size = 0.4;
  S.beasts.push(b); S.fx.push({ t: 'glow', x: bx, y: by, age: 0, life: 1.2 });
  if (S.trial) trialBeast();
  const near = nearestSet(bx, by, 30);
  const msg = (near ? setName(near) + ' 근처에 ' : '') + '신이 ' + B.name + '을(를) 풀어 놓았다.';
  log(msg, 'bad'); news('beast', B.name + ' 출몰', msg + ' ' + B.desc, bx, by);
  return { b };
}
function nearestSet(x, y, R, filt) { let best = null, bd = R; const c = T.comp[Math.floor(y) * W + Math.floor(x)]; for (const s of S.sets.values()) { if (s.comp !== c || (filt && !filt(s))) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } } return best; }
function beastLog(b, msg, kind, head) { if (S.clock - b.logT < 5 && !head) return; b.logT = S.clock; log(msg, kind || 'bad'); if (head) news('beast', head, msg, b.x, b.y); }
function killBeast(b, msg, head) { b.dead = true; log(msg, 'good'); news('beast', head || BEASTS[b.type].name + ' 퇴치', msg, b.x, b.y); }
function beastThink(b) {
  const B = BEASTS[b.type]; b.tid = -1; b.tx = null;
  if (b.rest > 0 || (b.type === 'jsb' && S.season < 2 && rnd() < 0.6)) { wanderPick(b); return; }
  if (b.type === 'tiger') {
    const h = S.humans.find(h => Math.hypot(h.x - b.x, h.y - b.y) < 8); if (h) { b.tx = h.x; b.ty = h.y; b.prey = h; return; }
    const t = nearestSet(b.x, b.y, 18, s => !s.castle); if (t) { b.tid = t.id; return; }
  } else if (b.type === 'jsb') {
    const t = nearestSet(b.x, b.y, 20, s => !s.castle && s.pop > 5); if (t) { b.tid = t.id; return; }
  } else if (b.type === 'dokkaebi') {
    let best = null, bv = b.mode === 'steal' ? -1 : 1e9;
    for (const s of S.sets.values()) { if (s.castle || s.comp !== T.comp[Math.floor(b.y) * W + Math.floor(b.x)] || Math.hypot(s.x - b.x, s.y - b.y) > 30) continue; const v = s.wealth + s.food * 0.3; if (b.mode === 'steal' ? v > bv : (v < bv && s.pop >= 12)) { bv = v; best = s; } }
    if (best) { b.tid = best.id; return; }
  } else if (b.type === 'gumiho') {
    let best = null, bp = 0; const c = T.comp[Math.floor(b.y) * W + Math.floor(b.x)];
    for (const f of S.facs.values()) { if (f.rank < 2) continue; const cap = S.sets.get(f.capital); if (!cap || cap.comp !== c) continue; if (f.pop > bp) { bp = f.pop; best = cap; } }
    if (!best) best = nearestSet(b.x, b.y, 60, s => s.pop >= 50);
    if (best) { b.tid = best.id; return; }
  } else if (b.type === 'bulgasari') {
    const c = T.comp[Math.floor(b.y) * W + Math.floor(b.x)]; let best = null, bv = 0;
    for (const t of S.sets.values()) { if (t.comp !== c) continue; const d = Math.hypot(t.x - b.x, t.y - b.y); if (d > 45) continue; const iron = (t.spec === 'iron' ? t.goods * 3 : 0) + t.arrows * 0.3; if (iron < 3) continue; const v = iron / (d + 6); if (v > bv) { bv = v; best = t; } }
    for (const a of S.armies) { const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 25) continue; const v = a.size * 0.8 / (d + 6); if (v > bv) { bv = v; best = null; b.tx = a.x; b.ty = a.y; } }
    for (const cv of S.caravans) { if (cv.good !== 'iron') continue; const d = Math.hypot(cv.x - b.x, cv.y - b.y); if (d > 25) continue; const v = cv.qty * 3 / (d + 6); if (v > bv) { bv = v; best = null; b.tx = cv.x; b.ty = cv.y; } }
    if (best) { b.tid = best.id; return; }
    if (b.tx != null) return;
  }
  wanderPick(b);
}
function wanderPick(b) {
  for (let k = 0; k < 12; k++) {
    const r = (b.type === 'tiger' || b.type === 'jsb') ? 7 : 5; const x = b.hx + (rnd() - 0.5) * 2 * r, y = b.hy + (rnd() - 0.5) * 2 * r;
    if (walkAt(x, y) && T.comp[Math.floor(y) * W + Math.floor(x)] === T.comp[Math.floor(b.y) * W + Math.floor(b.x)]) { if ((b.type === 'tiger' || b.type === 'jsb') && T.elev[Math.floor(y) * W + Math.floor(x)] < 0.3 && k < 9) continue; b.tx = x; b.ty = y; return; }
  }
  b.tx = b.x; b.ty = b.y;
}
function villageHits(b, s) {
  const B = BEASTS[b.type]; const vul = b.type === 'gumiho' && b.exposed ? 0.6 : B.vul;
  if (!vul) return;
  const dmg = (s.pop * 0.04 + s.garrison * 0.1 + s.tower * 2 + s.arrows * 0.01) * vul; b.hp -= dmg;
  if (b.hp <= 0) { const f = S.facs.get(s.fid); s.wealth += 40; killBeast(b, setName(s) + (f ? '(' + f.base + ')' : '') + '의 사냥꾼과 장정들이 ' + B.name + '을(를) 잡았다.' + (b.type === 'tiger' ? ' 호피는 비싼 값에 팔렸다.' : ''), setName(s) + ', ' + B.name + ' 퇴치'); }
}
function beastAct(b, t) {
  const B = BEASTS[b.type]; const f = S.facs.get(t.fid);
  if (b.type === 'tiger') {
    if (t.live > 4 && rnd() < 0.5) { t.live -= 3; beastLog(b, '호랑이가 ' + setName(t) + '의 가축을 물어 갔다.'); }
    else { const k = Math.min(t.pop * 0.05, 1 + rnd() * 2) * (ft(f, 'devout') ? 0.5 : 1); t.pop -= k; b.kills += k; beastLog(b, '호랑이가 ' + setName(t) + '에 내려와 사람을 물어 갔다.'); }
    t.fear = 8; t.morale = Math.max(0, t.morale - 6); villageHits(b, t); b.rest = 6 + rnd() * 6;
  } else if (b.type === 'jsb') {
    const k = Math.min(t.pop * 0.06, 1 + rnd() * 2.5) * (ft(f, 'devout') ? 0.5 : 1); t.pop -= k; b.kills += k; t.fear = 10; t.morale = Math.max(0, t.morale - 10);
    beastLog(b, '밤마다 ' + setName(t) + ' 밖에서 낯익은 목소리가 들린다. 따라나선 ' + Math.max(1, Math.round(k)) + '명이 돌아오지 않았다.');
    villageHits(b, t); b.rest = 4 + rnd() * 5;
  } else if (b.type === 'dokkaebi') {
    if (b.mode === 'steal') {
      const w = t.wealth * 0.35, fd = t.food * 0.1; t.wealth -= w; t.food -= fd; b.loot += w + fd * 0.5;
      beastLog(b, '도깨비가 ' + setName(t) + '의 곳간을 털어 ' + Math.round(w) + '냥어치를 가져갔다.', 'bad', b.loot > 120 && !b.saidSteal ? (b.saidSteal = true, setName(t) + ', 도깨비에 털리다') : null);
      b.mode = 'gift';
    } else {
      const g = 40 + b.loot * 0.8; b.loot = 0; t.wealth += g; t.food += g * 0.5;
      beastLog(b, '금 나와라 뚝딱! 도깨비 방망이에 ' + setName(t) + '에 재물 ' + Math.round(g) + '냥이 쏟아졌다.', 'good', !b.saidGift ? (b.saidGift = true, setName(t) + '에 도깨비 방망이') : null);
      b.mode = 'steal';
    }
    villageHits(b, t); b.rest = 3 + rnd() * 4;
  } else if (b.type === 'gumiho') {
    b.state = 'court'; b.court += 1.5;
    t.pop -= 0.4; b.kills += 0.4;
    if (f) { const dv = ft(f, 'devout') ? 0.5 : 1; if (f.rank === 3) loyHit(f, 1.5 * dv); f.treasury = (f.treasury || 0) * (1 - 0.03 * dv); }
    if (b.court < 2) beastLog(b, '아리따운 여인이 ' + setName(t) + '에 들어와 궁에 머물기 시작했다.', 'info');
    const pe = 0.03 * (1 + t.bar + t.tower) + (f && f.king && f.king.trait === 'wise' ? 0.05 : 0) + (ft(f, 'devout') ? 0.04 : 0);
    if (!b.exposed && rnd() < pe) {
      b.exposed = true; b.state = 'wander'; b.rest = 18; b.hx = b.x + (rnd() - 0.5) * 30; b.hy = b.y + (rnd() - 0.5) * 30; b.court = 0;
      villageHits(b, t); if (!b.dead) beastLog(b, setName(t) + '에서 구미호의 정체가 드러났다. 아홉 꼬리를 드러낸 여우가 성 밖으로 달아났다.', 'good', setName(t) + ', 구미호 정체 탄로');
      return;
    }
    if (b.court >= 24 && f && f.rank === 3 && f.king && rnd() < 0.3) {
      const old = f.king.name; crown(f, '구미호에게 홀려 승하'); loyHit(f, 15);
      beastLog(b, f.base + ' 왕국의 ' + old + '이(가) 구미호에게 홀려 정사를 버리다 끝내 승하했다. ' + f.king.name + '이(가) 어지러운 나라를 물려받았다.', 'bad', f.base + ' 왕국, 구미호에 홀린 왕 승하');
      b.state = 'wander'; b.rest = 30; b.court = 0; b.hx = b.x + (rnd() - 0.5) * 40; b.hy = b.y + (rnd() - 0.5) * 40;
    }
    return;
  } else if (b.type === 'bulgasari') {
    let ate = 0;
    if (t.spec === 'iron' && t.goods > 0) { ate += t.goods; t.goods = 0; }
    if (t.arrows > 0) { ate += t.arrows * 0.25; t.arrows = 0; }
    if (t.castle && t.garrison > 0) { const g = t.garrison * 0.1; t.garrison -= g; ate += g * 0.5; }
    if (ate > 0.5) beastLog(b, '불가사리가 ' + setName(t) + '의 쇠붙이를 먹어 치웠다. 화살촉과 무쇠가 남아나지 않는다.', 'bad', b.size > 1.6 && !b.saidBig ? (b.saidBig = true, '불가사리, 쇠를 먹고 몸집을 불리다') : null);
    t.fear = 8; t.morale = Math.max(0, t.morale - 5); grow(b, ate); b.rest = ate > 0.5 ? 3 : 1;
  }
}
function grow(b, amt) { b.size = Math.min(3.5, b.size + amt * 0.005); b.maxhp = 75 * b.size; b.hp = Math.min(b.maxhp, b.hp + amt * 2); }
function eatWalls(b) {
  let n = 0; const R = 0.9 + 0.35 * b.size;
  for (let y = Math.floor(b.y - R); y <= Math.floor(b.y + R); y++) for (let x = Math.floor(b.x - R); x <= Math.floor(b.x + R); x++) {
    if (!inb(x, y)) continue; const i = y * W + x; if (S.wallG[i] < 0 || S.wallHp[i] < 0) continue;
    if (Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y) > R) continue;
    const g = S.walls.get(S.wallG[i]); S.wallG[i] = -1; S.wallSeg[i] = -1; S.wallHp[i] = 0; n++;
    if (g && S.year - (g.eatT || -9) >= 2) { g.eatT = S.year; log('불가사리가 ' + g.name + '을(를) 우적우적 먹어 들어간다.', 'bad'); if (g.cells.length >= 20) news('beast', g.name + ', 불가사리에 먹히다', '쇠와 돌을 먹는 불가사리가 ' + g.name + '을(를) 갉아먹으며 몸집을 불리고 있다.', b.x, b.y); }
  }
  if (n) { S.wallVer++; grow(b, n * 2); }
}
function beastArmies(b) {
  const B = BEASTS[b.type];
  for (const a of S.armies) {
    if (Math.abs(a.x - b.x) > 2.2 || Math.abs(a.y - b.y) > 2.2) continue;
    const F = S.facs.get(a.fid);
    if (b.type === 'bulgasari') { const loss = a.size * 0.06; a.size -= loss; a.morale -= 10; grow(b, a.size * 0.08 + loss); beastLog(b, (F ? F.base + '의 ' : '') + '군대가 불가사리에 맞섰지만 칼과 창과 갑옷은 먹이가 될 뿐이었다.'); continue; }
    if (b.type === 'dokkaebi') { if (a.wr === b.id) continue; a.wr = b.id; if (rnd() < 0.5) { a.morale = Math.min(100, a.morale + 12); b.hp -= 25; beastLog(b, (F ? F.base + '의 ' : '') + a.cmd.title + ' ' + a.cmd.name + '이(가) 도깨비와 씨름해 이겼다. 군사들의 사기가 올랐다.', 'good'); } else { a.morale -= 15; a.size = Math.max(1, a.size - 2); beastLog(b, '도깨비가 ' + (F ? F.base + '의 ' : '') + a.cmd.title + ' ' + a.cmd.name + '을(를) 씨름으로 메다꽂았다. 군사들이 겁에 질렸다.'); } if (b.hp <= 0) killBeast(b, (F ? F.base + '의 ' : '') + a.cmd.name + '에게 진 도깨비가 빗자루 몽당이로 돌아갔다.', '도깨비 퇴치'); continue; }
    if (b.type === 'gumiho' && !b.exposed) continue;
    b.hp -= a.size * 0.08 * B.vul; a.size = Math.max(0.5, a.size - (b.type === 'tiger' ? 1.2 : 0.8)); a.morale -= 2;
    if (b.hp <= 0) { if (F) F.treasury = (F.treasury || 0) + 30; killBeast(b, (F ? F.base + '의 ' : '') + a.cmd.title + ' ' + a.cmd.name + '이(가) 군사를 풀어 ' + B.name + '을(를) 잡았다.'); return; }
  }
}
function updateBeasts(dt) {
  for (const b of S.beasts) {
    const B = BEASTS[b.type]; b.age += dt; b.cd -= dt; b.rest -= dt; b.think -= dt;
    if (b.age > B.life) { b.dead = true; log(B.name + '이(가) ' + (b.type === 'dokkaebi' ? '도깨비불처럼 꺼지며 사라졌다.' : '깊은 산으로 자취를 감추었다.'), 'info'); continue; }
    if (b.type === 'tiger' || b.type === 'jsb' || b.type === 'dokkaebi') b.hp = Math.min(b.maxhp, b.hp + 0.4 * dt);
    if (b.state === 'court') {
      const t = S.sets.get(b.tid); if (!t) { b.state = 'wander'; continue; }
      b.x = t.x + 0.6; b.y = t.y + 0.4; if (b.cd <= 0) { b.cd = 1.5; beastAct(b, t); } continue;
    }
    if (b.think <= 0) { b.think = 2; beastThink(b); }
    if (b.type === 'bulgasari') for (const cv of S.caravans) if (cv.good === 'iron' && Math.abs(cv.x - b.x) < 1.5 && Math.abs(cv.y - b.y) < 1.5) { cv.dead = true; grow(b, cv.qty); beastLog(b, '불가사리가 길 가던 철 상단을 통째로 삼켰다.'); }
    const v = B.spd * (b.type === 'bulgasari' ? 0.8 + 0.2 * b.size : 1) * dt;
    const t = b.tid >= 0 ? S.sets.get(b.tid) : null;
    if (t) {
      const d = dist(b, t);
      if (d < 1.8) { if (b.cd <= 0) { b.cd = 1.6; beastAct(b, t); } }
      else if (d > 10) { if (!armyGo(b, t.x, t.y, v)) b.think = 0; }
      else { stepToward(b, t.x, t.y, v); if (b.stuck > 20) { armyGo(b, t.x, t.y, v); b.stuck = 0; } }
    } else if (b.tx != null) {
      if (b.prey && S.humans.includes(b.prey) && Math.hypot(b.prey.x - b.x, b.prey.y - b.y) < 1) { S.humans.splice(S.humans.indexOf(b.prey), 1); b.kills++; b.prey = null; b.rest = 4; beastLog(b, '떠돌던 사람이 호랑이에게 물려 갔다.'); }
      else if (b.type === 'bulgasari' && Math.hypot(b.tx - b.x, b.ty - b.y) > 10) { if (!armyGo(b, b.tx, b.ty, v)) b.think = 0; }
      else if (Math.hypot(b.tx - b.x, b.ty - b.y) > 0.5) { stepToward(b, b.tx, b.ty, v * 0.6); if (b.stuck > 15) { b.think = 0; b.stuck = 0; } }
    }
    if (b.type !== 'gumiho' || b.exposed) beastArmies(b);
    if (b.type === 'jsb' || b.type === 'tiger') for (let k = S.humans.length - 1; k >= 0; k--) { const h = S.humans[k]; if (Math.abs(h.x - b.x) < 0.8 && Math.abs(h.y - b.y) < 0.8) { S.humans.splice(k, 1); b.kills++; } }
  }
  S.beasts = S.beasts.filter(b => !b.dead);
}

// ---------- humans ----------
function updateHumans(dt) {
  for (const h of S.humans) {
    if (Math.hypot(h.tx - h.x, h.ty - h.y) < 0.4) { for (let k = 0; k < 6; k++) { const nx = h.x + (rnd() - 0.5) * 5, ny = h.y + (rnd() - 0.5) * 5; if (walkAt(nx, ny)) { h.tx = nx; h.ty = ny; break; } } }
    const dx = h.tx - h.x, dy = h.ty - h.y, d = Math.hypot(dx, dy) || 1; const v = Math.min(d, 1.2 * dt);
    const nx = h.x + dx / d * v, ny = h.y + dy / d * v; if (walkAt(nx, ny)) { h.x = nx; h.y = ny; } else { h.tx = h.x; h.ty = h.y; }
  }
}
function wanderStep() {
  const hs = S.humans; if (!hs.length) return;
  const keep = [];
  for (const h of hs) {
    let joined = false; const hc = T.comp[Math.floor(h.y) * W + Math.floor(h.x)];
    for (const s of S.sets.values()) if (s.comp === hc && Math.hypot(s.x - h.x, s.y - h.y) < 4) { s.pop += 1; s.food += 3; joined = true; break; }
    if (!joined) keep.push(h);
  }
  const seen = new Set(); const rest = [];
  for (let i = 0; i < keep.length; i++) {
    if (seen.has(i)) continue; const grp = [i]; seen.add(i);
    for (let q = 0; q < grp.length; q++) for (let j = 0; j < keep.length; j++) if (!seen.has(j) && Math.hypot(keep[grp[q]].x - keep[j].x, keep[grp[q]].y - keep[j].y) < 3.5) { seen.add(j); grp.push(j); }
    if (grp.length >= 5) {
      let cx = 0, cy = 0; for (const g of grp) { cx += keep[g].x; cy += keep[g].y; } cx /= grp.length; cy /= grp.length;
      const comp = T.comp[Math.floor(cy) * W + Math.floor(cx)];
      const site = findSite(cx, cy, 0, 3, { sep: 3.8, fert: 0.08, comp }) || findSite(cx, cy, 2, 7, { sep: 3.8, fert: 0.05, comp });
      if (site) {
        const f = newFaction(placeBase(site.x, site.y), site.x, site.y); const s = newSettlement(site.x, site.y, f.id, grp.length * 1.0, { base: f.base, food: grp.length * 5 });
        log(f.base + ' 부족이 ' + ({ r: '강가', m: '산기슭', c: '옛 도읍터' }[KIND[f.base]] || '들녘') + '에 ' + Math.round(s.pop) + '명으로 터를 잡았다.', 'info'); S.dirty = true; continue;
      }
    }
    for (const g of grp) rest.push(keep[g]);
  }
  S.humans = rest.filter(() => rnd() > 0.06);
}

// ---------- tools ----------
function summon(x, y, n) {
  let c = 0;
  for (let i = 0; i < n * 2 && c < n; i++) { const px = x + (rnd() - 0.5) * 3, py = y + (rnd() - 0.5) * 3; if (walkAt(px, py)) { S.humans.push({ x: px, y: py, tx: px, ty: py, age: 0 }); c++; } }
  if (c) { S.fx.push({ t: 'glow', x, y, age: 0, life: 1.2 }); sfx('chime', x, y); }
  return c;
}
function smite(x, y, r) {
  S.fx.push({ t: 'bolt', x, y, r, age: 0, life: 1.1 }); sfx('thunder', x, y);
  S.humans = S.humans.filter(h => Math.hypot(h.x - x, h.y - y) > r);
  for (const a of S.armies) if (Math.hypot(a.x - x, a.y - y) < r) { a.size *= 0.1; if (a.size < 2) a.state = 'dead'; }
  S.armies = S.armies.filter(a => a.state !== 'dead');
  let killed = 0;
  for (const s of [...S.sets.values()]) {
    const d = Math.hypot(s.x - x, s.y - y); if (d > r) continue;
    const frac = 0.92 - 0.35 * d / r; killed += s.pop * frac; s.pop *= (1 - frac); s.garrison *= (1 - frac); s.food *= 0.7;
    if (s.pop < 3) destroySettlement(s, setName(s) + '이(가) 신의 벌을 받아 멸했다.');
  }
  let hitW = false; const R = Math.ceil(r);
  for (let yy = Math.floor(y) - R; yy <= Math.floor(y) + R; yy++) for (let xx = Math.floor(x) - R; xx <= Math.floor(x) + R; xx++) {
    if (!inb(xx, yy)) continue; const i = yy * W + xx;
    if (S.wallG[i] >= 0 && S.wallHp[i] > 0 && Math.hypot(xx + 0.5 - x, yy + 0.5 - y) <= r) { S.wallHp[i] = 0; hitW = true; }
  }
  if (hitW) S.wallVer++;
  for (const b of S.beasts) if (Math.hypot(b.x - x, b.y - y) < r) { b.dead = true; const B = BEASTS[b.type]; log('천벌의 불길이 ' + B.name + '을(를) 태워 버렸다.', 'good'); if (b.type === 'bulgasari') news('beast', '불가사리, 천벌의 불에 타다', '쇠를 먹고 자라 칼로도 죽지 않던 불가사리가 하늘의 불길에 녹아내렸다.', b.x, b.y); }
  S.beasts = S.beasts.filter(b => !b.dead);
  for (const sh of S.ships) if (Math.hypot(sh.x - x, sh.y - y) < r) sinkShip(sh, null);
  S.ships = S.ships.filter(sh => !sh.dead);
  S.dirty = true; return killed;
}
function setMode(m) { S.weather.mode = m; weatherStep0(); const t = { abundant: ['신의 은총, 온 땅에 대풍작', '하늘이 은총을 내려 모든 땅의 곡식이 무르익는다.'], poor: ['신의 노여움, 온 땅에 흉작', '하늘이 노하여 모든 땅의 소출이 절반으로 줄어든다.'], drought: ['신의 저주, 대가뭄', '구름 한 점 없이 해가 내리쬔다. 모든 땅이 타들어 간다.'], natural: ['하늘이 평온을 되찾다', '신이 손을 거두자 날씨가 제 계절을 찾아간다.'] }[m]; if (t) news('god', t[0], t[1]); }
function weatherStep0() { const w = S.weather; let m = 1, d = 0; if (w.mode === 'abundant') m = 1.55; else if (w.mode === 'poor') m = 0.5; else if (w.mode === 'drought') d = 1; else if (w.ev) { if (w.ev.type === 'drought') d = 0.85; else if (w.ev.type === 'cold') m = 0.55; else if (w.ev.type === 'good') m = 1.35; else if (w.ev.type === 'flood') m = 0.8; } w.mult = m; w.drought = d; }
function setGov(fid, gov) { const f = S.facs.get(fid); if (!f || f.rank < 3 || !GOV[gov] || f.gov === gov) return false; log(f.base + ' 왕국의 체제가 ' + GOV[f.gov].name + '에서 ' + GOV[gov].name + '(으)로 바뀌었다.', 'epic'); f.gov = gov; f.loyalty = Math.max(30, f.loyalty - 8); return true; }


// ---------- 신탁: 내 나라에 명령 내리기 ----------
// 플레이어가 '내 나라'에 한 번에 하나의 명령을 내린다. 얻어라(적 고을) · 개척하라(빈 땅) · 화친하라(전쟁 중인 나라).
// 나라는 작전을 고를 때 신탁 목표를 먼저 본다(06-ops planJointOp·planAmphOp·planColony, 05-war aiWar).
// 신탁이 없으면 어떤 계산도 하지 않고 난수도 쓰지 않으므로, 신탁을 쓰지 않은 세계는 예전과 똑같이 흘러간다.
const ORACLE_YEARS = 10, ORACLE_KIND = { take: '얻어라', colony: '개척하라', peace: '화친하라' };
function oracleOf(f) { const O = S.oracle; return O && f && O.fid === f.id ? O : null; }
// 신탁이 노리는 적 고을 (얻어라). 이미 우리 땅이거나 사라졌으면 null
function oracleTake(f) { const O = oracleOf(f); if (!O || O.kind !== 'take') return null; const t = S.sets.get(O.tid); return t && t.fid !== f.id && f.war[t.fid] ? t : null; }
// 개척 신탁의 자리가 우리 땅과 이어지지 않은 곳(바다 건너)이면 그 자리
function oracleSeaSpot(f, sets) { const O = oracleOf(f); if (!O || O.kind !== 'colony' || O.settle) return null; const ci = T.comp[Math.floor(O.y) * W + Math.floor(O.x)]; return sets.some(o => o.comp === ci) ? null : O; }
function oracleLeft(O) { return Math.max(0, O.y0 + ORACLE_YEARS - S.year); }
function oracleWar(f, t) {
  const tf = S.facs.get(t.fid); if (!tf || tf.bandit || f.war[tf.id]) return;
  delete f.truce[tf.id]; delete tf.truce[f.id];
  declareWar(f, tf, '신의 뜻을 받들어 ' + setName(t) + '을(를) 얻고자 군사를 일으켰다.');
  if (!(f.rank >= 2 && tf.rank >= 2 && (f.rank === 3 || tf.rank === 3))) log(f.base + '이(가) 신탁을 받들어 ' + tf.base + '에 싸움을 걸었다.', 'war');
}
// 신탁 내리기. take: a=고을 id · colony: a,b=지도 좌표 · peace: a=상대 나라 id. 성공하면 { O }, 안 되면 { err }
function setOracle(kind, a, b) {
  const f = S.myFid != null ? S.facs.get(S.myFid) : null;
  if (!f) return { err: '먼저 세력 정보에서 ☆ 내 나라로 정하기를 눌러 주세요.' };
  const sets = setsOf(f); if (!sets.length) return { err: '내 나라에 고을이 없습니다.' };
  let O = null;
  if (kind === 'take') {
    const t = S.sets.get(a); if (!t) return { err: '고을을 찾지 못했습니다.' };
    if (t.fid === f.id) return { err: '이미 내 나라 고을입니다. 다른 나라의 고을을 누르세요.' };
    if (t.fid === S.bid) return { err: '도적 산채는 신탁으로 정할 수 없습니다. 천벌로 쓸어버릴 수 있습니다.' };
    const tf = S.facs.get(t.fid); if (!tf) return { err: '이 고을은 주인이 없습니다.' };
    O = { kind, tid: t.id, tfid: t.fid, tname: setName(t), x: t.x, y: t.y };
  } else if (kind === 'colony') {
    const i = Math.floor(b) * W + Math.floor(a);
    if (!inb(Math.floor(a), Math.floor(b)) || !T.build[i]) return { err: '고을을 세울 수 있는 뭍을 고르세요.' };
    for (const s of S.sets.values()) if (Math.hypot(s.x - a, s.y - b) < 6) return { err: '가까이에 이미 고을이 있습니다. 조금 떨어진 빈 땅을 고르세요.' };
    const ci = T.comp[i], land = sets.some(o => o.comp === ci);
    if (!land) {
      if (seaNear(a, b, 5) < 0) return { err: '바다 건너 땅은 배를 댈 수 있는 바닷가를 골라야 합니다.' };
      if (!sets.some(o => o.port && o.dock >= 0)) return { err: '바다 건너 개척하려면 내 나라에 항구가 있어야 합니다.' };
      if (!sets.some(o => o.port && o.dock >= 0 && Math.hypot(o.x - a, o.y - b) <= 120)) return { err: '우리 항구에서 너무 먼 땅입니다. 배로 닿을 만한 가까운 바닷가를 고르세요.' };
      if (!sets.some(o => o.yard) && !S.ships.some(sh => sh.fid === f.id && sh.type === 'land')) return { err: '바다 건너 개척하려면 내 나라에 조선소나 상륙선이 있어야 합니다.' };
    }
    const reg = regionOf(a, b);
    O = { kind, tid: -1, tfid: -1, tname: (reg ? reg + ' ' : '') + '빈 땅', x: a, y: b, sea: !land };
  } else if (kind === 'peace') {
    const o = S.facs.get(a); if (!o || o.bandit || o.id === f.id) return { err: '화친할 나라를 찾지 못했습니다.' };
    if (!f.war[o.id]) return { err: o.base + '와(과)는 싸우고 있지 않습니다.' };
    const [x, y] = capXY(o);
    O = { kind, tid: -1, tfid: o.id, tname: o.base, x, y };
  } else return { err: '알 수 없는 신탁입니다.' };
  if (S.oracle) log('신이 ' + S.oracle.tname + '에 대한 신탁을 거두고 새 신탁을 내렸다.', 'info');
  O.id = (S.oracleId = (S.oracleId || 0) + 1); O.fid = f.id; O.y0 = S.year; O.s0 = S.season;
  S.oracle = O;
  if (kind === 'take') oracleWar(f, S.sets.get(O.tid));
  const what = kind === 'take' ? O.tname + '을(를) 얻어라' : kind === 'colony' ? O.tname + '을(를) 개척하라' : O.tname + '와(과) 화친하라';
  news('oracle', '신탁 · ' + what, Sim_facName(f) + '에 신탁이 내렸다. "' + what + '." ' + ORACLE_YEARS + '년 안에 이루면 백성이 신의 뜻을 믿고 따른다.', O.x, O.y);
  return { O };
}
function clearOracle(quiet) { const O = S.oracle; if (!O) return false; S.oracle = null; if (!quiet) log('신이 ' + O.tname + '에 대한 신탁을 거두었다.', 'info'); return true; }
function oracleEnd(f, res, msg) {
  const O = S.oracle; S.oracle = null; if (!O) return;
  const R = S.oracleRec || (S.oracleRec = { ok: 0, fail: 0 });
  if (res === 'ok') {
    R.ok++; f.loyalty = Math.min(100, (f.loyalty || 0) + 10);
    news('oracle', '신탁이 이루어지다 · ' + O.tname, Sim_facName(f) + '이(가) ' + msg + ' 백성이 하늘의 뜻을 보았다며 기뻐한다. (민심 +10)', O.x, O.y);
    deed(f, '신탁을 이룸 · ' + O.tname);
  } else if (res === 'fail') {
    R.fail++; loyHit(f, 6);
    news('oracle', '신탁을 이루지 못하다 · ' + O.tname, Sim_facName(f) + '이(가) ' + msg + ' 백성 사이에 하늘이 등을 돌렸다는 말이 돈다.', O.x, O.y);
  } else log(msg, 'info');
  const H = S.oracleHist || (S.oracleHist = []); H.unshift({ y: S.year, kind: O.kind, tname: O.tname, res, fid: f.id }); if (H.length > 12) H.pop();
}
// 개척 신탁(같은 뭍): 가장 가까운 큰 고을에서 이주민을 보낸다. 걸어서 가는 동안 기다렸다가 고을을 세운다.
function oracleSettle(f, O) {
  const ci = T.comp[Math.floor(O.y) * W + Math.floor(O.x)];
  if (O.settle) {
    if (S.clock < O.settle.at) return;
    const site = findSite(O.x, O.y, 0, 4, { sep: 6, fert: 0.1, comp: ci }) || findSite(O.x, O.y, 2, 9, { sep: 6, fert: 0.05, comp: ci });
    if (!site) { O.settle = null; return; }
    const ns = newSettlement(site.x, site.y, f.id, O.settle.pop, { food: O.settle.food }); ns.live = O.settle.pop * 0.2; S.dirty = true; rebuildByFac();
    log(O.settle.from + '에서 떠난 이주민 ' + Math.round(O.settle.pop) + '명이 ' + setName(ns) + '을(를) 세웠다.', 'good');
    O.settle = null; return;
  }
  if (O.sea) return; // 바다 건너는 개척 원정(planColony)이 맡는다
  if ((f.treasury || 0) < 30 && f.rank >= 1) return;
  let src = null, sd = 90;
  for (const s of setsOf(f)) { if (s.comp !== ci || s.castle || s.outpost || s.pop < 50) continue; const d = Math.hypot(s.x - O.x, s.y - O.y); if (d < sd) { sd = d; src = s; } }
  if (!src) return;
  const pop = Math.min(30, src.pop * 0.2), food = Math.max(0, Math.min(src.food * 0.3, pop * 6));
  src.pop -= pop; src.food -= food; if (f.rank >= 1) f.treasury -= 30; src.cd = Math.max(src.cd || 0, 2);
  O.settle = { at: S.clock + sd / 4, pop, food, from: setName(src) };
  log(Sim_facName(f) + '이(가) 신탁을 받들어 ' + setName(src) + '의 백성 ' + Math.round(pop) + '명을 ' + O.tname + '(으)로 보냈다.', 'info');
}
// 철마다 한 번 (12-main의 마지막 철 조각에서). 신탁이 없으면 아무것도 하지 않는다.
function oracleSeason() {
  const O = S.oracle; if (!O) return;
  const f = S.facs.get(O.fid);
  if (!f || S.myFid !== O.fid) { S.oracle = null; return; }
  if (O.kind === 'take') {
    const t = S.sets.get(O.tid);
    if (!t) return oracleEnd(f, 'void', O.tname + '이(가) 사라져 신탁을 거두었다.');
    if (t.fid === f.id) return oracleEnd(f, 'ok', O.tname + '을(를) 얻어 신탁을 이루었다.');
    if (t.fid === S.bid) return oracleEnd(f, 'void', O.tname + '이(가) 도적에게 넘어가 신탁을 거두었다.');
    O.tfid = t.fid; O.tname = setName(t); oracleWar(f, t);
  } else if (O.kind === 'peace') {
    const o = S.facs.get(O.tfid);
    if (!o) return oracleEnd(f, 'void', O.tname + '이(가) 사라져 신탁을 거두었다.');
    if (!f.war[o.id]) return oracleEnd(f, 'ok', o.base + '와(과) 화친해 신탁을 이루었다.');
    const p = 0.12 + ((f.pop || 0) >= (o.pop || 0) ? 0.08 : 0) + ((o.loyalty || 50) < 40 ? 0.06 : 0) + (livingTalent(f, 'dip') ? 0.08 : 0) - (ft(o, 'warlike') ? 0.05 : 0);
    if (rnd() < p) { makePeace(f, o); return oracleEnd(f, 'ok', o.base + '와(과) 화친해 신탁을 이루었다.'); }
  } else if (O.kind === 'colony') {
    for (const s of S.sets.values()) if (s.fid === f.id && Math.hypot(s.x - O.x, s.y - O.y) < 7) return oracleEnd(f, 'ok', O.tname + '에 ' + setName(s) + '을(를) 세워 신탁을 이루었다.');
    oracleSettle(f, O);
  }
  if (S.oracle === O && (S.year > O.y0 + ORACLE_YEARS || (S.year === O.y0 + ORACLE_YEARS && S.season >= O.s0)))
    oracleEnd(f, 'fail', ORACLE_YEARS + '년 동안 ' + O.tname + '에 대한 신탁을 이루지 못했다.');
}
