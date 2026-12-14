'use strict';
// 한반도 월드박스 시뮬레이션 — 철 진행·한 걸음·밖으로 내보내기 (Sim)
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- main step ----------
const ABSURD_JOB = ['농부', '어부', '대장장이', '엿장수', '나무꾼', '사냥꾼', '서당 훈장', '주막 주인', '소금 장수', '옹기장이', '머슴', '선비', '무당', '뱃사공', '떡장수'];
const ABSURD = [
  '감나무에서 홍시를 따다가 떨어져 죽었다.', '인절미를 급히 먹다 목이 막혀 죽었다.', '술에 취해 우물에 비친 달을 건지려다 빠져 죽었다.', '장날 소싸움 구경에 너무 바짝 다가갔다가 소에 받혀 죽었다.',
  '지붕 위에서 박을 따다 미끄러져 죽었다.', '자기가 파 놓은 멧돼지 함정에 자기가 빠져 죽었다.', '호랑이를 잡겠다고 큰소리치고 산에 갔다가 멧돼지에게 쫓겨 절벽에서 떨어졌다.',
  '씨름에서 이긴 기쁨에 펄쩍 뛰다 대들보에 머리를 박고 죽었다.', '도깨비 방망이를 찾겠다며 한겨울 밤새 산을 헤매다 얼어 죽었다.', '복어를 손질도 않고 끓여 먹었다가 죽었다.',
  '벼락 맞은 대추나무를 구하겠다며 폭풍우 속에 나무에 올랐다가 정말로 벼락을 맞았다.', '엿장수 가위 소리에 놀라 뒷걸음질치다 개울에 빠져 죽었다.', '그네를 너무 높이 뛰다 담장 너머로 날아가 버렸다.',
  '제삿밥을 몰래 먹다 들켜 도망치다 논두렁에서 굴러 죽었다.', '닭싸움 구경에 정신이 팔려 달려오는 수레를 못 보았다.', '겨울잠 자는 곰을 깨워 보겠다며 굴에 들어갔다가 나오지 못했다.',
  '얼음판 위에서 팽이를 치다 얼음이 깨져 빠졌다.', '이웃과 누가 더 매운 고추를 먹나 내기를 하다 숨이 넘어갔다.', '연을 날리다 연줄에 감겨 언덕에서 굴러떨어졌다.',
  '꿀을 훔치려다 벌떼에 쫓겨 연못에 뛰어들었는데 헤엄을 칠 줄 몰랐다.', '장승에게 절을 하다 넘어진 장승에 깔렸다.', '잔칫집에서 국수를 스무 그릇째 먹다 쓰러졌다.'
];
const ABSURD_KING = ['수라상의 인절미를 급히 드시다 목이 막혀 승하했다.', '토끼 사냥에서 토끼를 쫓다 말에서 떨어져 승하했다.', '대궐 연못의 큰 잉어를 손수 잡겠다며 뛰어들었다가 승하했다.', '신하들과 누가 술이 더 센지 내기하다 승하했다.', '용상에서 졸다 굴러떨어져 승하했다.', '불로초라며 바친 버섯을 드시고 승하했다.'];
const ABSURD_P = 0.0000001; // 0.00001% · 백성·장군은 한 철마다, 왕은 한 해(4철)마다 굴린다
const ABSURD_GEN = ['승전 잔치에서 술독에 빠져 죽었다.', '말 위에서 졸다 떨어져 죽었다.', '자기 깃발 장대에 걸려 넘어져 죽었다.', '적의 함정을 살펴보겠다며 직접 밟아 보다 빠져 죽었다.', '진중에서 장기를 두다 이긴 기쁨에 너무 웃다 숨이 넘어갔다.'];
function absurdStep() {
  let tp = 0; for (const s of S.sets.values()) tp += s.pop;
  // 황당한 죽음: 한 사람당 한 철에 0.00001% (= 0.0000001)
  let n = 0; const lam = tp * ABSURD_P; if (rnd() < lam) n = 1; if (rnd() < lam * lam / 2) n++;
  for (let k = 0; k < n; k++) {
    let r = rnd() * tp, s = null; for (const o of S.sets.values()) { r -= o.pop; if (r <= 0) { s = o; break; } } if (!s || s.pop < 2) continue;
    s.pop -= 1; const who = pick(ABSURD_JOB) + ' ' + pick(SUR2) + pick(GIV2) + pick(GIV2); const how = pick(ABSURD);
    const msg = setName(s) + '의 ' + who + '이(가) ' + how;
    S.absurd.unshift({ y: S.year, msg }); if (S.absurd.length > 200) S.absurd.pop();
    log(msg, 'info'); news('absurd', setName(s) + ', 어이없는 죽음', msg, s.x, s.y);
  }
  for (const f of S.facs.values()) for (const g of (f.gens || [])) if (!g.dead && !g.busy && rnd() < ABSURD_P) {
    g.dead = true; f.gens = f.gens.filter(x => x !== g); const how = pick(ABSURD_GEN); const msg = f.base + '의 ' + g.title + ' ' + g.name + '이(가) ' + how;
    S.absurd.unshift({ y: S.year, msg }); log(msg, 'info'); const [gx, gy] = capXY(f); news('absurd', g.title + ' ' + g.name + ', 허망한 최후', msg + ' 싸움터에서는 한 번도 지지 않았다는 이야기도 있다.', gx, gy); break;
  }
}
// 철 바뀜은 일이 많아(고을 경제·합병·외교·영토…) 한 걸음에 몰아서 하면 세계가 커졌을 때 한 번에 수십 ms가 걸려
// 빠른 배속에서 화면이 주기적으로 뚝뚝 끊겼다. 그래서 일을 여러 조각(SEASON_PHASES)으로 나눠, 철이 바뀐 걸음부터
// 걸음마다 한 조각씩 처리한다. 조각 순서와 걸음 수는 늘 같으므로 같은 씨앗·같은 속도면 결과도 같다.
let seasonSets = [];
function econPart(q) { const n = seasonSets.length, a = Math.ceil(n * q / 4), b = Math.ceil(n * (q + 1) / 4); for (let k = a; k < b; k++) { const s = seasonSets[k]; if (S.sets.has(s.id)) econ(s); } }
const SEASON_PHASES = [
  () => { S.season = (S.season + 1) % 4; if (S.season === 0) S.year++;
    weatherStep();
    rebuildByFac();
    seasonSets = [...S.sets.values()]; econPart(0); },
  // 고을 경제는 넷으로 나눠 걸음마다 한 몫씩 (v3.0: 고을이 800곳을 넘어 둘로 나눠도 한 번에 10ms 가까이 걸렸다)
  () => econPart(1), () => econPart(2), () => { econPart(3); seasonSets = []; },
  () => { mergeStep(); rebuildByFac(); },
  () => { for (const f of [...S.facs.values()]) if (S.facs.has(f.id)) facStep(f); wanderStep(); rebuildByFac(); },
  () => { aiWar(); },
  () => { if (S.season === 0) diplomacy();
    rebuildByFac();
    for (const f of [...S.facs.values()]) { if (!f.bandit && !setsOf(f).length) { if (f.rank >= 2 || f.founded < S.year - 20) log(f.base + ' ' + RANKS[f.rank] + '이(가) 역사 속으로 사라졌다.', 'bad');
      if (f.king) endReign(f, '나라가 멸망함');
      if (f.rank >= 2) news('end', f.base + ' ' + RANKS[f.rank] + ' 멸망', f.base + '의 마지막 거점이 무너져 ' + (S.year - f.founded) + '년의 역사가 막을 내렸다.'); facGone(f, null); S.facs.delete(f.id); } } },
  () => { buildRoads(); },
  () => { territory(); }, () => terrJob(1), () => terrJob(2), () => terrJob(3),
  () => {
  wallStep();
  tradeSpawn();
  absurdStep();
  if (S.season === 0) { talentStep(); talentYear(); }
  if (S.season === 0) {
    const hp = new Map(); for (const o of S.sets.values()) if (o.han) hp.set(o.fid, (hp.get(o.fid) || 0) + o.pop);
    let lord = -1, lp = 0; for (const [fid, pp] of hp) if (pp > lp) { lp = pp; lord = fid; }
    const lf = S.facs.get(lord);
    if (lf && lord !== S.hanLord && lf.rank >= 1) { const old = S.facs.get(S.hanLord); const msg = Sim_facName(lf) + '이(가) ' + (old ? old.base + '을(를) 밀어내고 ' : '') + '한강 유역을 손에 넣었다. 늘 풍년이 드는 땅과 물길의 상권이 그들의 것이 되었다.'; log(msg, 'epic'); if (lf.rank >= 2 || old) news('han', lf.base + ', 한강 유역 차지', msg, ...(capXY(lf)[0] != null ? Sim_hanXY() : [null, null])); }
    if (lf && lord !== S.hanLord) deed(lf, '한강 유역 차지');
    S.hanLord = lord; S.hanPop = lp;
    S.tradeLast = S.tradeYear; S.tradeYear = 0; S.goodVolLast = S.goodVol; S.goodVol = {};
    for (const f of S.facs.values()) { if (f.exp) for (const k in f.exp) f.exp[k] *= 0.5; if (f.partners) for (const k in f.partners) { f.partners[k] *= 0.5; if (!S.facs.has(+k) || f.partners[k] < 1) delete f.partners[k]; } }
  }
  if (S.oracle) oracleSeason();
  if (S.trial) trialSeason();
  if (S.crisis || S.myFid != null) crisisSeason();
  if (S.season === 0 && S.year % 2 === 0) takeSnap();
  if (S.season === 0) { let tp = 0, gdp = 0; for (const s of S.sets.values()) { tp += s.pop; gdp += s.gdp; } S.hist.push({ y: S.year, pop: tp + S.humans.length, f: S.facs.size, gdp }); if (S.hist.length > 160) S.hist.shift(); }
  S.ver++;
  }
];
// 남은 조각을 한 조각 처리한다. 남은 게 없으면 false
function seasonPhase() { if (!(S.sphase > 0)) return false; SEASON_PHASES[S.sphase](); S.sphase = S.sphase + 1 < SEASON_PHASES.length ? S.sphase + 1 : 0; return true; }
// 밀린 조각을 모두 끝낸다 (새 철이 오기 전, 저장하기 전)
function flushSeason() { let g = 0; while (seasonPhase() && g++ < 50); }
// 철 바뀜을 한꺼번에 처리한다 (예전 방식: 미리 돌리기·시험용)
function seasonStep() { flushSeason(); SEASON_PHASES[0](); S.sphase = 1; flushSeason(); }
function update(dt) {
  if (!S) return;
  // 길찾기 예산은 한 걸음(update)마다 똑같이 채운다 → 프레임 속도와 상관없이 같은 결과
  S.timer += dt; S.clock += dt; FF.budget = FF.per || 2; FF.sbudget = 1;
  seaJobStep(SEA_JOB_POPS); updateArmies(dt); updateCaravans(dt); updateBeasts(dt); updateShips(dt); navalBattleEnd(); opsStep(dt); updateHumans(dt); supplyStep(dt);
  for (const e of S.fx) e.age += dt; S.fx = S.fx.filter(e => e.age < e.life);
  // 지난 철의 남은 조각을 한 걸음에 하나씩 처리하고, 새 철이 오면 남은 것을 마저 끝낸 뒤 첫 조각을 처리한다
  seasonPhase();
  // 걸음이 큰 배속(32배속: 한 철에 12걸음)에서는 철 조각(14개)이 철이 끝나기 전에 다 돌지 못해, 남은 조각 몇 개와 새 철의 첫 조각이
  // 한 걸음에 몰려 화면이 끊겼다. 남은 조각이 남은 걸음보다 많으면 이번 걸음에 한 조각을 더 돌려 고르게 나눈다.
  // 걸음 크기만으로 정해지므로 같은 배속·같은 씨앗이면 결과는 늘 같다. 16배속 이하는 걸음이 넉넉해 이 줄이 돌지 않는다(예전과 같은 세계).
  if (S.sphase > 0 && S.timer < SEASON_LEN && SEASON_PHASES.length - S.sphase > Math.floor((SEASON_LEN - S.timer) / dt + 1e-9)) seasonPhase();
  while (S.timer >= SEASON_LEN) { S.timer -= SEASON_LEN; flushSeason(); SEASON_PHASES[0](); S.sphase = 1; }
}
function totals() { let p = 0, c = 0, ou = 0; for (const s of S.sets.values()) { p += s.pop; if (s.outpost) ou++; else if (s.castle) c++; } const ranks = [0, 0, 0, 0]; for (const f of S.facs.values()) if (!f.bandit) ranks[f.rank]++; let gdp = 0; for (const s of S.sets.values()) gdp += s.gdp; return { ships: S.ships.length, beasts: S.beasts.length, gdp, caravans: S.caravans.length, walls: S.walls.size, pop: p, wander: S.humans.length, sets: S.sets.size, castles: c, outposts: ou, facs: S.facs.size - 1, ranks, armies: S.armies.length }; }

// ---------- 영토 변화 기록 (다시보기용) ----------
// 2년마다 영토 지도를 6칸씩 묶어 줄여서 남긴다 (한 장 약 14KB). 너무 많아지면 오래된 쪽을 한 장 건너 하나씩 덜어 낸다.
const SNAP_F = 6, SNAP_MAX = 240;
function takeSnap() {
  const w = Math.ceil(W / SNAP_F), h = Math.ceil(H / SNAP_F), d = new Uint8Array(w * h), idx = new Map(), pal = [null], names = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = Math.min(W - 1, x * SNAP_F + (SNAP_F >> 1)), cy = Math.min(H - 1, y * SNAP_F + (SNAP_F >> 1)), fid = S.owner[cy * W + cx];
    if (fid < 0) continue; let k = idx.get(fid);
    if (k === undefined) { const f = S.facs.get(fid); if (!f || pal.length >= 255) continue; k = pal.length; idx.set(fid, k); pal.push(f.color); }
    d[y * w + x] = k;
  }
  for (const f of S.facs.values()) if (!f.bandit && f.rank >= 2) { const c = S.sets.get(f.capital); if (c) names.push({ n: Sim_facName(f), x: c.x, y: c.y, r: f.rank, p: Math.round(f.pop || 0) }); }
  names.sort((a, b) => b.p - a.p); names.length = Math.min(names.length, 12);
  const L = S.snaps || (S.snaps = []); L.push({ y: S.year, w, h, d, pal, names });
  if (L.length > SNAP_MAX) { const keep = []; const half = L.length >> 1; for (let i = 0; i < L.length; i++) if (i >= half || i % 2 === 0) keep.push(L[i]); S.snaps = keep; }
}
function frameBudget(n) { FF.per = n; }
// ---------- 저장·불러오기 ----------
// 지형(T)은 씨앗으로 언제든 똑같이 다시 만들 수 있으므로 저장하지 않는다. 세계 상태(S)와 난수 상태만 담는다.
// 저장을 가볍게: 칸마다 하나씩인 큰 배열 중 대부분 비어 있는 것(성벽·논밭 주인)은 채워진 칸만 적고,
// 다시 셀 수 있는 것(_best: 칸마다 가장 가까운 고을까지의 거리, byFac)은 빼고 불러올 때 다시 만든다.
// (v3.0.1: 저장 한 번이 21MB를 만들어 3분마다 화면이 0.5초씩 멈췄다)
const SPARSE = [['wallG', -1], ['wallSeg', -1], ['wallHp', 0], ['claim', -1]];
function sparsePack(a, empty) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== empty) n++; const I = new Int32Array(n), V = new a.constructor(n); n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== empty) { I[n] = i; V[n++] = a[i]; } return { n: a.length, e: empty, I, V }; }
function sparseUnpack(p) { const a = new p.V.constructor(p.n); if (p.e !== 0) a.fill(p.e); for (let k = 0; k < p.I.length; k++) a[p.I[k]] = p.V[k]; return a; }
function exportState() {
  const S2 = Object.assign({}, S), sp = {}; delete S2._best; delete S2.byFac;
  for (const [k, e] of SPARSE) if (S[k]) { sp[k] = sparsePack(S[k], e); delete S2[k]; }
  return { v: 2, map: W + 'x' + H, S: S2, sp, rng: RNG_A, wseed: WSEED, tseed: T.seed, seasonSets };
}
// 칸마다 '고을까지 거리/반경²'(_best)를 영토 주인(ownerSet)과 칠할 때 적어 둔 자리·반경(terrKeys)으로 다시 셈한다 (rasterTerr와 같은 식이라 값이 똑같다)
function rebuildBest() {
  const best = S._best = new Float32Array(W * H).fill(1e9), ows = S.ownerSet, keys = S.terrKeys; if (!keys) return;
  for (let i = 0; i < ows.length; i++) { const sid = ows[i]; if (sid < 0) continue; const k = keys.get(sid); if (!k) continue;
    const x = i % W, y = (i / W) | 0, R = k[2], R2 = R * R, inv = 1 / R2, dy = y + 0.5 - k[1], dx = x + 0.5 - k[0]; best[i] = (dx * dx + dy * dy) * inv; }
}
function importState(o) {
  if (!o || !o.S || !o.S.sets) throw new Error('세계 기록이 온전하지 않습니다');
  // 지도 크기가 다른(예전 판의) 저장은 영토 칸 수가 맞지 않아 이어 갈 수 없다
  // v3.0(812×761) 저장은 아래쪽(남쪽) 줄만 잘라 이어 간다: 칸 크기·위쪽 기준이 같아 남은 칸의 번호가 그대로다
  const crop = o.map === W + 'x761' && H < 761 && o.S.owner && o.S.owner.length === W * 761;
  if (!crop && ((o.map && o.map !== W + 'x' + H) || !o.S.owner || o.S.owner.length !== W * H)) throw new Error('지도가 넓어지기 전(예전 판)의 저장이라 불러올 수 없습니다');
  if (crop) cropSave(o, W * 761);
  if (!T || T.seed !== o.tseed) { T = genTerrain(o.tseed); T.seed = o.tseed; }
  setCapFromT();
  WSEED = o.wseed >>> 0; RNG_A = o.rng | 0; rnd = rngNext;
  S = o.S; seasonSets = o.seasonSets || [];
  if (o.sp) for (const k in o.sp) S[k] = sparseUnpack(o.sp[k]);
  if (!S._best) rebuildBest();
  for (const s of S.sets.values()) if (!s.cand) s.cand = candOf(s.cx, s.cy);
  // 길찾기 기억은 다시 만들면 된다
  SEA.clear(); seaCells = 0; seaJobReset(); FF.cache.clear();
  rebuildByFac(); S.ver = (S.ver || 0) + 1; S.terrVer = (S.terrVer || 0) + 1;
  return S;
}
// 예전 판 저장의 칸 배열을 지금 크기로 자르고, 잘려 나간 남쪽 바다·섬에 있던 고을·군대·배 따위를 없앤다
function cropSave(o, N0) {
  const N = W * H, cut = a => (ArrayBuffer.isView(a) && a.length === N0) ? a.slice(0, N) : a, S0 = o.S;
  for (const k of Object.keys(S0)) S0[k] = cut(S0[k]);
  if (S0.tj) { S0.tj.b = cut(S0.tj.b); S0.tj.o = cut(S0.tj.o); S0.tj.s = cut(S0.tj.s); }
  if (o.sp) for (const k in o.sp) { const p = o.sp[k]; if (p.n === N0) { const keep = []; for (let q = 0; q < p.I.length; q++) if (p.I[q] < N) keep.push(q); p.I = Int32Array.from(keep, q => p.I[q]); p.V = p.V.constructor.from(keep, q => p.V[q]); p.n = N; } }
  const inside = e => !e || !(e.y >= H - 0.5);
  for (const k of ['armies', 'ships', 'caravans', 'humans', 'beasts', 'fx', 'zones', 'wrecks', 'sfx', 'nbs']) if (Array.isArray(S0[k])) S0[k] = S0[k].filter(inside);
  const gone = []; for (const s of S0.sets.values()) if (!inside(s)) gone.push(s);
  for (const s of gone) { for (const i of s.farm || []) if (i < N && S0.claim && S0.claim[i] === s.id) S0.claim[i] = -1; S0.sets.delete(s.id); }
  if (gone.length) { const ids = new Set(gone.map(s => s.id)); S0.armies = S0.armies.filter(a => !ids.has(a.tid) || (a.state = 'return')); }
  if (S0.terrBox) S0.terrBox[3] = Math.min(S0.terrBox[3], H - 1); if (S0.terrDirty) S0.terrDirty[3] = Math.min(S0.terrDirty[3], H - 1);
  if (o.seasonSets) o.seasonSets = o.seasonSets.filter(s => inside(s));
  o.map = W + 'x' + H;
}
function getSeed() { return WSEED; }
const Sim = { getSeed, OP_KIND, opOf, FTRAITS, GTRAITS, FT_MAX, FT_BASE, GT_MAX, GT_BASE, toggleTrait, toggleGTrait, ADM_RANKS, ADM_XP, VET_NAMES, VET_XP, CULTURES, TALENT_TYPES, GEO_LAKES, frameBudget, STYLES, SHIPS, GEN_RANKS, GEN_XP, SC, HAN_R, BEASTS, summonBeast, setOracle, clearOracle, oracleLeft, ORACLE_YEARS, ORACLE_KIND, GOODS, equip, WALL_HP, godWall, godDismantle, TRAITS, POLS, POL_NAME, POL_FX, setPolicy, W, H, K: 8, SEASON_LEN, RANKS, SEASONS, GOV, init, update, summon, smite, addZone, setMode, setGov, totals, facName, setName, defend, get S() { return S; }, get T() { return T; }, ll, seasonStep, flushSeason, exportState, importState, takeSnap, SNAP_F, get seasonBusy() { return !!(S && S.sphase > 0); } };
if (typeof module !== 'undefined') module.exports = Sim;
