'use strict';
// 한반도 월드박스 시뮬레이션 — 육상 길찾기 (흐름장)
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- pathfinding (flow fields, avoids sea and enemy walls) ----------
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
const NBX = new Int8Array([1, -1, 0, 0, 1, 1, -1, -1]), NBY = new Int8Array([0, 0, 1, -1, 1, -1, 1, -1]), NBC = new Float32Array([1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414]);
const NBD = NB.map(n => n[2]); // NB의 거리값 (배열 풀어 쓰기보다 빠르다. NBC와 달리 64비트라 값이 NB와 똑같다)
const FF = { cache: new Map(), budget: 4, pool: [], ext: false };
const HP_I = new Int32Array(W * H * 8 + 16), HP_D = new Float32Array(W * H * 8 + 16);function wallBlock(i, fid) {
  if (fid === -2 || !S.wallG || S.wallG[i] < 0 || S.wallHp[i] <= 0) return false;
  const sg = S.segs.get(S.wallSeg[i]); return !sg || sg.fid !== fid;
}
function enterCost(i, fid) { return (T.cdist[i] <= 1 ? 1.5 : 0) + (wallBlock(i, fid) ? 25 : 0); }
function canStep(x, y, nx, ny, fid) {
  if (!inb(x, y) || !inb(nx, ny) || !T.walk[y * W + x] || !T.walk[ny * W + nx]) return false;
  if (nx !== x && ny !== y) { const a = y * W + nx, b = ny * W + x; if (!T.walk[a] || !T.walk[b] || wallBlock(a, fid) || wallBlock(b, fid)) return false; }
  return true;
}
function nearestWalk(x, y) {
  const cx = Math.floor(x), cy = Math.floor(y);
  if (inb(cx, cy) && T.walk[cy * W + cx]) return cy * W + cx;
  let best = -1, bd = 1e9;
  for (let r = 1; r <= 8 && best < 0; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny) || !T.walk[ny * W + nx]) continue;
    const d = Math.hypot(nx + 0.5 - x, ny + 0.5 - y); if (d < bd) { bd = d; best = ny * W + nx; }
  }
  return best;
}
// 육지 길찾기는 목표에서 비용 125 안쪽만 훑는다. 한 걸음 비용이 1 이상이니 목표 둘레 126칸 창 밖으로는 나가지 않는다.
// 그래서 지도 전체 크기 대신 그 창(253×253)만 저장한다: 지도가 넓어도 한 장 크기와 채우는 시간이 그대로다.
const FF_R = 126, FF_W = FF_R * 2 + 1;
function fval(F, j) { const x = j % W - F.x0, y = ((j / W) | 0) - F.y0; return (x >= 0 && y >= 0 && x < FF_W && y < FF_W) ? F.D[y * FF_W + x] : 1e9; }
// ci(길을 묻는 부대의 칸)가 주어지면 그 칸을 꺼낸 뒤 조금 더 훑고 멈춘다. 멈춘 시점까지 꺼낸 칸만 확정값으로 남기고
// 나머지는 비워 둔다(lim). 다른 부대가 더 먼 곳에서 물으면 그때 범위를 넓혀 다시 잰다. 부대는 늘 지금 칸보다 가까운 칸으로 가므로 길은 예전과 같다.
function computeField(ti, fid, ci, minLim) {
  const D = (FF.pool.pop() || new Float32Array(FF_W * FF_W)).fill(1e9); let n = 0;
  const x0 = ti % W - FF_R, y0 = ((ti / W) | 0) - FF_R;
  D[FF_R * FF_W + FF_R] = 0;
  const push = (i, d) => { let k = n++; while (k > 0) { const p = (k - 1) >> 1; if (HP_D[p] <= d) break; HP_D[k] = HP_D[p]; HP_I[k] = HP_I[p]; k = p; } HP_D[k] = d; HP_I[k] = i; };
  const pop = () => { const ri = HP_I[0]; n--; const ld = HP_D[n], li = HP_I[n]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n) break; if (c + 1 < n && HP_D[c + 1] < HP_D[c]) c++; if (HP_D[c] >= ld) break; HP_D[k] = HP_D[c]; HP_I[k] = HP_I[c]; k = c; } HP_D[k] = ld; HP_I[k] = li; return ri; };
  push(ti, 0); const hasW = S.walls && S.walls.size > 0;
  const WK = T.walk, CD = T.cdist, EL = T.elev, RV = T.river, WG = S.wallG, WHP = S.wallHp;
  let stopAt = 125;
  while (n > 0) {
    const d = HP_D[0]; if (d > stopAt) break; const i = pop();
    const x = i % W, y = (i / W) | 0, lx = x - x0, ly = y - y0; if (d > D[ly * FF_W + lx]) continue;
    if (i === ci) stopAt = Math.min(125, Math.max(d + 2, minLim || 0));
    const e = EL[i]; const ec = (CD[i] <= 1 ? 1.5 : 0) + (e > 0.5 ? (e - 0.5) * 8 : 0) + (RV[i] ? 0.8 : 0) + (hasW && WG[i] >= 0 && WHP[i] > 0 ? 25 : 0);
    for (let q = 0; q < 8; q++) {
      const dx = NBX[q], dy = NBY[q], jx = x + dx, jy = y + dy; if (jx < 0 || jy < 0 || jx >= W || jy >= H) continue;
      const jlx = lx + dx, jly = ly + dy; if (jlx < 0 || jly < 0 || jlx >= FF_W || jly >= FF_W) continue;
      const j = jy * W + jx; if (!WK[j]) continue; if (dx && dy && (!WK[y * W + jx] || !WK[jy * W + x])) continue;
      const lj = jly * FF_W + jlx, nd = d + NBC[q] + ec; if (nd < D[lj]) { D[lj] = nd; push(j, nd); }
    }
  }
  // 멈춘 뒤 확정되지 않은 칸(lim보다 먼 칸)은 비워서, 반쯤 잰 값이 길잡이로 쓰이지 않게 한다
  const lim = stopAt; if (n > 0 && lim < 125) for (let k = 0; k < D.length; k++) if (D[k] > lim && D[k] < 1e9) D[k] = 1e9;
  return { x0, y0, D, lim, full: lim >= 125 };
}
function flowField(ti, fid, ci) {
  const key = ti;
  const e = FF.cache.get(key);
  const covers = e && (e.D.full || fval(e.D, ci) < 1e8);
  if (covers && (e.ver === S.wallVer || FF.budget <= 0 || S.clock - e.t < 12)) return e.D;
  if (FF.budget <= 0) return null;
  FF.budget--;
  const minLim = e && e.ver === S.wallVer ? e.D.lim : 0;
  if (e) { FF.cache.delete(key); FF.pool.push(e.D.D); }
  const D = computeField(ti, fid, ci, minLim); FF.cache.set(key, { D, ver: S.wallVer, t: S.clock });
  if (FF.cache.size > 90) { const k0 = FF.cache.keys().next().value; FF.pool.push(FF.cache.get(k0).D.D); FF.cache.delete(k0); if (FF.pool.length > 6) FF.pool.length = 6; }
  return D;
}
function cellMoveOK(c0, c, fid) {
  if (c === c0) return true;
  if (!T.walk[c] || wallBlock(c, fid)) return false;
  return canStep(c0 % W, (c0 / W) | 0, c % W, (c / W) | 0, fid) || Math.abs(c % W - c0 % W) > 1 || Math.abs(((c / W) | 0) - ((c0 / W) | 0)) > 1;
}
function clearLine(a, j) {
  const tx = j % W + 0.5, ty = ((j / W) | 0) + 0.5; const L = Math.hypot(tx - a.x, ty - a.y); const n = Math.ceil(L / 0.3);
  let prev = Math.floor(a.y) * W + Math.floor(a.x);
  for (let k = 1; k <= n; k++) { const x = a.x + (tx - a.x) * k / n, y = a.y + (ty - a.y) * k / n; const c = Math.floor(y) * W + Math.floor(x); if (c === prev) continue; if (!cellMoveOK(prev, c, a.fid)) return false; prev = c; }
  return true;
}
function moveTo(a, x, y, v) {
  const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy); if (d < 1e-6) return true;
  const s = Math.min(v, d); const nx = a.x + dx / d * s, ny = a.y + dy / d * s;
  const c0 = Math.floor(a.y) * W + Math.floor(a.x), c = Math.floor(ny) * W + Math.floor(nx);
  if (!cellMoveOK(c0, c, a.fid)) return false;
  a.hdx += (dx / d - a.hdx) * 0.25; a.hdy += (dy / d - a.hdy) * 0.25; const hl = Math.hypot(a.hdx, a.hdy) || 1; a.hdx /= hl; a.hdy /= hl;
  a.x = nx; a.y = ny; a.stuck = 0; return true;
}
function armyGo(a, tx, ty, spd) {
  let ci = Math.floor(a.y) * W + Math.floor(a.x);
  if (!inb(Math.floor(a.x), Math.floor(a.y)) || !T.walk[ci]) { const j = nearestWalk(a.x, a.y); if (j < 0) return false; a.x = j % W + 0.5; a.y = ((j / W) | 0) + 0.5; ci = j; }
  const ti = nearestWalk(tx, ty); if (ti < 0) return false;
  const gx = walkAt(tx, ty) ? tx : ti % W + 0.5, gy = walkAt(tx, ty) ? ty : ((ti / W) | 0) + 0.5;
  if (ci === ti) { if (!moveTo(a, gx, gy, spd)) a.stuck++; return true; }
  const F = flowField(ti, a.fid, ci); if (!F) { stepToward(a, gx, gy, spd); return true; } if (!(fval(F, ci) < 1e8)) { if (T.comp[ci] === T.comp[ti]) { stepToward(a, gx, gy, spd); return true; } return false; }
  const chain = []; let cur = ci;
  for (let k = 0; k < 5 && cur !== ti; k++) {
    const x = cur % W, y = (cur / W) | 0; let best = -1, bv = Infinity;
    for (let q = 0; q < 8; q++) { const dx = NBX[q], dy = NBY[q], c = NBD[q]; const nx = x + dx, ny = y + dy; if (!canStep(x, y, nx, ny, a.fid)) continue; const j = ny * W + nx; const v = fval(F, j) + c + enterCost(j, a.fid); if (v < bv) { bv = v; best = j; } }
    if (best < 0) break;
    if (wallBlock(best, a.fid)) { if (k === 0) { a.prev = a.state; a.state = 'breach'; a.bc = best; a.sT = 0; return true; } break; }
    chain.push(best); cur = best;
  }
  if (!chain.length) return false;
  let aim = chain[0];
  for (let k = chain.length - 1; k > 0; k--) if (clearLine(a, chain[k])) { aim = chain[k]; break; }
  let ax = aim % W + 0.5, ay = ((aim / W) | 0) + 0.5; if (aim === ti) { ax = gx; ay = gy; }
  if (!moveTo(a, ax, ay, spd) && !moveTo(a, chain[0] % W + 0.5, ((chain[0] / W) | 0) + 0.5, spd)) a.stuck++;
  return true;
}

