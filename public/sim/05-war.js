'use strict';
// 한반도 월드박스 시뮬레이션 — 장군·출정·도적·전투·군대 이동
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- war ----------
function aggr(f) { let a = f.ag + (ft(f, 'warlike') ? 0.2 : 0) - (ft(f, 'peaceful') ? 0.2 : 0); if (f.rank === 3) a += ({ junta: 0.25, despot: 0.1, civil: -0.2, clan: -0.05 })[f.gov] || 0; if (f.rank === 3 && f.pol) a += (f.pol.stance - 1) * 0.25 + (f.king && f.king.trait === 'cunning' ? 0.08 : 0); return clamp(a, 0.05, 1); }
function armyMult(f) { return (f.rank === 3 && f.gov) ? GOV[f.gov].army * [0.8, 1, 1.4][f.pol.draft] * (f.king && f.king.trait === 'brave' ? 1.1 : 1) : 1; }
const GEN_FAMOUS = ['을지문덕', '연개소문', '양만춘', '계백', '흑치상지', '김유신', '장보고', '강감찬', '최영', '윤관', '서희', '박위', '이사부', '관창', '온달', '검모잠', '고연수', '부분노', '복신', '도침', '아신', '사다함'];
const SUR2 = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍', '연', '고', '해', '석', '부'];
const GIV2 = ['무', '진', '현', '도', '성', '태', '호', '규', '철', '산', '웅', '범', '석', '준', '영', '광', '백', '천'];
function genName() {
  const free = GEN_FAMOUS.filter(n => !S.genUsed.has(n)); let n;
  if (free.length && rnd() < 0.7) n = pick(free); else n = pick(SUR2) + pick(GIV2) + pick(GIV2);
  S.genUsed.add(n); if (S.genUsed.size > 70) S.genUsed.clear(); return n;
}
const GEN_RANKS = ['초급장군', '일반장군', '중급장군', '상급장군', '대장군'], GEN_XP = [0, 130, 340, 700, 1200];
const VET_XP = [0, 50, 140, 280, 480, 760, 1200], VET_NAMES = ['신병', '은별1', '은별2', '은별3', '은별4', '은별5', '금별'];
function vetLv(xp) { let l = 0; for (let k = 0; k < 7; k++) if (xp >= VET_XP[k]) l = k; return l; }
function vetAtk(a) { const l = a.vet || 0; return 1 + 0.06 * l + (l >= 6 ? 0.06 : 0); }
function vetDef(a) { return 1 - 0.04 * (a.vet || 0) - ((a.vet || 0) >= 6 ? 0.04 : 0); }
function addAxp(a, x) {
  const b = a.vet || 0; a.axp = (a.axp || 0) + x; a.vet = vetLv(a.axp);
  if (a.vet > b && a.vet >= 5) { const F = S.facs.get(a.fid); const msg = (F ? (F.bandit ? '도적떼' : F.base) + '의 ' : '') + a.cmd.title + ' ' + a.cmd.name + '의 군사들이 숱한 싸움을 거쳐 ' + VET_NAMES[a.vet] + ' 정예가 되었다.'; log(msg, 'war'); if (a.vet === 6) news('war', VET_NAMES[a.vet] + ' 정예군 탄생', msg + ' 공격과 방어, 사기와 발걸음 모두 남다르다.', a.x, a.y); }
}
function refreshGen(g) {
  if (g.bandit) { let r = 0; for (let k = 0; k < 5; k++) if (g.xp >= GEN_XP[k]) r = k; g.rank = r; g.title = ['두목', '큰두목', '대두목', '도적왕', '도적왕'][r]; g.skill = 0.95 + 0.06 * r + g.talent; return; }
  if (g.king) { g.title = '왕'; g.skill = 1.15 + (g.talent || 0); return; }
  let r = 0; for (let k = 0; k < 5; k++) if (g.xp >= GEN_XP[k]) r = k;
  g.rank = r; g.title = GEN_RANKS[r]; g.skill = (0.95 + 0.07 * r + g.talent + (gt(g, 'valiant') ? 0.1 : 0) + (gt(g, 'strategist') ? 0.06 : 0)) * (g.genius ? 1.5 : 1);
}
const STYLES = { ambush: ['매복', '숲과 산에 군사를 숨겼다가 지나가는 적을 덮친다. 첫 일격이 매우 세다.'], maneuver: ['기동', '경기병으로 측면을 돈다. 초반에 강하고, 불리하면 피해 없이 빠져나간다.'], charge: ['돌격', '개마무사를 앞세워 정면으로 들이친다. 첫 충돌이 무척 세다.'], defensive: ['수비', '진을 단단히 짜서 피해를 덜 입는다. 돌격에 강하다.'], archery: ['궁술', '궁병을 많이 데려가 맞붙기 전에 화살비를 퍼붓는다.'], fire: ['화공', '불화살로 성과 마을을 태운다. 공성에 강하다.'] };
function pickStyle(f) { const w = { ambush: 1, maneuver: 1, charge: 1, defensive: 1, archery: 1, fire: 0.7 }; if (f.gov === 'junta') { w.charge += 1; w.maneuver += 0.5; } if (f.gov === 'civil') { w.defensive += 1; w.archery += 0.5; } if (f.gov === 'clan') { w.ambush += 1; w.defensive += 0.5; } if (f.gov === 'despot') { w.fire += 0.6; w.charge += 0.5; } let t = 0; for (const k in w) t += w[k]; let r = rnd() * t; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return 'charge'; }
function newGeneral(f) { const g = { name: genName(), xp: 0, rank: 0, talent: (rnd() - 0.5) * 0.1, wins: 0, losses: 0, fid: f.id, busy: false, style: pickStyle(f) }; rollGTraits(g, f); refreshGen(g); f.gens = f.gens || []; f.gens.push(g); return g; }
function pickGeneral(f, size, style) {
  f.gens = (f.gens || []).filter(g => !g.dead);
  const free = f.gens.filter(g => !g.busy && (!style || g.style === style)).sort((a, b) => b.xp - a.xp);
  if (style && !free.length) return null;
  let g = size >= 14 ? free[0] : free[free.length - 1];
  if (!g || (free.length < 2 && f.gens.length < 7 && rnd() < 0.35)) g = newGeneral(f);
  while (f.gens.length > 9) { const idle = f.gens.filter(x => !x.busy && x !== g).sort((a, b) => a.xp - b.xp)[0]; if (!idle) break; f.gens.splice(f.gens.indexOf(idle), 1); }
  g.busy = true; return g;
}
function addXp(a, x) {
  addAxp(a, x * 0.7);
  const g = a.cmd; if (!g || g.king || g.dead) return;
  const before = g.rank; g.xp += x * (1 + (g.talent || 0) * 3) * (g.genius ? 1.5 : 1) * (gt(g, 'prodigy') ? 1.5 : 1); refreshGen(g);
  if (g.rank > before) {
    a.morale = Math.min(100, a.morale + 10); const F = S.facs.get(a.fid);
    const msg = (F ? F.base + '의 ' : '') + g.name + '이(가) 공을 세워 ' + g.title + '(으)로 올랐다.';
    log(msg, 'epic'); if (g.rank >= 3) news('war', g.name + ', ' + g.title + ' 승진', msg + ' 그가 이끄는 군대는 더 강하고 쉽게 무너지지 않는다.', a.x, a.y);
  }
}
function deathRoll(a, base, lostFrac, extra) { const r = a.cmd.rank || 0; const p = clamp(base - 0.03 * r + clamp(lostFrac - 0.4, 0, 0.6) * 0.8 + (extra || 0) + (gt(a.cmd, 'valiant') ? 0.03 : 0), 0.01, 0.92); return rnd() < p * (a.cmd.king ? 0.5 : 1) * (gt(a.cmd, 'lucky') ? 0.5 : 1); }
function killGeneral(a, where) {
  const g = a.cmd; const F = S.facs.get(a.fid);
  if (g && g.king && F && F.king && F.king.name === g.name) { kingFall(F, where); a.morale -= 30; if (a.size >= 1) { a.cmd = newGeneral(F); a.cmd.busy = true; } return; }
  if (g && !g.king) { g.dead = true; if (F && F.gens) F.gens = F.gens.filter(x => x !== g); }
  if (g) { const msg = (F ? F.base + '의 ' : '') + g.title + ' ' + g.name + '이(가) ' + where + '에서 전사했다.'; log(msg, 'war'); if (g.king || g.rank >= 3) news('war', g.title + ' ' + g.name + ' 전사', msg, a.x, a.y); }
  a.morale -= 25 + (g ? g.rank * 3 : 0);
  if (F && F.bandit) a.cmd = banditChief(); else if (F && a.size >= 1) { a.cmd = newGeneral(F); a.cmd.busy = true; } else a.cmd = { name: genName(), title: '초급장군', skill: 0.95, rank: 0, xp: 0, talent: 0 };
}
function releaseGen(a) { if (a.cmd && !a.cmd.king) a.cmd.busy = false; }
function launch(s, f, kind, size, target, tx, ty, gen) {
  if (s.castle) s.garrison -= size; else s.pop -= size; s.cd = 3 + Math.floor(rnd() * 3);
  let merc = 0;
  if (kind !== 'cut' && f.rank >= 1 && f.treasury > 120) { merc = Math.min(size * 0.9, (f.treasury - 60) / 6); if (merc >= 3) { f.treasury -= merc * 6; size += merc; } else merc = 0; }
  if (merc >= 25) log(f.base + ' ' + RANKS[f.rank] + '이(가) ' + Math.round(merc * 6) + '냥을 풀어 용병 ' + Math.round(merc) + '명을 사들였다.', 'war');
  const am = armyMult(f);
  const fs = setsOf(f); const horses = fs.some(o => o.spec === 'horse'), iron = fs.some(o => o.spec === 'iron');
  const cav = clamp(0.06 + 0.12 * (am - 1) + (s.pasture > 220 ? 0.06 : 0) + (horses ? 0.08 : 0) + (ft(f, 'horse') ? 0.08 : 0) + (rnd() - 0.5) * 0.06, 0.03, 0.5);
  const hshare = clamp(0.2 + (f.rank >= 2 ? 0.15 : 0) + (equip(f) - 1) * 1.5 + (iron ? 0.2 : 0) + (horses ? 0.1 : 0), 0.1, 0.85);
  const axp0 = Math.max((s.vetXp || 0), [0, 40, 100][Math.min(2, s.bar)] + (f.rank === 3 && f.gov === 'junta' ? 40 : 0) + (s.capital ? 20 : 0));
  const arc = clamp(0.2 + (s.tower ? 0.05 : 0) + (ft(f, 'archer') ? 0.06 : 0) + (rnd() - 0.5) * 0.06, 0.1, 0.4);
  const king = f.rank === 3 && f.king && size >= 30 && kind !== 'cut' && rnd() < 0.3;
  if (king && gen) gen.busy = false;
  const cmd = king ? { name: f.king.name, title: '왕', skill: 1.2, king: true, rank: 4, xp: 0, talent: 0.05, traits: ({ brave: ['valiant'], wise: ['strategist'], kind: ['beloved'], greedy: ['plunder'], cunning: ['strategist'] })[f.king.trait] || [] } : (gen || pickGeneral(f, size));
  S.armies.push({ id: ++S.aidc, fid: f.id, hid: s.id, x: s.x, y: s.y, size, kind, tid: target ? target.id : -1, tx: target ? target.x : tx, ty: target ? target.y : ty, state: 'march', loot: 0, liv: 0, stuck: 0, cav, arc, cmd, morale: Math.min(100, 78 + (king ? 15 : 0) + (cmd.rank || 0) * 4 + (gt(cmd, 'beloved') ? 10 : 0)), supply: 100, hdx: 1, hdy: 0, sT: 0, rounds: 0, hold: 0, mf: merc / Math.max(1, size), bT: 0, hcav: cav * hshare, lcav: cav * (1 - hshare), vet: vetLv(axp0), axp: axp0 });
  { const A = S.armies[S.armies.length - 1]; A.size0 = size; A.morale += 3 * A.vet; A.eq = A.eqMax = equipStart(f, s); if (A.eq > 115) A.morale += 5; else if (A.eq < 60) A.morale -= 8; const st = cmd.style;
    if (st === 'maneuver') { A.lcav += 0.1; A.cav += 0.1; } else if (st === 'charge') { const h = Math.min(A.lcav, 0.08); A.hcav += h + 0.05; A.lcav -= h; A.cav += 0.05; } else if (st === 'archery') A.arc = Math.min(0.5, A.arc + 0.12); else if (st === 'defensive') { A.hcav *= 0.7; A.lcav *= 0.7; A.cav *= 0.7; }
    if (kind === 'ambush') A.hidden = false; }
  if (kind === 'hunt') {}
  if (king && f.king) f.king.led = (f.king.led || 0) + 1;
  if (kind === 'ambush' && size >= 15) log(f.base + '의 ' + cmd.title + ' ' + cmd.name + '이(가) 군사 ' + Math.round(size) + '명을 이끌고 몰래 길목에 숨어들었다.', 'war');
  else if (king) log(f.base + ' ' + RANKS[f.rank] + '의 ' + cmd.name + '이(가) 몸소 ' + Math.round(size) + '명을 이끌고 출정했다.', 'war');
  else if (size >= 28 && kind !== 'cut' && target) log(f.base + '의 ' + cmd.title + ' ' + cmd.name + '이(가) ' + Math.round(size) + '명을 이끌고 ' + setName(target) + '(으)로 ' + (kind === 'blockade' ? '포위하러 ' : '') + '출정했다.', 'war');
}
const BANDIT_NAMES = ['임꺽정', '장길산', '홍길동', '일지매', '전우치', '검은수염', '외눈박이', '곰발', '칼자국', '흑호', '바람개비', '쇠주먹'];
function banditChief() { const g = { name: pick(BANDIT_NAMES), xp: 0, rank: 0, talent: (rnd() - 0.5) * 0.1, wins: 0, losses: 0, bandit: true, style: pick(['ambush', 'maneuver', 'fire', 'charge']) }; rollGTraits(g, S.facs.get(S.bid)); refreshGen(g); return g; }
function spawnBandits(B, from) {
  let src = from;
  if (!src) { let bs = 0; for (const s of S.sets.values()) { if (s.castle || s.fid === B.id || s.pop < 25) continue; const f = S.facs.get(s.fid); const un = (s.starve > 0 ? 3 : 0) + (f && f.rank === 3 ? Math.max(0, 45 - f.loyalty) / 10 : 0.6) + (s.cut ? 1 : 0) + rnd() * 1.5; if (un > bs) { bs = un; src = s; } } }
  if (!src) return;
  let bj = -1, bv = -1; for (let k = 0; k < 40; k++) { const ang = rnd() * 6.283, r = 4 + rnd() * 6; const x = Math.floor(src.x + Math.cos(ang) * r), y = Math.floor(src.y + Math.sin(ang) * r); if (!inb(x, y)) continue; const j = y * W + x; if (!T.walk[j] || T.comp[j] !== src.comp) continue; const v = T.forest[j] + T.elev[j]; if (v > bv) { bv = v; bj = j; } }
  if (bj < 0) return;
  const size = 10 + rnd() * 18 + (src.starve ? 8 : 0); if (src.fid !== B.id) src.pop = Math.max(5, src.pop - size * 0.4); else src.pop = Math.max(5, src.pop - size * 0.6);
  const hx = bj % W + 0.5, hy = ((bj / W) | 0) + 0.5;
  const a = { id: ++S.aidc, fid: B.id, hid: -1, x: hx, y: hy, size, kind: 'bandit', tid: -1, tx: hx, ty: hy, state: 'roam', loot: 0, liv: 0, stuck: 0, cav: 0.15, arc: 0.2, hcav: 0, lcav: 0.15, cmd: banditChief(), morale: 72, supply: 100, eq: 65, eqMax: 95, hdx: 1, hdy: 0, sT: 0, rounds: 0, hold: 0, mf: 0, bT: 0, vet: 0, axp: 0, size0: size, home: [hx, hy], think: 0 };
  S.armies.push(a);
  const msg = '두목 ' + a.cmd.name + '이(가) 이끄는 도적 ' + Math.round(size) + '명이 ' + setName(src) + ' 근처 산속에 산채를 틀었다. 어느 나라에도 속하지 않고 길 가는 상단과 고을을 노린다.';
  log(msg, 'bad'); if (size >= 20) news('bandit', setName(src) + ' 일대 도적떼 출몰', msg, hx, hy);
}
function banditFac(B) {
  const sets = setsOf(B); B.n = sets.length; B.pop = sets.reduce((x, o) => x + o.pop, 0); B.treasury = (B.treasury || 0) * 0.97;
  for (const o of sets) { o.capital = false; o.food *= 0.96; }
  const bands = S.armies.filter(a => a.fid === B.id).length;
  let un = 0, starving = 0; for (const f of S.facs.values()) if (!f.bandit && f.rank === 3) un += Math.max(0, 40 - f.loyalty) / 40; for (const o of S.sets.values()) if (o.starve > 0) starving++;
  un += starving * 0.08; B.unrest = un;
  const cap = 1 + Math.min(4, Math.floor(un));
  if (bands < cap && rnd() < 0.02 + 0.08 * Math.min(1, un / 2)) spawnBandits(B);
  for (const f of S.facs.values()) if (!f.bandit && f.rank === 3 && f.loyalty < 20 && bands < cap + 1 && rnd() < 0.06) { const fs = setsOf(f).filter(o => !o.castle && o.pop > 25); if (fs.length) spawnBandits(B, pick(fs)); }
  for (const o of sets) if (o.pop > 30 && rnd() < 0.03 && bands < cap) spawnBandits(B, o);
}
function banditRoam(a, dt, spd) {
  a.think = (a.think || 0) - dt; if (a.size < 4) { a.state = 'dead'; return; }
  if (a.loot > 5) { a.size += a.loot * 0.012; a.eq = Math.min(a.eqMax || 95, (a.eq || 65) + a.loot * 0.02); a.loot *= 0.85; }
  if (a.think <= 0) {
    a.think = 2.5; a.tx = null; const c0 = T.comp[Math.floor(a.y) * W + Math.floor(a.x)];
    let cv = null, cd = 18; for (const c of S.caravans) { const d = Math.hypot(c.x - a.x, c.y - a.y); if (d < cd) { cd = d; cv = c; } }
    if (cv && rnd() < 0.7) { a.tx = cv.x; a.ty = cv.y; a.chase = cv.id; }
    else {
      let best = null, bs = 0; for (const t of S.sets.values()) { if (t.fid === a.fid || t.comp !== c0) continue; const d = dist(a, t); if (d > 18) continue; const D = defend(t); if (D > a.size * 1.1) continue; const sc = (t.food + t.wealth + 20) / (d + 6) / (t.castle ? 3 : 1); if (sc > bs) { bs = sc; best = t; } }
      if (best && rnd() < 0.6) { a.tid = best.id; a.kind = rnd() < 0.35 ? 'conquer' : 'raid'; a.state = 'march'; a.stuck = 0; if (a.kind === 'conquer' && a.size >= 15) log('두목 ' + a.cmd.name + '의 도적떼가 ' + setName(best) + '을(를) 무단으로 차지하려 쳐들어간다.', 'war'); return; }
      if (S.roads && rnd() < 0.5) { let br = null, bd = 15; for (const r of S.roads) { if (r.dead) continue; const mx = (r.pa[0] + r.pb[0]) / 2, my = (r.pa[1] + r.pb[1]) / 2; const d = Math.hypot(mx - a.x, my - a.y); if (d < bd) { bd = d; br = [mx, my]; } } if (br) { const j = nearestWalk(br[0], br[1]); if (j >= 0 && T.comp[j] === c0) { a.tx = j % W + 0.5; a.ty = ((j / W) | 0) + 0.5; a.roadRaid = true; } } }
      if (a.tx == null) { const hm = a.home || [a.x, a.y]; a.tx = hm[0] + (rnd() - 0.5) * 8; a.ty = hm[1] + (rnd() - 0.5) * 8; a.roadRaid = false; }
    }
  }
  if (a.chase) { const c = S.caravans.find(x => x.id === a.chase); if (c) { a.tx = c.x; a.ty = c.y; } else a.chase = null; }
  if (a.tx != null) {
    if (Math.hypot(a.tx - a.x, a.ty - a.y) < 1.2) { if (a.roadRaid) { a.state = 'hold'; a.hold = 12; a.roadRaid = false; if (a.size >= 12 && S.clock - (S.bLog || -99) > 10) { S.bLog = S.clock; log('도적떼가 길목을 막고 오가는 보급과 상단을 털고 있다.', 'bad'); } } else a.tx = null; return; }
    if (Math.hypot(a.tx - a.x, a.ty - a.y) > 9) { if (!armyGo(a, a.tx, a.ty, spd)) a.tx = null; } else { stepToward(a, a.tx, a.ty, spd); if (a.stuck > 20) { a.tx = null; a.stuck = 0; } }
  }
}
function banditHunts() {
  const bands = S.armies.filter(a => a.fid === S.bid && a.state !== 'dead'); if (!bands.length) return;
  for (const f of S.facs.values()) {
    if (f.bandit || f.rank < 1 || rnd() > 0.35) continue; const sets = setsOf(f);
    for (const b of bands) {
      const nearMine = sets.find(o => dist(o, b) < 14); if (!nearMine) continue;
      if (S.armies.some(x => x.fid === f.id && x.kind === 'hunt' && x.huntId === b.id)) continue;
      const src = sets.filter(o => o.cd <= 0 && (o.castle ? o.garrison >= 20 : o.pop >= 40) && o.comp === nearMine.comp).sort((p, q) => dist(p, b) - dist(q, b))[0]; if (!src) continue;
      const size = src.castle ? Math.floor(src.garrison * 0.6) : Math.min(src.pop * 0.3, b.size * 1.6); if (size < 8) continue;
      launch(src, f, 'hunt', size, null, b.x, b.y); const A = S.armies[S.armies.length - 1]; A.huntId = b.id;
      if (size >= 15) log(Sim_facName(f) + '이(가) ' + A.cmd.title + ' ' + A.cmd.name + '에게 군사 ' + Math.round(size) + '명을 주어 도적 토벌에 나섰다.', 'war');
      break;
    }
  }
}
function decideNext(a) {
  const F = S.facs.get(a.fid); a.hidden = false;
  if (!F) { a.state = 'return'; return; }
  if (opRegroupArmy(a)) return;
  if (F.bandit) { a.state = 'roam'; a.tid = -1; a.think = 0; return; }
  const c0 = T.comp[Math.floor(a.y) * W + Math.floor(a.x)];
  if (a.size >= 12 && a.morale > 50 && a.supply > 40 && rnd() < 0.55) {
    let best = null, bs = 0;
    for (const t of S.sets.values()) { if (t.fid === a.fid || t.comp !== c0 || !isFoe(F, t.fid)) continue; const d = dist(a, t); if (d > 22) continue; if (defend(t) > a.size * 1.25) continue; const sc = (t.pop * 2 + t.food + 20) / (d + 6) * (t.han ? 2 : 1); if (sc > bs) { bs = sc; best = t; } }
    if (best) { a.tid = best.id; if (a.kind !== 'raid') a.kind = 'conquer'; a.state = 'march'; a.stuck = 0; if (a.size >= 20) log(F.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '이(가) 여세를 몰아 ' + setName(best) + '(으)로 진군했다.', 'war'); return; }
  }
  if (a.size >= 10 && a.supply > 30 && (a.camps || 0) < 2 && rnd() < 0.4) { a.state = 'hold'; a.camp = true; a.hold = 15 + rnd() * 15; return; }
  a.state = 'return';
}
function interceptCheck(a, F) {
  if (!F || F.bandit) return false;
  for (const e of S.armies) {
    if (e.fid === a.fid || !isFoe(F, e.fid) || e.hidden) continue;
    const t = S.sets.get(e.tid); const threat = (t && t.fid === a.fid && (e.state === 'siege' || e.state === 'blockade' || e.state === 'breach' || e.state === 'march')) || (e.fid === S.bid && (S.byFac.get(a.fid) || []).some(o => dist(o, e) < 10));
    if (!threat) continue; if (dist(a, e) > 18 || e.size > a.size * 1.5) continue;
    a.kind = 'hunt'; a.huntId = e.id; a.state = 'march'; a.stuck = 0; a.camp = false;
    if (a.size >= 15) log(F.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '이(가) ' + (e.fid === S.bid ? '도적떼를 치러' : (t ? setName(t) + '을(를) 구하러' : '적을 막으러')) + ' 말머리를 돌렸다.', 'war');
    return true;
  }
  return false;
}
function siegeRounds(a, t) { return Math.max(2, 3 + t.wall + Math.min(9, Math.floor(a.size / 16)) - (gt(a.cmd, 'siege') ? 2 : 0)); }
function tryCutFor(f, sets, t) {
  if (!S.roads) return;
  const rs = S.roads.filter(r => !r.dead && !r.cut && (r.a === t.id || r.b === t.id)); if (!rs.length) return;
  const r = pick(rs); const wj = nearestWalk((r.pa[0] + r.pb[0]) / 2, (r.pa[1] + r.pb[1]) / 2); if (wj < 0) return;
  const mx = wj % W + 0.5, my = ((wj / W) | 0) + 0.5;
  const srcs = sets.filter(s => s.cd <= 0 && s.comp === T.comp[wj] && (s.castle ? s.garrison >= 18 : s.pop >= 30)).sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my));
  if (!srcs.length) return; const s = srcs[0];
  const size = s.castle ? Math.floor(s.garrison * 0.3) : Math.floor(s.pop * 0.12); if (size >= 6) launch(s, f, 'cut', size, null, mx, my);
}
function surrender(a, t, F) {
  const old = S.facs.get(t.fid);
  t.fid = a.fid; t.garrison = (t.castle ? t.garrison : 0) + a.size * 0.4; a.size *= 0.6; t.fear = 0; t.cd = 4; t.morale = 45; t.blkUntil = 0; S.dirty = true;
  if (old) loyHit(old, 8);
  const msg = F.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '이(가) ' + (old ? old.base + '의 ' : '') + setName(t) + '을(를) 에워싼 지 ' + Math.round(a.bT / SEASON_LEN) + '철 만에, 굶주린 성이 문을 열고 항복했다.';
  log(msg, 'war'); news('fall', setName(t) + ' 항복', msg, t.x, t.y); addXp(a, 40);
  rebuildByFac(); decideNext(a);
}
function aiWar() {
  if (S.armies.length > 75) return; // 대공세(여러 축)로 군대가 늘어 상한을 60에서 75로 올렸다
  banditHunts();
  const g = setGrid(24), near = [];
  for (const f of S.facs.values()) {
    if (f.bandit) continue;
    const sets = setsOf(f); if (!sets.length) continue;
    let out = S.armies.filter(a => a.fid === f.id).length; f.armies = out;
    const maxA = (f.rank === 3 ? 2 + Math.floor(f.n / 3) : (f.rank === 2 ? 2 : 1)) + Math.min(2, Math.floor((f.treasury || 0) / 300));
    if (out >= maxA) continue;
    // 작전계획: 혼자서는 못 떨어뜨릴 큰 성을 여러 군이 모여 사방에서 친다
    { const nOp = planJointOp(f, sets, maxA - out); if (nOp) { out += nOp; f.armies = out; if (out >= maxA) continue; } }
    const ag = aggr(f); const am = armyMult(f); const orT0 = oracleTake(f);
    const cands = sets.filter(s => s.cd <= 0 && !s.build && (s.outpost ? (s.post === 'atk' && s.garrison >= 22) : (s.castle ? (s.garrison >= 34 && f.rank >= 3) : s.pop >= (f.rank === 3 ? 50 : 22)))); shuffle(cands);
    let launched = 0;
    for (const s of cands) {
      if (out + launched >= maxA) break;
      const reserve = s.food / Math.max(1, s.pop);
      const hostile = Object.keys(f.hostile).length ? 0.1 : 0;
      const p = 0.03 + 0.3 * ag + (reserve < 2.5 ? 0.2 : 0) + hostile + (s.outpost ? 0.25 : 0) + (orT0 && orT0.comp === s.comp && dist(s, orT0) <= 18 + 8 * f.rank ? 0.3 : 0); // 신탁: 닿는 고을은 군사를 더 자주 일으킨다
      if (rnd() > p) continue;
      let kind = (f.rank >= 2 && rnd() < 0.5) ? 'conquer' : 'raid';
      const size = s.castle ? Math.floor(s.garrison * 0.6 * Math.min(1.4, am)) : Math.min(s.pop * 0.4, s.pop * (0.12 + 0.15 * ag) * am * (f.rank === 3 ? 1.5 : 1) * (kind === 'conquer' ? 1.3 : 1));
      if (size < 6) continue;
      const R = 18 + 8 * f.rank; let best = null, bs = 0, blk = null, bb = 0; const orId = orT0 ? orT0.id : -1;
      const orFocus = orT0 && orT0.comp === s.comp && dist(s, orT0) <= R; // 신탁 고을에 닿으면 다른 고을은 보지 않는다
      for (const ti of gridNear(g, s.x, s.y, R, near)) {
        const t = g.arr[ti]; if (!S.sets.has(t.id)) continue;
        if (orFocus && t !== orT0) continue;
        if (t.fid === f.id || t.comp !== s.comp) continue;
        if (f.truce[t.fid] > S.year) continue;
        const d = dist(s, t); if (d > R) continue;
        const D = defend(t);
        if (D > size * (t.id === orId ? 1.7 : 1.3)) {
          if (f.rank >= 2 && size >= 15 && !t.outpost && (t.castle || t.capital || t.pop >= 45 || t.id === orId) && (f.war[t.fid] || f.hostile[t.fid] || ag > 0.6) && D <= size * 4.5 && !S.armies.some(x => x.tid === t.id && x.kind === 'blockade')) {
            const sb = (t.pop * 2 + (t.castle ? 80 : 0) + (t.capital ? 60 : 0) + t.wealth * 0.3) / (d + 8) * (t.han ? 2.5 : 1); if (sb > bb) { bb = sb; blk = t; }
          }
          continue;
        }
        const tf0 = S.facs.get(t.fid); const sc = (t.food + t.pop * 2 + 20) / (d + 8) * (1 + (f.hostile[t.fid] ? 0.4 : 0)) * (t.han ? 2.5 : 1) * Math.max(0.6, 1 - 0.15 * ((tf0 && tf0.prestige) || 0)) * (t.id === orId ? 4 : 1);
        if (sc > bs) { bs = sc; best = t; }
      }
      if (!best && blk && rnd() < 0.7) {
        const tfK = S.facs.get(blk.fid); if (tfK) declareWar(f, tfK, '성이 견고하여 에워싸 말려 죽이기로 했다.');
        launch(s, f, 'blockade', size, blk); launched++;
        if (out + launched < maxA + 1 && rnd() < 0.7) tryCutFor(f, sets, blk);
        continue;
      }
      if (!best) continue;
      { const tfB = S.facs.get(best.fid); if (tfB) declareWar(f, tfB, reserve < 2.5 ? '곳간이 비어 이웃의 곡창을 노렸다.' : (f.hostile[tfB.id] ? '변방의 약탈에 대한 응징을 내세웠다.' : '국경 분쟁이 끝내 무력 충돌로 번졌다.')); }
      if (best === orT0) kind = 'conquer'; // 신탁을 받든 출정은 노략이 아니라 차지하러 간다
      launch(s, f, kind, size, best); launched++;
    }
    if (out + launched < maxA && Object.keys(f.war).length && rnd() < 0.2) {
      const g = pickGeneral(f, 20, 'ambush');
      if (g) {
        let spot = null; const srcs = sets.filter(o => o.cd <= 0 && !o.castle && o.pop >= 40);
        for (const o of srcs) { let e = null, ed = 40; for (const t of S.sets.values()) if (f.war[t.fid] && t.comp === o.comp) { const d = dist(o, t); if (d < ed) { ed = d; e = t; } } if (!e) continue;
          const mx = o.x + (e.x - o.x) * 0.45, my = o.y + (e.y - o.y) * 0.45; let bj = -1, bv = -1;
          for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = Math.floor(mx) + dx, y = Math.floor(my) + dy; if (!inb(x, y)) continue; const j = y * W + x; if (!T.walk[j] || T.comp[j] !== o.comp) continue; const v = T.forest[j] + T.elev[j] - Math.hypot(dx, dy) * 0.05; if (v > bv) { bv = v; bj = j; } }
          if (bj >= 0) { spot = [o, bj]; break; } }
        if (spot) { const [o, j] = spot; const size = Math.floor(o.pop * 0.15); if (size >= 8) { launch(o, f, 'ambush', size, null, j % W + 0.5, ((j / W) | 0) + 0.5, g); launched++; } else g.busy = false; } else g.busy = false;
      }
    }
    if (out + launched < maxA && S.roads && rnd() < 0.08 + 0.2 * ag) {
      const srcs = sets.filter(s => s.cd <= 0 && (s.castle ? s.garrison >= 18 : s.pop >= 26));
      if (srcs.length) {
        const s = pick(srcs); let br = null, bd = 28;
        for (const r of S.roads) { if (r.fid === f.id || r.cut || r.dead) continue; const mx = (r.pa[0] + r.pb[0]) / 2, my = (r.pa[1] + r.pb[1]) / 2; const d = Math.hypot(mx - s.x, my - s.y); if (d < bd && T.comp[Math.floor(my) * W + Math.floor(mx)] === s.comp && f.war[r.fid]) { bd = d; br = [mx, my]; } }
        if (br) { const wj = nearestWalk(br[0], br[1]); if (wj < 0 || T.comp[wj] !== s.comp) br = null; else br = [wj % W + 0.5, ((wj / W) | 0) + 0.5]; }
        if (br) { const size = s.castle ? Math.floor(s.garrison * 0.3) : Math.floor(s.pop * 0.12); if (size >= 6) launch(s, f, 'cut', size, null, br[0], br[1]); }
      }
    }
  }
}
function fxArrows(from, to, n) { if (S.fx.length > 480) return; for (let i = 0; i < n; i++) S.fx.push({ t: 'arrow', x0: from.x + (rnd() - 0.5) * 1.5, y0: from.y + (rnd() - 0.5) * 1.5, x1: to.x + (rnd() - 0.5) * 2, y1: to.y + (rnd() - 0.5) * 2, age: -rnd() * 0.6, life: 0.7 }); }
function skirmish(a, t) {
  const used = Math.min(t.arrows, a.size * 0.12 * (1 - 0.5 * a.arc)); t.arrows -= used;
  a.size = Math.max(1, a.size - used * 0.1);
  t.pop = Math.max(0, t.pop - a.size * a.arc * 0.03); if (t.castle) t.garrison = Math.max(0, t.garrison - a.size * a.arc * 0.04);
  a.morale -= 1.2 - (a.cmd.skill - 1) * 2; addXp(a, 1.5); a.eq = Math.max(30, (a.eq || 100) - 0.6);
  fxArrows(t, a, 3 + t.wall * 2); fxArrows(a, t, 2 + Math.round(a.arc * 10));
  if (a.cmd.style === 'fire') { t.food *= 0.97; t.pop = Math.max(0, t.pop - a.size * 0.01); t.morale -= 2; t.burnUntil = S.clock + 6; }
  fxClash(t.x + (a.x - t.x) * 0.35, t.y + (a.y - t.y) * 0.35, 3, used * 0.1 + a.size * a.arc * 0.03);
  t.burnUntil = Math.max(t.burnUntil || 0, S.clock + 2);
  sfx('clash', t.x, t.y); if (rnd() < 0.5) sfx('arrow', t.x, t.y);
}
function fxClash(x, y, n, dmg) {
  if (S.fx.length > 450) return;
  for (let i = 0; i < n; i++) S.fx.push({ t: 'spark', x: x + (rnd() - 0.5) * 1.6, y: y + (rnd() - 0.5) * 1.6, age: -rnd() * 0.5, life: 0.35 });
  if (rnd() < 0.5) S.fx.push({ t: 'dust', x: x + (rnd() - 0.5), y: y + (rnd() - 0.5), age: 0, life: 1.2, r: 0.6 + rnd() * 0.6 });
  if (dmg >= 0.5) S.fx.push({ t: 'dmg', x: x + (rnd() - 0.5), y: y - 0.6, age: 0, life: 1.1, v: Math.round(dmg) });
}
function battleCore(a, t) {
  const s0 = a.size;
  const F = S.facs.get(a.fid), TF = S.facs.get(t.fid); if (!F) { a.state = 'dead'; return; }
  const who = a.cmd.title + ' ' + a.cmd.name;
  let asup = 0; const aL = []; for (const o of S.sets.values()) if (o.fid === a.fid && o.outpost && o.post === 'atk' && o.garrison > 10 && Math.hypot(o.x - t.x, o.y - t.y) < 14) { asup += o.garrison * 0.35; aL.push(o); }
  let dsup = 0; const dL = []; for (const o of S.sets.values()) if (o.id !== t.id && o.fid === t.fid && o.castle && o.garrison > 6 && Math.hypot(o.x - t.x, o.y - t.y) < 14) { dsup += o.garrison * (o.post === 'def' ? 0.6 : 0.4); dL.push(o); }
  dsup *= (a.dsupM == null ? 1 : a.dsupM); // 양동군이 이웃 성의 원군을 묶어 두면 줄어든다
  for (const o of aL) o.garrison *= 0.8; for (const o of dL) o.garrison *= 0.8;
  const mor = (0.6 + 0.5 * clamp(a.morale / 100, 0, 1)) * logi(a), comp = (1 + 0.7 * (a.hcav != null ? a.hcav : a.cav * 0.4) * (t.wall >= 2 ? 0.3 : 1) * (T.elev[t.cy * W + t.cx] > 0.45 ? 0.35 : 1) + 0.25 * (a.lcav != null ? a.lcav : a.cav * 0.6) + 0.1 * a.arc) * vetAtk(a);
  const A = asup + (a.jointM || 1) * a.size * (a.kind === 'conquer' ? 1.15 : 1) * comp * mor * a.cmd.skill * (ft(F, 'martial') ? 1.12 : 1) * (gt(a.cmd, 'siege') ? 1.15 : 1) * ((F.treasury > 0 || F.rank < 3) ? 1 : 0.8) * (0.95 + rnd() * 0.15);
  const D = defend(t) * (0.9 + rnd() * 0.3) + dsup;
  S.fx.push({ t: 'flash', x: t.x, y: t.y, age: 0, life: 0.9, win: A > D }); S.fx.push({ t: 'shock', x: t.x, y: t.y, age: 0, life: 0.7 }); fxClash(t.x, t.y, 8, 0); sfx('bigclash', t.x, t.y);
  a.cmd.battles = (a.cmd.battles || 0) + 1; const bigSiege = (a.size0 || a.size) >= 40 || D >= 60;
  F.hostile[t.fid] = 28; if (TF) TF.hostile[F.id] = 28;
  t.fear = 8;
  if (A > D) {
    a.cmd.wins = (a.cmd.wins || 0) + 1; addXp(a, 20 + D * 0.15); t.burnUntil = S.clock + 14;
    // 신탁의 고을은 불태우지 않고 차지하려 해서 덜 죽이고, 작은 고을이라도 차지해 지킨다
    const orc = a.kind === 'conquer' && oracleTake(F) === t;
    const kill = Math.min(t.pop * (orc ? 0.2 : 0.45), A * 0.4); t.pop -= kill; S.fx.push({ t: 'dmg', x: t.x, y: t.y - 1.4, age: 0, life: 1.6, v: Math.round(kill), big: true }); a.size = Math.max(1, a.size - D * 0.45 * vetDef(a) * equipDef(a)); a.eq = Math.max(30, (a.eq || 100) - 3); t.garrison *= 0.5; t.morale = Math.max(0, t.morale - 25);
    if (TF) loyHit(TF, 2);
    if (a.kind === 'conquer' && A > D * 1.15 && (t.pop >= 3 || (orc && t.pop >= 1))) {
      steleConquered(t, F);
      addXp(a, 15); const old = TF; if (t.capital || t.castle || t.pop >= 60) { deed(F, setName(t) + ' 함락'); deed(old, setName(t) + '을(를) 잃음'); } if (F.king) F.king.conq = (F.king.conq || 0) + 1; if (old && old.king) old.king.lost = (old.king.lost || 0) + 1; const wasCap = t.capital; t.fid = a.fid; t.garrison += a.size * 0.4; a.size *= 0.6; t.fear = 0; t.pop *= gt(a.cmd, 'cruel') ? 0.7 : 0.85; if (gt(a.cmd, 'cruel') && old) loyHit(old, 5); t.cd = 4; t.morale = 50; S.dirty = true;
      // 바다를 건너온 군대가 빼앗은 고을: 돌아갈 길이 없으니 대부분 성에 남아 지키고, 본국은 상륙선으로 증원군을 보낸다
      if (a.landed && !setsOf(F).some(o => o !== t && o.comp === t.comp)) { t.garrison += a.size * 0.5; a.size *= 0.5; t.morale = 75; t.bh = { fid: a.fid, until: S.clock + 90 }; F.reinf = { tid: t.id, until: S.clock + 150, sent: 0 }; F.navEscort = { id: t.id, t: S.clock }; opLog(opOf(a) || { notes: [] }, F.base + '이(가) ' + setName(t) + '에 교두보를 세웠다. 상륙군이 목책을 두르고 버티는 사이 본국이 증원군을 실어 나른다.'); }
      log(F.base + '의 ' + who + '이(가) ' + setName(t) + '을(를) 점령했다.', 'war');
      if (t.capital || t.castle || t.pop >= 60 || bigSiege) news('fall', setName(t) + ' 함락', F.base + '의 ' + who + '이(가) ' + (old ? old.base + '의 ' : '') + setName(t) + '을(를) 함락시켰다.', t.x, t.y);
      if (old) { loyHit(old, 6); if (wasCap && old.rank === 3 && old.king && rnd() < 0.35) kingFall(old, '도성 ' + setName(t) + '이(가) 함락될 때 성을 지키다 죽었다', '도성 함락 때 순국 · ' + setName(t)); }
      rebuildByFac();
    } else {
      const pl = gt(a.cmd, 'plunder'), lootF = t.food * (pl ? 0.65 : 0.45), lootL = t.live * (pl ? 0.45 : 0.3); t.food -= lootF; t.live -= lootL; a.loot += lootF; a.liv += lootL; t.pop *= 0.94; a.morale = Math.min(100, a.morale + 10);
      if (t.wall > 0 && rnd() < 0.25) t.wall--;
      if (a.size >= 12 || t.pop > 40) log(F.base + '의 ' + who + '이(가) ' + setName(t) + '을(를) 약탈했다.', 'war');
      if (bigSiege) news('war', setName(t) + ' 공방전, ' + F.base + ' 승리', F.base + '의 ' + who + '이(가) ' + setName(t) + '의 방어를 무너뜨리고 성안을 약탈했다.', t.x, t.y);
    }
    if (orc && t.fid === a.fid) t.pop = Math.max(t.pop, 3);
    if (t.pop < 3) { S.razed[t.id] = a.fid; destroySettlement(t, setName(t) + '이(가) 불타 사라졌다.'); }
  } else {
    a.size = Math.max(0, a.size - Math.min(a.size * 0.7, D * 0.6 * vetDef(a) * equipDef(a))); a.eq = Math.max(30, (a.eq || 100) - 4); t.pop -= Math.min(t.pop * 0.08, a.size * 0.3); t.morale = Math.min(100, t.morale + 6);
    if (a.size >= 10 || t.pop > 40) log(setName(t) + '이(가) ' + F.base + '의 ' + who + '의 공격을 막아냈다.', 'good');
    if (bigSiege) news('war', setName(t) + ' 공방전, ' + (TF ? TF.base : setName(t)) + ' 승리', ((t.terrM || 1) > 1.2 ? t.terrTag.split(' · ')[0] + '의 지세에 기댄 ' : '') + setName(t) + '이(가) ' + F.base + '의 ' + who + '이(가) 이끈 대군을 막아내고 성을 지켰다. 공격군은 크게 꺾여 물러났다.', t.x, t.y);
    a.cmd.losses = (a.cmd.losses || 0) + 1; addXp(a, 8);
    if (a.size >= 1 && deathRoll(a, 0.16, 1 - a.size / Math.max(1, s0))) killGeneral(a, setName(t) + ' 공방');
  }
  if (a.size < 1 && rnd() < (a.cmd.king ? 0.45 : 0.65)) killGeneral(a, setName(t) + ' 성 아래 (군이 괴멸)');
  if (a.size < 1) a.state = 'dead'; else if (A > D) decideNext(a); else a.state = 'return';
  return A > D;
}
// 같은 성을 에워싼 같은 나라 군대는 한꺼번에 들이친다 (합동 공격 · 협공)
function battle(a, t) {
  const F = S.facs.get(a.fid); const op = opOf(a);
  const feintOn = !!(op && op.feint && S.armies.some(x => x.id === op.feint && (x.state === 'march' || x.state === 'siege' || x.state === 'melee')));
  a.dsupM = feintOn ? 0.5 : 1;
  const J = S.armies.filter(b => b !== a && b.fid === a.fid && b.state === 'siege' && b.tid === t.id && b.size >= 1 && dist(b, t) < 3.2);
  if (!J.length) { a.jointM = 1; battleCore(a, t); a.dsupM = 1; return; }
  const G = [a].concat(J); const tot = G.reduce((x, b) => x + b.size, 0); const tn = setName(t);
  const wav = (k, d0) => G.reduce((x, b) => x + (b[k] == null ? d0 : b[k]) * b.size, 0) / tot;
  const keep = { size: a.size, hcav: a.hcav, lcav: a.lcav, cav: a.cav, arc: a.arc, morale: a.morale, supply: a.supply, eq: a.eq, vet: a.vet, mf: a.mf };
  a.hcav = wav('hcav', 0); a.lcav = wav('lcav', 0); a.cav = wav('cav', 0); a.arc = wav('arc', 0.2); a.morale = wav('morale', 70); a.supply = wav('supply', 100); a.eq = wav('eq', 100); a.mf = wav('mf', 0); a.vet = Math.round(wav('vet', 0));
  const nSec = sectorsOf(G, t); a.jointM = flankM(G.length, nSec);
  const m0 = a.morale, e0 = a.eq, jm = a.jointM; a.size = tot;
  const won = battleCore(a, t);
  const ratio = clamp(a.size / tot, 0, 1), dm = a.morale - m0, de = (a.eq == null ? 100 : a.eq) - e0, dead = a.state === 'dead';
  Object.assign(a, keep); a.size = keep.size * ratio; a.morale = clamp(keep.morale + dm, 0, 100); a.eq = clamp((keep.eq == null ? 100 : keep.eq) + de, 30, 150); a.jointM = 1; a.dsupM = 1;
  if (dead) a.state = 'dead'; else if (a.size < 1) a.size = 1;
  for (const b of J) {
    b.size *= ratio; b.morale = clamp(b.morale + dm, 0, 100); b.eq = clamp((b.eq == null ? 100 : b.eq) + de, 30, 150);
    if (dead || b.size < 1) { b.state = 'dead'; continue; }
    addXp(b, won ? 14 : 6); if (won) b.cmd.wins = (b.cmd.wins || 0) + 1; else b.cmd.losses = (b.cmd.losses || 0) + 1;
    if (won) decideNext(b); else { b.state = 'return'; if (deathRoll(b, 0.08, 1 - ratio)) killGeneral(b, tn + ' 협공'); }
  }
  if (F && tot >= 20) {
    const msg = F.base + '의 ' + G.length + '개 군 ' + Math.round(tot) + '명이 ' + nSec + '방향에서 ' + tn + '을(를) 협공했다 (협공 +' + Math.round((jm - 1) * 100) + '%' + (feintOn ? ' · 양동으로 원군 묶음' : '') + '). ' + (won ? '성을 무너뜨렸다.' : '그러나 성벽을 넘지 못하고 물러났다.');
    log(msg, 'war'); if (tot >= 60 || op) news('war', tn + ' 협공' + (won ? ' 성공' : ' 실패'), msg, t.x, t.y);
  }
}
function stepToward(a, tx, ty, v) {
  const ang = Math.atan2(ty - a.y, tx - a.x);
  for (const o of [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6]) {
    const nx = a.x + Math.cos(ang + o) * v, ny = a.y + Math.sin(ang + o) * v;
    if (walkAt(nx, ny)) { a.hdx += (Math.cos(ang + o) - a.hdx) * 0.25; a.hdy += (Math.sin(ang + o) - a.hdy) * 0.25; const hl = Math.hypot(a.hdx, a.hdy) || 1; a.hdx /= hl; a.hdy /= hl; a.x = nx; a.y = ny; a.stuck = 0; return; }
  }
  a.stuck++;
}
function updateArmies(dt) {
  for (const a of S.armies) {
    const F0 = S.facs.get(a.fid);
    let near = null, nd = a.state === 'blockade' ? 14 : 6.5; for (const s of (S.byFac.get(a.fid) || [])) { const ex = s.x - a.x, ey = s.y - a.y; if (ex > nd || ex < -nd || ey > nd || ey < -nd) continue; const d = Math.hypot(ex, ey); if (d < nd) { nd = d; near = s; } }
    if (a.fid === S.bid) { a.supply = 100; }
    else if (near && near.food > 15 && !near.cut) { if ((a.eq || 100) < (a.eqMax || 100) && F0 && (F0.treasury || 0) > 10) { a.eq = Math.min(a.eqMax || 100, (a.eq || 100) + 1.5 * dt); F0.treasury -= 0.004 * a.size * dt; } a.supply = Math.min(100, a.supply + 4 * dt); a.morale = Math.min(100, a.morale + 1.5 * dt); }
    else {
      const enemy = S.owner[Math.floor(a.y) * W + Math.floor(a.x)] !== a.fid; let dr = enemy ? 0.5 : 0.9;
      if (F0 && F0.treasury > 20) { F0.treasury -= 0.012 * a.size * dt; dr *= 0.4; }
      dr *= (1 - 0.06 * (a.cmd.rank || 0)) * (gt(a.cmd, 'logistic') ? 0.5 : 1);
      a.supply = Math.max(0, a.supply - dr * dt);
    }
    if (a.supply < 25) a.morale -= 2.2 * dt; else if (a.supply > 75 && a.morale < 85 + 3 * (a.vet || 0)) a.morale += 0.5 * dt;
    if ((a.eq || 100) > 115 && a.morale < 92) a.morale += 0.3 * dt; else if ((a.eq || 100) < 60) a.morale -= 0.6 * dt;
    if (a.supply <= 0) a.size = Math.max(1, a.size - a.size * 0.01 * dt);
    if ((a.state === 'march' || a.state === 'hold' || a.state === 'return' || a.state === 'muster') && F0) {
      let foe = null;
      for (const b of S.armies) { if (b === a || b.fid === a.fid || b.state === 'dead' || b.state === 'melee' || b.state === 'embark') continue; const rr = (a.hidden || b.hidden) ? 5 : 1.8; if (Math.abs(b.x - a.x) > rr || Math.abs(b.y - a.y) > rr) continue; if (!isFoe(F0, b.fid)) continue; if (b.hidden && !a.hidden && b.state !== 'hold') continue; if (a.state === 'return' && b.state === 'return') continue; foe = b; break; }
      if (foe) { startMelee(a, foe); continue; }
    }
    if (a.state === 'melee') { meleeStep(a, dt); continue; }
    if (a.morale < (gt(a.cmd, 'coward') ? 35 : 15) && (a.state === 'march' || a.state === 'siege' || a.state === 'hold' || a.state === 'breach' || a.state === 'blockade' || a.state === 'muster')) { a.state = 'return'; if (F0 && a.size >= 14) log(F0.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '이(가) 군량과 사기를 잃고 군을 물렸다.', 'bad'); continue; }
    const ce = T.elev[Math.floor(a.y) * W + Math.floor(a.x)] || 0;
    const spd = (1 + 0.02 * (a.vet || 0)) * 3 * (0.85 + 0.8 * (a.lcav != null ? a.lcav : a.cav) + 0.3 * (a.hcav || 0)) * (a.supply < 20 ? 0.8 : 1) * (1 - clamp((ce - 0.45) * 1.5, 0, 0.45)) * (ft(F0, 'horse') ? 1.1 : 1) * dt;
    if (a.state === 'march' && a.op && a.rx != null) {
      // 작전: 먼저 제 방향의 집결지로 가서 다른 부대를 기다린다
      const op = opOf(a);
      if (op && op.stage === 'muster') { if (Math.hypot(a.rx - a.x, a.ry - a.y) < 1.3) { a.state = 'muster'; continue; } if (!armyGo(a, a.rx, a.ry, spd) || a.stuck > 40) { a.state = 'muster'; a.stuck = 0; } continue; }
      a.rx = null;
    }
    if (a.state === 'muster') { const op = opOf(a); if (!op || op.stage === 'assault') { a.state = 'march'; a.rx = null; a.stuck = 0; } continue; }
    if (a.state === 'march' && a.kind === 'hunt') {
      const e = S.armies.find(x => x.id === a.huntId);
      if (!e || e.state === 'dead' || e.state === 'embark' || dist(a, e) > 40) { a.kind = 'conquer'; decideNext(a); continue; }
      if (!armyGo(a, e.x, e.y, spd) || a.stuck > 40) a.state = 'return';
      continue;
    }
    if (a.state === 'march' && a.kind === 'bandit') { a.state = 'roam'; continue; }
    if (a.state === 'march') {
      if (a.kind === 'cut' || a.kind === 'ambush') { if (Math.hypot(a.tx - a.x, a.ty - a.y) < 1.2) { a.state = 'hold'; a.hold = a.kind === 'ambush' ? 45 : 10; if (a.kind === 'ambush') a.hidden = true; continue; } if (!armyGo(a, a.tx, a.ty, spd) || a.stuck > 40) a.state = 'return'; continue; }
      const t = S.sets.get(a.tid); if (!t || t.fid === a.fid) { if (!(t && opRegroupArmy(a))) a.state = 'return'; continue; }
      if (a.kind === 'blockade' && dist(a, t) < 2.6) {
        a.state = 'blockade'; a.bT = 0; a.sT = 0;
        if (F0) { const msg = F0.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '이(가) ' + Math.round(a.size) + '명으로 ' + setName(t) + '을(를) 에워쌌다. 성을 치지 않고 식량이 떨어지기를 기다린다.'; log(msg, 'war'); if (t.castle || t.capital || t.pop >= 60) news('siege', setName(t) + ' 포위', msg, t.x, t.y); }
        continue;
      }
      if (dist(a, t) < 1.6) { a.state = 'siege'; a.sT = 0; a.rounds = siegeRounds(a, t); continue; }
      if (!armyGo(a, t.x, t.y, spd) || a.stuck > 40) a.state = 'return';
    } else if (a.state === 'blockade') {
      const t = S.sets.get(a.tid); if (!t || t.fid === a.fid) { a.state = 'return'; continue; }
      t.blkUntil = S.clock + 0.5; t.blkBy = a.fid; a.bT += dt; a.sT += dt;
      if (a.sT >= 1.2) {
        a.sT -= 1.2;
        if (t.arrows > 1) { a.size = Math.max(0, a.size - 0.15 * (1 + t.wall)); t.arrows -= 0.6; fxArrows(t, a, 2); }
        if (t.morale < 35) { t.garrison *= 0.97; t.pop *= 0.995; }
        if (a.size < 1) { a.state = 'dead'; continue; }
        if (F0 && !F0.bandit && t.morale < 22 && t.food < (t.pop + t.garrison) * 0.6) { surrender(a, t, F0); continue; }
        if (defend(t) < a.size * 1.05) { a.state = 'siege'; a.kind = 'conquer'; a.sT = 0; a.rounds = siegeRounds(a, t); if (F0 && a.size >= 14) log(F0.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '이(가) 지친 ' + setName(t) + '에 총공격을 명했다.', 'war'); continue; }
        if (a.bT > 45) { a.state = 'return'; if (F0) log(F0.base + '의 군대가 ' + setName(t) + ' 포위를 풀고 물러났다.', 'bad'); }
      }
    } else if (a.state === 'breach') {
      const i = a.bc;
      if (!S.wallG || S.wallG[i] < 0 || S.wallHp[i] <= 0 || !wallBlock(i, a.fid)) { a.state = a.prev || 'march'; continue; }
      a.sT += dt; if (a.sT >= 0.9) { a.sT -= 0.9; breachRound(a, i); }
    } else if (a.state === 'siege') {
      const t = S.sets.get(a.tid); if (!t) { a.state = 'return'; continue; }
      if (t.fid === a.fid) { if (a.fid !== S.bid) decideNext(a); else a.state = 'return'; continue; }
      a.sT += dt; if (a.sT >= 0.9) { a.sT -= 0.9; skirmish(a, t); if (opHold(a, t)) a.rounds = Math.max(1, a.rounds - 1); else a.rounds--; if (a.size < 1) a.state = 'dead'; else if (a.rounds <= 0) battle(a, t); }
    } else if (a.state === 'hold') {
      a.hold -= dt; if (a.camp) { a.rT = (a.rT || 0) + dt; if (a.rT > 1.5) { a.rT = 0; if (interceptCheck(a, F0)) continue; } }
      if (a.hold <= 0) { const wasCamp = a.camp; a.camp = false; if (a.fid === S.bid) { a.state = 'roam'; a.think = 0; } else if (wasCamp) { a.camps = (a.camps || 0) + 1; decideNext(a); } else a.state = 'return'; }
    } else if (a.state === 'roam') {
      banditRoam(a, dt, spd);
    } else if (a.state === 'return') {
      if (a.fid === S.bid) { a.state = 'roam'; continue; }
      a.rT = (a.rT || 0) + dt; if (a.rT > 1.5) { a.rT = 0; if (interceptCheck(a, F0)) continue; }
      let h = S.sets.get(a.hid);
      if (!h || h.fid !== a.fid) { h = null; let bd = 1e9; for (const s of S.sets.values()) if (s.fid === a.fid) { const d = dist(a, s); if (d < bd) { bd = d; h = s; } } if (h) a.hid = h.id; }
      if (!h) { for (let i = 0; i < Math.min(12, Math.round(a.size / 3)); i++) S.humans.push({ x: a.x, y: a.y, tx: a.x, ty: a.y, age: 0 }); a.state = 'dead'; continue; }
      const back = a.size * (1 - (a.mf || 0));
      if (dist(a, h) < 1.2) { h.vetXp = Math.max(h.vetXp || 0, (a.axp || 0) * 0.7); if (h.castle) h.garrison += back; else h.pop += back; h.food += a.loot; h.live += a.liv; a.state = 'dead'; continue; }
      if (!armyGo(a, h.x, h.y, spd)) a.stuck += 5;
      if (a.stuck > 60) { if (h.castle) h.garrison += back; else h.pop += back; a.state = 'dead'; }
    }
  }
  for (const a of S.armies) if (a.state === 'dead') { releaseGen(a); if (a.fid === S.bid && (a.size0 || 0) >= 20 && !a.quiet) { const msg = '두목 ' + a.cmd.name + '이(가) 이끌던 도적떼가 ' + (a.size < 1 ? '소탕되었다.' : '흩어졌다.'); log(msg, 'good'); news('bandit', '도적떼 소탕', msg + ' 길이 다시 안전해졌다.', a.x, a.y); } }
  S.armies = S.armies.filter(a => a.state !== 'dead');
}
function equipStart(f, s) { let e = 70 + (equip(f) - 1) / 0.35 * 30 + (setsOf(f).some(o => o.spec === 'iron') ? 12 : 0) + ((f.treasury || 0) > 300 ? 10 : ((f.treasury || 0) < 30 && f.rank >= 1 ? -15 : 0)) + (f.rank === 3 && f.gov === 'junta' ? 10 : 0) + (s && s.bar ? 8 : 0); return clamp(e, 40, 150); }
function supplyMul(a) { return 0.7 + 0.4 * clamp(a.supply / 100, 0, 1); }
function equipAtk(a) { return 0.55 + 0.45 * clamp((a.eq == null ? 100 : a.eq) / 100, 0.4, 1.5); }
function equipDef(a) { return 1.25 - 0.25 * clamp((a.eq == null ? 100 : a.eq) / 100, 0.4, 1.5); }
function logi(a) { return supplyMul(a) * equipAtk(a); }
function armyPow(a) {
  const F = S.facs.get(a.fid);
  return (1 + 0.55 * (a.hcav || 0) + 0.3 * (a.lcav || 0) + 0.15 * a.arc) * (0.6 + 0.5 * clamp(a.morale / 100, 0, 1)) * (a.cmd.skill || 1) * logi(a) * vetAtk(a) * (ft(F, 'martial') ? 1.12 : 1);
}
function startMelee(a, b) {
  a.ms0 = a.size; b.ms0 = b.size;
  a.first = !!a.hidden; b.first = !!b.hidden; a.hidden = false; b.hidden = false; if (a.first) b.morale -= gt(b.cmd, 'strategist') ? 8 : 20; if (b.first) a.morale -= gt(a.cmd, 'strategist') ? 8 : 20;
  a.prev = a.state; b.prev = b.state; a.state = 'melee'; b.state = 'melee'; a.foe = b.id; b.foe = a.id; a.sT = 0; b.sT = 0; a.mr = 0; b.mr = 0;
  const A = S.facs.get(a.fid), B = S.facs.get(b.fid);
  if ((a.first || b.first) && A && B) { const amb = a.first ? a : b, vic = a.first ? b : a; const AF = S.facs.get(amb.fid), VF = S.facs.get(vic.fid); const msg = AF.base + '의 ' + amb.cmd.title + ' ' + amb.cmd.name + '이(가) 숨겨 둔 군사로 ' + VF.base + '의 ' + vic.cmd.title + ' ' + vic.cmd.name + '을(를) 덮쳤다. 매복이다!'; log(msg, 'war'); if (a.size + b.size >= 25) news('war', '매복 기습', msg, amb.x, amb.y); }
  else if (a.size + b.size >= 30 && A && B) { const near = nearestSet((a.x + b.x) / 2, (a.y + b.y) / 2, 30); log((near ? setName(near) + ' 근처 들판에서 ' : '들판에서 ') + A.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '와(과) ' + B.base + '의 ' + b.cmd.title + ' ' + b.cmd.name + '의 군대가 맞붙었다.', 'war'); }
}
function meleeStep(a, dt) {
  const b = S.armies.find(x => x.id === a.foe);
  if (!b || b.state !== 'melee' || b.foe !== a.id) { a.state = a.prev || 'return'; return; }
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  a.hdx = dx / d; a.hdy = dy / d;
  if (d > 1.3) { const nx = a.x + dx / d * 0.6 * dt, ny = a.y + dy / d * 0.6 * dt; if (walkAt(nx, ny)) { a.x = nx; a.y = ny; } }
  if (a.id > b.id) return;
  a.sT += dt; if (a.sT < 0.8) return; a.sT -= 0.8; a.mr++;
  const tac = (x, y) => { const st = x.cmd.style; let m = 1; if (x.first && x.mr === 1) m *= 2.2; if (st === 'charge' && x.mr === 1) m *= 1.6; if (st === 'maneuver' && x.mr <= 2) m *= 1.35; if (st === 'archery' && x.mr <= 2) m *= 1.3; if (y.cmd.style === 'defensive') m *= y.cmd.style === 'defensive' && st === 'charge' ? 0.6 : 0.78; return m; };
  b.mr = a.mr;
  const ta = cellTerr(a.x, a.y), tb = cellTerr(b.x, b.y);
  const terr = (x, me, foe) => { let m = 1 + clamp((me.e - foe.e) * 2.5, -0.3, 0.35); if (me.river && !foe.river) m *= 0.75; if (me.forest > 0.6 && (x.cmd.style === 'ambush' || x.cmd.style === 'defensive')) m *= 1.12; const cav = (x.hcav || 0) + (x.lcav || 0); m *= 1 - 0.45 * cav * clamp((me.e - 0.45) * 3, 0, 1); return m; };
  const tma = terr(a, ta, tb), tmb = terr(b, tb, ta); a.tm = tma; b.tm = tmb;
  const pa = a.size * armyPow(a) * tac(a, b) * tma, pb = b.size * armyPow(b) * tac(b, a) * tmb, tot = a.size + b.size;
  const ca = Math.min(a.size, tot * 0.07 * pb / (pa + pb) * (0.75 + rnd() * 0.5)), cb = Math.min(b.size, tot * 0.07 * pa / (pa + pb) * (0.75 + rnd() * 0.5));
  const ca2 = ca * vetDef(a) * equipDef(a), cb2 = cb * vetDef(b) * equipDef(b); a.eq = Math.max(30, (a.eq || 100) - 1.2); b.eq = Math.max(30, (b.eq || 100) - 1.2);
  a.size -= ca2; b.size -= cb2; a.morale -= (ca / Math.max(1, a.size) * 70 + 1) * (gt(a.cmd, 'beloved') ? 0.7 : 1); b.morale -= (cb / Math.max(1, b.size) * 70 + 1) * (gt(b.cmd, 'beloved') ? 0.7 : 1);
  addXp(a, 2); addXp(b, 2);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; fxClash(mx, my, 6, 0); sfx('clash', mx, my); if (a.arc + b.arc > 0.4) sfx('arrow', mx, my);
  S.fx.push({ t: 'dmg', x: a.x, y: a.y - 0.8, age: 0, life: 1, v: Math.round(ca) }); S.fx.push({ t: 'dmg', x: b.x, y: b.y - 0.8, age: 0, life: 1, v: Math.round(cb) });
  fxArrows(a, b, Math.round(a.arc * 8)); fxArrows(b, a, Math.round(b.arc * 8));
  if (a.cmd.style === 'archery' && a.mr <= 2) fxArrows(a, b, 8); if (b.cmd.style === 'archery' && b.mr <= 2) fxArrows(b, a, 8);
  for (const [x, y] of [[a, b], [b, a]]) if (x.cmd.style === 'maneuver' && x.mr >= 3 && x.size * armyPow(x) < y.size * armyPow(y) * 0.6 && x.size >= 3) { x.state = 'return'; y.state = y.prev === 'return' ? 'return' : (y.prev || 'return'); const XF = S.facs.get(x.fid); log((XF ? XF.base + '의 ' : '') + x.cmd.title + ' ' + x.cmd.name + '이(가) 불리함을 보고 기동전으로 빠져나갔다.', 'war'); addXp(x, 10); return; }
  const done = a.mr >= 6 || a.morale < (gt(a.cmd, 'coward') ? 40 : 25) || b.morale < (gt(b.cmd, 'coward') ? 40 : 25) || a.size < 2 || b.size < 2;
  if (!done) return;
  const sa = a.size * clamp(a.morale, 1, 100), sb = b.size * clamp(b.morale, 1, 100);
  const win = sa >= sb ? a : b, lose = win === a ? b : a;
  win.state = win.prev === 'return' ? 'return' : (win.prev || 'return'); lose.state = 'return'; lose.morale -= 10;
  win.cmd.wins = (win.cmd.wins || 0) + 1; lose.cmd.losses = (lose.cmd.losses || 0) + 1;
  addXp(win, 25 + lose.size * 0.2); addXp(lose, 8);
  const lfr = 1 - lose.size / Math.max(1, lose.ms0 || lose.size), ambushed = win.first;
  if (lose.size < 1) { lose.state = 'dead'; if (rnd() < (lose.cmd.king ? 0.5 : 0.7)) killGeneral(lose, '들판 싸움 (군이 괴멸)'); }
  else if (deathRoll(lose, 0.1, lfr, (ambushed ? 0.22 : 0) + (lose.morale < 15 ? 0.1 : 0))) killGeneral(lose, ambushed ? '매복에 걸려' : '들판 싸움');
  if (win.size >= 1 && rnd() < (win.cmd.king ? 0.008 : 0.02)) killGeneral(win, '이긴 싸움에서 날아든 화살에 맞아');
  const W0 = S.facs.get(win.fid), L0 = S.facs.get(lose.fid);
  if (W0 && L0) {
    const near = nearestSet(mx, my, 30); const place = near ? setName(near).replace(/ (움|촌|읍|도성|산성|전초|막부)$/, '') : '들판';
    const how = (win.tm || 1) > 1.15 ? (cellTerr(win.x, win.y).e > 0.42 ? ' 높은 산세를 차지하고 내려치며' : ' 지형을 살려') : ((lose.tm || 1) < 0.85 ? ' 강을 건너던 적을 쳐서' : '');
    const msg = W0.base + '의 ' + win.cmd.title + ' ' + win.cmd.name + '이(가)' + how + ' ' + place + ' 들판에서 ' + L0.base + '의 ' + lose.cmd.title + ' ' + lose.cmd.name + '을(를) 무찔렀다. (' + Math.round(win.size) + ' 대 ' + Math.round(lose.size) + ')';
    log(msg, 'war'); const big = (a.size0 || a.size) + (b.size0 || b.size); if (big >= 40) { deed(W0, place + ' 전투 승리'); deed(L0, place + ' 전투 패배'); if (W0.king) W0.king.wins = (W0.king.wins || 0) + 1; } if (big >= 40) news('war', place + ' 전투, ' + W0.base + ' 승리', msg + ' ' + L0.base + '의 군대는 패하여 물러났다.', mx, my);
  }
}

