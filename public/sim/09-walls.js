'use strict';
// 한반도 월드박스 시뮬레이션 — 장성 (축성·공성)
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- great walls ----------
const WALL_HP = 220, SEG_LEN = 8, WALL_CELL_COST = 45, WALL_UPKEEP = 0.4;
// g(고을 격자)를 주면 가까운 칸의 고을만 본다. 성벽 한 줄(칸 수백 개)마다 모든 고을(800곳 넘게)을 훑던 것이 배속 때 끊김의 한 원인이었다
const NEAR_TMP = [];
function nearSet(i, g) { const x = i % W + 0.5, y = ((i / W) | 0) + 0.5;
  if (g) { for (const j of gridNear(g, x, y, 1.6, NEAR_TMP)) { const s = g.arr[j]; if (Math.abs(s.x - x) < 1.6 && Math.abs(s.y - y) < 1.6) return true; } return false; }
  for (const s of S.sets.values()) if (Math.abs(s.x - x) < 1.6 && Math.abs(s.y - y) < 1.6) return true; return false; }
function lineCells(x0, y0, x1, y1) {
  const out = []; const L = Math.hypot(x1 - x0, y1 - y0); const n = Math.max(1, Math.ceil(L / 0.3)); let pc = -1, px = 0, py = 0;
  for (let k = 0; k <= n; k++) {
    const x = Math.floor(x0 + (x1 - x0) * k / n), y = Math.floor(y0 + (y1 - y0) * k / n); if (!inb(x, y)) continue;
    const c = y * W + x; if (c === pc) continue;
    if (pc >= 0 && x !== px && y !== py) { const a = py * W + x, b = y * W + px; out.push(T.walk[a] ? a : b); }
    out.push(c); pc = c; px = x; py = y;
  }
  return out;
}
function wallName(f, len, x, y) {
  let nm;
  if (len >= 70) nm = f.base + ' 천리장성'; else if (len >= 28) nm = f.base + ' 장성';
  else { let bn = null, bd = 1e9; for (const g of gaz()) { const d = Math.hypot(g[1] - x, g[2] - y); if (d < bd) { bd = d; bn = g[0]; } } nm = (bn || f.base) + ' 관문성'; }
  let out = nm, k = 2; while ([...S.walls.values()].some(g => g.name === out)) out = nm + ' ' + (k++);
  return out;
}
function createWall(f, cells, o) {
  o = o || {}; const seen = new Set();
  cells = cells.filter(i => { if (seen.has(i) || S.wallG[i] >= 0) return false; seen.add(i); return true; });
  if (cells.length < (o.min || 4)) return null;
  const gid = ++S.widc; const mid = cells[cells.length >> 1];
  const g = { id: gid, fid: f.id, cells, segs: [], born: S.year, cx: mid % W + 0.5, cy: ((mid / W) | 0) + 0.5, name: '', done: !!o.instant, capT: -9, brT: -9 };
  g.name = wallName(f, cells.length, g.cx, g.cy);
  for (let k = 0; k < cells.length; k += SEG_LEN) {
    const sid = ++S.sgidc; const sg = { id: sid, gid, fid: f.id, i0: k, i1: Math.min(cells.length, k + SEG_LEN), gar: o.instant ? 4 : 0 };
    S.segs.set(sid, sg); g.segs.push(sid);
    for (let q = sg.i0; q < sg.i1; q++) { const i = cells[q]; S.wallG[i] = gid; S.wallSeg[i] = sid; S.wallHp[i] = o.instant ? WALL_HP : -1; }
  }
  const c = cells.length / 2; g.order = cells.map((_, k) => k).sort((a, b) => Math.abs(a - c) - Math.abs(b - c));
  S.walls.set(gid, g); S.wallVer++; return g;
}
function dismantleSeg(sg) {
  const g = S.walls.get(sg.gid);
  if (g) for (let q = sg.i0; q < sg.i1; q++) { const i = g.cells[q]; if (S.wallSeg[i] === sg.id) { S.wallG[i] = -1; S.wallSeg[i] = -1; S.wallHp[i] = 0; } }
  S.segs.delete(sg.id);
  if (g) { g.segs = g.segs.filter(x => x !== sg.id); if (!g.segs.length) S.walls.delete(g.id); }
  S.wallVer++;
}
function captureSeg(sg, nf, how) {
  const g = S.walls.get(sg.gid); if (!g) return; const old = S.facs.get(sg.fid);
  const pr = 0.6 + ({ clan: 0.2, junta: 0.15, despot: 0.05, civil: -0.15 }[nf.gov] || 0) + (nf.rank >= 2 ? 0.1 : -0.2);
  const reuse = rnd() < pr; const len = sg.i1 - sg.i0;
  if (reuse) { sg.fid = nf.id; sg.gar = Math.max(sg.gar, 2); S.wallVer++; }
  else { dismantleSeg(sg); if (nf.rank === 3) nf.treasury += len * 3; }
  if (S.year - g.capT >= 2) {
    g.capT = S.year;
    const msg = nf.base + ' ' + RANKS[nf.rank] + '이(가) ' + (old ? old.base + '의 ' : '버려진 ') + g.name + ' 일부를 ' + (how === 'army' ? '돌파해 ' : '') + '차지하고, ' + (reuse ? '성벽을 그대로 고쳐 쓰기로 했다.' : '성벽을 허물어 돌을 거두었다.');
    log(msg, 'war');
    if (g.cells.length >= 20 || nf.rank >= 2) news('wall', g.name + (reuse ? ' 일부, ' + nf.base + '의 손에' : ' 일부 해체'), msg, g.cx, g.cy);
  }
}
function enemyNear(i, fid) { const x = i % W + 0.5, y = ((i / W) | 0) + 0.5; for (const a of S.armies) if (a.fid !== fid && Math.abs(a.x - x) < 4 && Math.abs(a.y - y) < 4) return true; return false; }
function planWall(f, sets) {
  const mineG = [...S.walls.values()].filter(g => g.fid === f.id);
  if (mineG.length >= 1 + Math.floor(f.n / 8) || mineG.some(g => !g.done)) return;
  if (f.pop < 300 || f.loyalty < 45 && f.rank === 3) return;
  const enemies = new Set([...Object.keys(f.war), ...Object.keys(f.hostile)].map(Number));
  // 가장 가까운 적 고을 짝 찾기: 모든 고을 쌍 대신 격자로 60칸 안의 고을만 본다 (고르는 짝과 순서는 예전과 같다)
  let pair = null, bd = 60; const gw = setGrid(60), allW = gw.arr, nearW = [];
  for (const a of sets) { if (a.outpost) continue; for (const j of gridNear(gw, a.x, a.y, 60, nearW)) { const b = allW[j]; if (b.fid === f.id || b.comp !== a.comp) continue; if (enemies.size && !enemies.has(b.fid)) continue; const d = dist(a, b); if (d < bd) { bd = d; pair = [a, b]; } } }
  if (!pair) return;
  const [A, B] = pair; const dx = (B.x - A.x) / bd, dy = (B.y - A.y) / bd;
  for (let t = 0; t < bd; t += 0.5) { const i = Math.floor(A.y + dy * t) * W + Math.floor(A.x + dx * t); if (S.wallG[i] >= 0) { const sg = S.segs.get(S.wallSeg[i]); if (sg && sg.fid === f.id) return; } }
  let last = 1.5;
  for (let t = 1.5; t < bd; t += 0.5) { const i = Math.floor(A.y + dy * t) * W + Math.floor(A.x + dx * t); if (!T.walk[i]) continue; const o = S.owner[i]; if (o !== f.id && o !== -1) break; last = t; }
  const t0 = Math.max(2.5, last - 1.5); const Px = A.x + dx * t0, Py = A.y + dy * t0;
  const long = f.rank === 3 && rnd() < ((f.gov === 'clan' || (f.pol && f.pol.stance === 0)) ? 0.6 : 0.35);
  const maxHalf = long ? 120 : 7 + rnd() * (f.rank === 3 ? 12 : 5);
  let coast = 0;
  const ends = [1, -1].map(sgn => {
    let ex = Px, ey = Py;
    for (let s = 0.5; s <= maxHalf; s += 0.5) {
      const x = Px - dy * s * sgn, y = Py + dx * s * sgn, cx = Math.floor(x), cy = Math.floor(y);
      if (!inb(cx, cy)) break; const i = cy * W + cx;
      if (!T.walk[i]) { coast++; break; }
      const o = S.owner[i]; if (o !== f.id && o !== -1) break;
      ex = x; ey = y; if (S.wallG[i] >= 0) break;
    }
    return [ex, ey];
  });
  const g8 = setGrid(8); const cells = lineCells(ends[1][0], ends[1][1], ends[0][0], ends[0][1]).filter(i => T.walk[i] && S.wallG[i] < 0 && !nearSet(i, g8));
  if (cells.length < 5) { if (f.rank === 3) f.treasury -= 10; return; }
  const g = createWall(f, cells, {}); if (!g) return;
  f.treasury -= f.rank === 3 ? 250 : 120;
  const foe = S.facs.get(B.fid);
  const msg = f.base + ' ' + RANKS[f.rank] + '이(가) ' + (foe ? foe.base + '에 맞서 ' : '') + '길이 ' + cells.length + '칸(약 ' + cells.length * 12 + '리)의 ' + g.name + '을(를) 쌓기 시작했다. 칸마다 ' + WALL_CELL_COST + '냥 이상(산지는 더)과 백성의 부역이 들고, 봄여름에만 쌓는다.' + (coast >= 2 ? ' 바다에서 바다까지 땅을 가로지른다.' : (cells.length < 22 ? ' 적이 넘어오는 길목만 막는다.' : ''));
  log(msg, 'build');
  if (f.rank === 3 || cells.length >= 20) news('wall', g.name + ' 축성 시작', msg, g.cx, g.cy);
  deed(f, g.name + ' 축성 시작');
}
function godWall(x0, y0, x1, y1) {
  const i0 = nearestWalk(x0, y0); if (i0 < 0) return { err: '뭍에서 끌기 시작하세요.' };
  let fid = S.owner[i0];
  if (fid < 0) { let bd = 22; for (const s of S.sets.values()) { const d = Math.hypot(s.x - x0, s.y - y0); if (d < bd && s.comp === T.comp[i0]) { bd = d; fid = s.fid; } } }
  const f = S.facs.get(fid); if (!f) return { err: '나라의 영토 안이나 가까이에서 끌기 시작하세요.' };
  const cells = lineCells(x0, y0, x1, y1).filter(i => T.walk[i] && S.wallG[i] < 0 && !nearSet(i));
  const g = createWall(f, cells, { instant: true, min: 3 }); if (!g) return { err: '성벽이 너무 짧습니다.' };
  const msg = '신의 손이 ' + f.base + ' ' + RANKS[f.rank] + '에 길이 ' + g.cells.length + '칸(약 ' + g.cells.length * 12 + '리)의 ' + g.name + '을(를) 하룻밤 새 세웠다.';
  log(msg, 'epic'); news('wall', g.name + ', 하룻밤에 솟다', msg, g.cx, g.cy);
  return { g, f };
}
function godDismantle(kind, id) {
  if (kind === 'seg') { const sg = S.segs.get(id); if (!sg) return; const g = S.walls.get(sg.gid); dismantleSeg(sg); if (g) log('신의 뜻으로 ' + g.name + ' 한 구간이 허물어졌다.', 'bad'); }
  else { const g = S.walls.get(id); if (!g) return; for (const sid of [...g.segs]) { const sg = S.segs.get(sid); if (sg) dismantleSeg(sg); } log('신의 뜻으로 ' + g.name + '이(가) 모두 허물어졌다.', 'bad'); news('wall', g.name + ' 붕괴', '하늘이 노하여 ' + g.name + '이(가) 하룻밤 새 무너져 내렸다.', g.cx, g.cy); }
}
function breachRound(a, i) {
  const sg = S.segs.get(S.wallSeg[i]); const g = sg && S.walls.get(sg.gid);
  const dmg = a.size * 0.55 * a.cmd.skill * (a.kind === 'raid' ? 0.8 : 1) * (1 + 0.3 * a.cav) * (gt(a.cmd, 'siege') ? 1.5 : 1);
  S.wallHp[i] -= dmg;
  const gar = sg ? sg.gar : 0;
  a.size = Math.max(0, a.size - (0.4 + gar * 0.12));
  if (sg) sg.gar = Math.max(0, sg.gar - a.size * 0.015 * (1 + a.arc * 2));
  a.morale -= 1 - (a.cmd.skill - 1) * 2;
  const wp = { x: i % W + 0.5, y: ((i / W) | 0) + 0.5 };
  if (gar > 0.5) fxArrows(wp, a, 2 + Math.round(gar / 2)); fxArrows(a, wp, 2);
  if (S.wallHp[i] <= 0) {
    S.wallHp[i] = 0; S.wallVer++; S.fx.push({ t: 'flash', x: wp.x, y: wp.y, age: 0, life: 0.9, win: true }); sfx('crash', wp.x, wp.y);
    const F = S.facs.get(a.fid);
    if (g && F && S.year - g.brT >= 1) { g.brT = S.year; log(F.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '이(가) ' + g.name + '을(를) 무너뜨리고 넘어섰다.', 'war'); if (g.cells.length >= 20) news('wall', g.name + ' 돌파', F.base + '의 ' + a.cmd.title + ' ' + a.cmd.name + '이(가) ' + g.name + '에 구멍을 뚫었다.', wp.x, wp.y); }
    addXp(a, 10);
    if (sg && F && sg.gar < 1 && sg.fid !== a.fid) captureSeg(sg, F, 'army');
    a.state = a.prev || 'march';
  }
  if (a.size < 1) a.state = 'dead';
}
function wallStep() {
  if (!S.walls.size) return;
  for (const sg of [...S.segs.values()]) {
    const g = S.walls.get(sg.gid); if (!g) { S.segs.delete(sg.id); continue; }
    if (sg.fid !== -1 && !S.facs.has(sg.fid)) sg.fid = -1;
    const cnt = new Map(); let built = 0;
    for (let q = sg.i0; q < sg.i1; q++) { const i = g.cells[q]; if (S.wallSeg[i] !== sg.id || S.wallHp[i] < 0) continue; built++; const o = S.owner[i]; if (o >= 0) cnt.set(o, (cnt.get(o) || 0) + 1); }
    if (built) { let bo = -1, bc = 0; for (const [o, c] of cnt) if (c > bc) { bc = c; bo = o; } if (bo >= 0 && bo !== sg.fid && bc >= built * 0.5) { const nf = S.facs.get(bo); if (nf) { captureSeg(sg, nf, 'land'); if (!S.segs.has(sg.id)) continue; } } }
    const f = S.facs.get(sg.fid);
    if (f) {
      let nb = 0; for (let q = sg.i0; q < sg.i1; q++) { const i = g.cells[q]; if (S.wallSeg[i] === sg.id && S.wallHp[i] > 0) nb++; }
      const up = nb * WALL_UPKEEP;
      if ((f.treasury || 0) >= up) f.treasury -= up;
      else {
        f.treasury = 0; sg.gar *= 0.75;
        for (let q = sg.i0; q < sg.i1; q++) { const i = g.cells[q]; if (S.wallSeg[i] === sg.id && S.wallHp[i] > 0) { S.wallHp[i] = Math.max(0, S.wallHp[i] - 10); if (S.wallHp[i] === 0) S.wallVer++; } }
        if (f.rank === 3) loyHit(f, 0.3);
        if (S.year - (f.wallDebtT || -9) >= 3) { f.wallDebtT = S.year; log(f.base + ' ' + RANKS[f.rank] + '이(가) 장성 유지비를 대지 못해 수비병이 흩어지고 성벽이 허물어져 간다.', 'bad'); if (f.rank >= 2) news('wall', f.base + ', 장성 유지비 바닥', '쌓아 올린 성벽이 나라 곳간을 비웠다. 돌보지 못한 성벽이 무너지고 백성의 원성이 높다.', g.cx, g.cy); }
        continue;
      }
      const cap = 5 + (sg.i1 - sg.i0) * 1.2;
      if (sg.gar < cap) { sg.gar = Math.min(cap, sg.gar + 1.5); if (f.rank === 3) f.treasury = Math.max(0, f.treasury - 0.4); }
      let rep = 1;
      for (let q = sg.i0; q < sg.i1; q++) {
        const i = g.cells[q]; if (S.wallSeg[i] !== sg.id) continue; const hp = S.wallHp[i]; if (hp < 0 || hp >= WALL_HP) continue;
        if (hp === 0) { if (rep > 0 && !enemyNear(i, sg.fid) && f.treasury >= 20) { S.wallHp[i] = WALL_HP * 0.4; rep--; f.treasury -= 20; S.wallVer++; } }
        else if (f.treasury >= 2) { S.wallHp[i] = Math.min(WALL_HP, hp + 20); f.treasury -= 2; }
      }
    } else {
      sg.gar = 0;
      for (let q = sg.i0; q < sg.i1; q++) { const i = g.cells[q]; if (S.wallSeg[i] === sg.id && S.wallHp[i] > 0) { S.wallHp[i] = Math.max(0, S.wallHp[i] - 4); if (S.wallHp[i] === 0) S.wallVer++; } }
    }
  }
  const quota = new Map(); const buildSeason = S.season <= 1;
  for (const g of [...S.walls.values()]) {
    if (g.done || !buildSeason) continue;
    for (const k of g.order) {
      const i = g.cells[k]; if (S.wallG[i] !== g.id || S.wallHp[i] !== -1) continue;
      const sg = S.segs.get(S.wallSeg[i]); if (!sg) continue; const f = S.facs.get(sg.fid); if (!f) continue;
      const q = quota.has(f.id) ? quota.get(f.id) : (f.rank === 3 ? 1 : (rnd() < 0.5 ? 1 : 0)); if (q <= 0) continue;
      const terrainX = 1 + clamp((T.elev[i] - 0.35) * 3, 0, 1.5); const cost = WALL_CELL_COST * terrainX * (ft(f, 'build') ? 0.7 : 1);
      if (Object.keys(f.war).length && rnd() < 0.6) { quota.set(f.id, 0); continue; }
      if ((f.treasury || 0) < cost) { quota.set(f.id, 0); continue; } f.treasury -= cost;
      S.wallHp[i] = WALL_HP; quota.set(f.id, q - 1); S.wallVer++;
      { let ns = null, nd = 1e9; const wx = i % W + 0.5, wy = ((i / W) | 0) + 0.5; for (const o of setsOf(f)) if (!o.castle) { const d = Math.hypot(o.x - wx, o.y - wy); if (d < nd) { nd = d; ns = o; } } if (ns) ns.pop = Math.max(1, ns.pop - 0.7 * terrainX); }
      if (f.rank === 3) loyHit(f, 0.6);
    }
    if (g.cells.every(i => S.wallG[i] !== g.id || S.wallHp[i] !== -1)) {
      g.done = true; const f = S.facs.get(g.fid);
      log(g.name + '이(가) 완공되었다.', 'build');
      if (g.cells.length >= 28) news('wall', g.name + ' 완공', (f ? f.base + '이(가) ' : '') + (S.year - g.born) + '년에 걸쳐 쌓은 길이 약 ' + g.cells.length * 12 + '리의 ' + g.name + '이(가) 마침내 완성되었다.', g.cx, g.cy);
    }
  }
}

