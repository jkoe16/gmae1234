'use strict';
// 한반도 월드박스 시뮬레이션 — 세계 상태·고을/세력 만들기·영토·날씨
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- world state ----------
let S = null;
const idx = (x, y) => y * W + x;
const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
function walkAt(x, y) { const cx = Math.floor(x), cy = Math.floor(y); return inb(cx, cy) && T.walk[cy * W + cx] === 1; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 조사 고르기: 글 속 '을(를)·이(가)·은(는)·와(과)/과(와)·(으)로'를 바로 앞 글자의 받침에 맞춰 하나로 바꾼다 ("패루을(를)" → "패루를").
// 이름 뒤에 괄호 말이 붙어 있으면("성왕(용맹)이(가)") 괄호 앞 글자를 본다. 앞 글자가 한글도 숫자도 아니면 그대로 둔다. 무작위 수를 쓰지 않으므로 세계의 흐름에는 아무 영향이 없다.
const JOSA_RE = /(\d+|[\uAC00-\uD7A3])(\([^()]*\))?(을\(를\)|이\(가\)|은\(는\)|와\(과\)|과\(와\)|\(으\)로)/g;
// 숫자는 읽는 소리로 본다 ("관문성 2" → 이 → "관문성 2를", "10" → 십). 0으로 끝나면 십·백·천·만 자리로 읽는다.
function josaRead(w) {
  if (!/^\d/.test(w)) return w;
  const z = w.match(/0*$/)[0].length;
  if (z >= w.length) return '영';
  if (z > 0) return '십백천만만만만'[Math.min(z, 7) - 1];
  return '영일이삼사오육칠팔구'[+w[w.length - 1]];
}
function josa(t) {
  if (typeof t !== 'string' || t.indexOf('(') < 0) return t;
  return t.replace(JOSA_RE, (m, ch, par, p) => {
    const rd = josaRead(ch), jong = (rd.charCodeAt(0) - 0xAC00) % 28, has = jong > 0;
    const pick = p === '을(를)' ? (has ? '을' : '를') : p === '이(가)' ? (has ? '이' : '가') : p === '은(는)' ? (has ? '은' : '는') : (p === '와(과)' || p === '과(와)') ? (has ? '과' : '와') : (has && jong !== 8 ? '으로' : '로');
    return ch + (par || '') + pick;
  });
}
function log(msg, kind) { msg = josa(msg); S.log.unshift({ y: S.year, s: S.season, msg, kind: kind || '' }); if (S.log.length > 100) S.log.pop(); S.logSeq++; }

const SY1 = ['고', '구', '미', '사', '서', '아', '온', '진', '마', '변', '예', '옥', '부', '여', '탐', '라', '야', '졸', '비', '류', '백', '제', '신', '가', '락', '발', '해', '맥', '낙', '한', '솔', '단', '담', '목', '평', '안', '동', '남', '금', '소', '수', '우', '양', '임', '숙', '도', '추', '홀'];
const SY2 = ['라', '야', '추', '홀', '본', '루', '저', '예', '맥', '한', '나', '소', '노', '리', '미', '수', '도', '성', '골', '벌', '불', '실', '두', '다', '모', '사'];
function pickBase() {
  for (let i = 0; i < 60; i++) { const n = pick(SY1) + pick(SY2); if (!S.used.has(n)) { S.used.add(n); return n; } }
  const n = pick(SY1) + pick(SY2) + pick(SY2); S.used.add(n); return n;
}
function facName(f) { return f.bandit ? '도적떼' : f.base + ' ' + RANKS[f.rank]; }
function isBandit(fid) { return fid === S.bid; }
function isFoe(F, fid) { return !!(F && (F.war[fid] || fid === S.bid || F.id === S.bid)); }
function setName(s) { if (s.fid === S.bid && !s.outpost) return s.base + ' 산채'; if (s.outpost) return s.base + ' 전초'; if (s.capital) { const f = S.facs.get(s.fid); if (f && f.gov === 'junta') return s.base + ' 막부'; } return s.base + (s.castle ? ' 산성' : (s.capital ? ' 도성' : (s.pop >= 120 ? ' 읍' : (s.pop >= 40 ? ' 촌' : ' 움')))); }

function newFaction(base, x, y, keep) {
  const id = ++S.fidc; const hue = (id * 137.508 + 20) % 360;
  const f = { id, base, hue, color: 'hsl(' + hue.toFixed(0) + ' 62% 54%)', ag: 0.15 + rnd() * 0.75, gov: null, loyalty: 60, treasury: 0, king: null, rank: 0, hostile: {}, war: {}, truce: {}, past: [], pol: { tax: 1, draft: 1, stance: 1, relief: 0, farm: 0 }, n: 0, pop: 0, capital: 0, founded: S.year, armies: 0, castles: 0, food: 0 };
  rollFTraits(f, x, y, keep);
  S.facs.set(id, f); return f;
}
const DIRS = { r: ['상류', '하류', '동안', '서안'], m: ['동록', '서록', '남록', '북록'], c: ['동편', '서편', '남편', '북편'] };
function placeBase(x, y) {
  const list = gaz().map(g => [g[0], Math.hypot(g[1] - x, g[2] - y) * (KIND[g[0]] === 'c' ? 1 : 0.7)]).sort((a, b) => a[1] - b[1]);
  for (let i = 0; i < 8; i++) if (!S.used.has(list[i][0])) { S.used.add(list[i][0]); return list[i][0]; }
  const k = KIND[list[0][0]] || 'c';
  for (const d of DIRS[k]) { const n = list[0][0] + ' ' + d; if (!S.used.has(n)) { S.used.add(n); KIND[n] = k; return n; } }
  return pickBase();
}
const HAN_R = 8;
// 고을 수 상한: 예전 한반도 지도는 220곳이었다. 땅이 넓어진 만큼 늘리되, 너무 많으면 느려지므로 400곳에서 멈춘다.
// 고을 수 상한. 400곳일 때는 100년쯤에 닿아, 비옥한 땅이 절반 넘게 비어 있어도 새 고을이 거의 생기지 않았다.
// 렉 개선으로 생긴 여유만큼 올리고, 나라의 대외 기조에 따라 상한을 달리 받는다 (facCap).
// v3.0: 땅이 넓어진 만큼 상한도 넓이에 맞춘다. 예전 지도(걸을 수 있는 땅 19만 칸)에서 520곳이던 비율 그대로.
let SET_CAP = 520;
function setCapFromT() { let n = 0; for (let i = 0; i < T.walk.length; i++) if (T.walk[i] && T.land[i]) n++; SET_CAP = Math.round(520 * n / 190000 / 10) * 10; }
function facCap(f) { const st = f && f.rank === 3 && f.pol ? f.pol.stance : 1; return SET_CAP + (st === 2 ? 50 : st === 0 ? -40 : 0); }
function terrDefM(cx, cy) { const i = cy * W + cx; let m = 1 + clamp((T.elev[i] - 0.38) * 1.6, 0, 0.5); let rv = false; for (let dy = -2; dy <= 2 && !rv; dy++) for (let dx = -2; dx <= 2; dx++) { const x = cx + dx, y = cy + dy; if (inb(x, y) && (T.river[y * W + x] || T.lake[y * W + x])) { rv = true; break; } } if (rv) m *= 1.18; if (T.forest[i] > 0.6) m *= 1.05; return m; }
function terrTag(cx, cy) { const i = cy * W + cx; const parts = []; if (T.elev[i] > 0.5) parts.push('산꼭대기'); else if (T.elev[i] > 0.4) parts.push('산기슭'); let rv = false; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = cx + dx, y = cy + dy; if (inb(x, y) && (T.river[y * W + x] || T.lake[y * W + x])) rv = true; } if (rv) parts.push('강을 낀 땅'); if (T.forest[i] > 0.6) parts.push('숲'); if (T.cdist[i] <= 2) parts.push('바닷가'); return parts.join(' · ') || '평지'; }
function cellTerr(x, y) { const cx = Math.floor(x), cy = Math.floor(y); if (!inb(cx, cy)) return { e: 0.3, river: false, forest: 0 }; const i = cy * W + cx; return { e: T.elev[i], river: !!T.river[i] || (T.rdist[i] >= 0 && T.rdist[i] < 1), forest: T.forest[i] }; }
function findDock(cx, cy) { let best = -1, bd = 4.6; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy; if (!inb(x, y)) continue; const i = y * W + x; if (!T.ocean[i]) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = i; } } return best; }
const GOODS = {
  salt: { name: '소금', price: 3, col: '#eef1f4' }, fish: { name: '어물', price: 2.5, col: '#5f9fd6' }, iron: { name: '철', price: 5, col: '#7b838c' },
  timber: { name: '목재', price: 2, col: '#8a6239' }, ginseng: { name: '인삼', price: 9, col: '#e0b04a' }, silk: { name: '비단', price: 7, col: '#e48fb0' },
  horse: { name: '말', price: 8, col: '#a0522d' }, tangerine: { name: '귤', price: 4, col: '#f39a2b' }, pottery: { name: '청자', price: 6, col: '#7cc2b0' }, fur: { name: '모피', price: 7, col: '#6b4e3a' }, silver: { name: '은', price: 8, col: '#c9d1d9' }, paper: { name: '한지', price: 4, col: '#f3ead2' }
};
function pickSpec(x, y) {
  const cx = Math.floor(x), cy = Math.floor(y), i = cy * W + cx; const lat = GEO.LAT0 - y / H * (GEO.LAT0 - GEO.LAT1), lon = GEO.LON0 + x / W * (GEO.LON1 - GEO.LON0);
  let e = 0, fo = 0, fe = 0, n = 0;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue; const j = ny * W + nx; if (!T.land[j]) continue; e += T.elev[j]; fo += T.forest[j]; fe += T.fert[j]; n++; }
  e /= n || 1; fo /= n || 1; fe /= n || 1; const r = rnd();
  if (lon > 129.15 && lon < 131.3 && lat < 35.6 && lat > 32.8) return r < 0.6 ? 'silver' : (r < 0.8 ? 'salt' : 'fish');
  const il = T.isle[i];
  if (il === 2) return r < 0.5 ? 'fur' : (r < 0.85 ? 'fish' : 'salt'); // 에조·사할린: 모피와 연어
  if (il === 3) return r < 0.45 ? 'tangerine' : (r < 0.75 ? 'fish' : (r < 0.9 ? 'salt' : 'pottery')); // 류큐
  if (il === 4) return r < 0.7 ? 'fish' : 'salt'; // 울릉도·독도: 오징어와 강치
  const wa = il === 1 || isWaLL(lon, lat);
  if (wa) {
    if (lat < 32.3) return r < 0.45 ? 'horse' : (r < 0.8 ? 'tangerine' : 'salt'); // 사쓰마·휴가
    if (lon > 131.7 && lon < 132.7 && lat > 34.5 && r < 0.6) return 'silver'; // 이와미 은
    if (lon > 134.9 && lon < 136.4 && lat > 33.9 && lat < 35.4 && r < 0.45) return rnd() < 0.5 ? 'silk' : 'pottery'; // 기내 공방
    if (lon > 138.8 && lat > 35.3 && lat < 37.2 && r < 0.4) return 'horse'; // 간토 벌판의 말
    if (lat > 38.0 && r < 0.3) return rnd() < 0.5 ? 'fur' : 'horse'; // 에미시 땅
    if (T.cdist[i] <= 3 && r < 0.6) return rnd() < 0.5 ? 'salt' : 'fish';
  }
  if (!wa && lat < 33.8) return r < 0.5 ? 'horse' : 'tangerine';
  if (lon < 121.2 && lat > 41.2) return r < 0.55 ? 'horse' : (r < 0.8 ? 'fur' : 'salt'); // 초원의 말과 털가죽
  if (lon < 120.6 && lat > 34.3 && e > 0.4 && r < 0.5) return 'iron'; // 태항산·연산의 쇠
  if (lon < 123.0 && lat < 38.3) return r < 0.4 ? 'silk' : (r < 0.7 ? 'salt' : (r < 0.85 ? 'pottery' : 'fish'));
  if (lat > 42.6 && fo > 0.5 && r < 0.5) return 'fur';
  if (lat > 41.5 && fe > 0.45 && r < 0.35) return 'horse';
  if (T.cdist[i] <= 3 && r < 0.75) return rnd() < 0.5 ? 'salt' : 'fish';
  if (e > 0.42) return (lat > 37.0 && rnd() < 0.55) ? 'ginseng' : 'iron';
  if (lat > 39.2 && r < 0.45) return 'horse';
  if (fo > 0.56) return (T.rdist[i] >= 0 && T.rdist[i] < 6 && rnd() < 0.5) ? 'paper' : 'timber';
  if (fe > 0.48) return rnd() < 0.55 ? 'silk' : 'pottery';
  return pick(['pottery', 'paper', 'timber', 'silk']);
}
const CULTURES = {
  north: { name: '고구려풍', lm: '장군총', lmd: '계단식 돌무덤. 왕의 위엄을 드높인다.' },
  west: { name: '백제풍', lm: '석탑', lmd: '날렵한 오층 석탑. 백성의 마음을 모은다.' },
  east: { name: '신라풍', lm: '첨성대', lmd: '별을 살피는 돌탑. 농사 때를 잘 맞춘다.' },
  gaya: { name: '가야풍', lm: '제철 용광로', lmd: '쇠를 녹이는 큰 가마. 철과 무기가 넉넉해진다.' },
  steppe: { name: '말갈풍', lm: '천신 제단', lmd: '하늘에 제사 지내는 장대 제단. 군사의 사기를 돋운다.' },
  wa: { name: '왜풍', lm: '신사', lmd: '붉은 도리이가 선 사당. 뱃사람이 무사 귀환을 빈다.' },
  hua: { name: '중원풍', lm: '패루', lmd: '붉은 기둥에 기와를 얹은 큰 문. 오가는 상인이 모여든다.' },
  ainu: { name: '아이누풍', lm: '이나우 제단', lmd: '깎은 나무 장대를 세운 제단. 곰과 연어의 신께 사냥을 빈다.' },
  ryu: { name: '류큐풍', lm: '구스쿠', lmd: '산호석을 둥글게 쌓은 성채. 바다 건너 교역선을 맞는다.' }
};
function cultureAt(x, y) {
  const lat = GEO.LAT0 - y / H * (GEO.LAT0 - GEO.LAT1), lon = GEO.LON0 + x / W * (GEO.LON1 - GEO.LON0);
  const il = T ? T.isle[clamp(Math.floor(y), 0, H - 1) * W + clamp(Math.floor(x), 0, W - 1)] : 0;
  if (il === 2) return 'ainu';
  if (il === 3) return 'ryu';
  if (il === 4) return 'east'; // 우산국은 신라에 복속되었다
  if (il === 1 || isWaLL(lon, lat)) return 'wa';
  if (lon < 123.0 && lat < 38.3) return 'hua';
  if (lon < 120.6) return lat > 41.2 ? 'steppe' : 'hua'; // 연산 북쪽은 초원 유목민, 남쪽은 화북
  if (lat > 42.4 && lon > 126.6) return 'steppe';
  if (lat > 38.4) return 'north';
  if (lat < 36.8 && lon > 128.6) return 'east';
  if (lat < 36.1 && lon > 127.75) return 'gaya';
  return 'west';
}
// 고을 둘레의 논밭 후보 칸 (가깝고 기름진 순). 지형으로 늘 똑같이 다시 셀 수 있어 저장하지 않는다
function candOf(cx, cy) {
  const cand = [];
  for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
    const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue;
    const d = Math.hypot(dx, dy); if (d > 9 || d < 1.3) continue;
    const i = idx(nx, ny); if (!T.land[i] || T.foreign[i] || T.river[i] || T.fert[i] < 0.12) continue;
    cand.push([i, d * 0.6 - T.fert[i] * 4]);
  }
  cand.sort((a, b) => a[1] - b[1]); return cand.map(c => c[0]);
}
function newSettlement(x, y, fid, pop, o) {
  o = o || {};
  const id = ++S.sidc; const cx = Math.floor(x), cy = Math.floor(y);
  const s = { id, x, y, cx, cy, fid, base: o.base || placeBase(x, y), pop, food: o.food != null ? o.food : pop * 5, live: pop * 0.35, wall: o.wall || 0, gran: o.gran || 0, res: 0, arrows: o.arrows != null ? o.arrows : pop * 0.4, garrison: o.garrison || 0, morale: 85, cut: false, castle: !!o.castle, outpost: !!o.outpost, post: o.post || null, tower: 0, bar: 0, capital: false, fear: 0, cd: Math.floor(rnd() * 3), build: null, farm: [], cand: [], avgFert: 0.3, pasture: 0, starve: 0, born: S.year, comp: T.comp[cy * W + cx], sawDrought: false, rad: 6, yieldNow: 0, lastHarvest: 0, noLand: 0, terrM: terrDefM(cx, cy), terrTag: terrTag(cx, cy), dock: (o.castle || o.outpost) ? -1 : findDock(cx, cy), port: 0, yard: 0, shipBuild: null, riv: T.rdist[cy * W + cx] >= 0 && T.rdist[cy * W + cx] <= 4, han: T.hanD[cy * W + cx] >= 0 && T.hanD[cy * W + cx] <= HAN_R, spec: (o.castle || o.outpost) ? null : pickSpec(x, y), goods: 0, wealth: 0, gdp: 0, has: {}, blkUntil: 0, tradeQ: 0, taxBase: 0 };
  s.cand = candOf(cx, cy);
  let p = 0; for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const nx = cx + dx, ny = cy + dy; if (inb(nx, ny) && Math.hypot(dx, dy) <= 7 && T.land[idx(nx, ny)]) p += T.past[idx(nx, ny)]; }
  s.pasture = p;
  { const ff = S.facs.get(fid); if (ff && !ff.culture) ff.culture = cultureAt(x, y); s.cult = (ff && ff.culture) || cultureAt(x, y); }
  S.sets.set(id, s); return s;
}
function destroySettlement(s, why) {
  for (const i of s.farm) if (S.claim[i] === s.id) releaseClaim(i);
  S.sets.delete(s.id);
  for (const a of S.armies) if (a.tid === s.id) a.state = 'return';
  if (why) log(why, 'bad');
}
function findSite(x, y, minR, maxR, o) {
  o = o || {}; const sep = o.sep || 5; const comp = o.comp != null ? o.comp : T.comp[Math.floor(y) * W + Math.floor(x)];
  // 자리마다 세상 모든 고을과 거리를 재면 (최대 60번 × 고을 800곳) 고을이 많아진 뒤 한 번에 수십 ms가 걸렸다.
  // 처음 필요할 때 격자를 한 번 만들고 sep 안쪽 칸만 본다. 맞다/아니다만 보므로 결과·난수 순서는 예전과 같다
  let g = null; const near = [];
  for (let t = 0; t < 60; t++) {
    const a = rnd() * Math.PI * 2, r = minR + rnd() * (maxR - minR);
    const px = Math.floor(x + Math.cos(a) * r), py = Math.floor(y + Math.sin(a) * r);
    if (!inb(px, py)) continue; const i = idx(px, py);
    if (!T.build[i] || T.comp[i] !== comp) continue;
    if (T.fert[i] < (o.fert != null ? o.fert : 0.2)) continue;
    if (o.minElev && T.elev[i] < o.minElev) continue;
    if (o.free && S.owner[i] >= 0) continue;
    if (!g) g = setGrid(Math.max(8, sep));
    let ok = true; for (const j of gridNear(g, px + 0.5, py + 0.5, sep, near)) { const s = g.arr[j]; if (Math.hypot(s.x - (px + 0.5), s.y - (py + 0.5)) < sep) { ok = false; break; } }
    if (ok) return { x: px + 0.5, y: py + 0.5 };
  }
  return null;
}
// 고을 격자: 고을을 cs 크기 칸에 나눠 넣어 두고 둘레 칸만 살핀다. gridNear는 고을 번호(arr 순서)대로 돌려주므로
// S.sets 전체를 차례로 훑던 예전 방식과 고르는 순서·결과가 같다 (v3.0: 넓어진 지도에서 고을이 800곳을 넘어 생긴 렉을 줄인다)
function setGrid(cs) { const arr = [...S.sets.values()], G = new Map(); for (let i = 0; i < arr.length; i++) { const o = arr[i], k = Math.floor(o.x / cs) * 4096 + Math.floor(o.y / cs); let c = G.get(k); if (!c) G.set(k, c = []); c.push(i); } return { arr, G, cs }; }
function gridNear(g, x, y, R, out) {
  out.length = 0; const cs = g.cs, gx0 = Math.floor((x - R) / cs), gx1 = Math.floor((x + R) / cs), gy0 = Math.floor((y - R) / cs), gy1 = Math.floor((y + R) / cs);
  for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) { const c = g.G.get(gx * 4096 + gy); if (c) for (let k = 0; k < c.length; k++) out.push(c[k]); }
  out.sort((a, b) => a - b); return out;
}
function setsOf(f) { return S.byFac.get(f.id) || []; }
function rebuildByFac() { S.byFac = new Map(); for (const s of S.sets.values()) { if (!S.byFac.has(s.fid)) S.byFac.set(s.fid, []); S.byFac.get(s.fid).push(s); } }

function init(seed, preset, wseed) {
  if (!T || T.seed !== (seed || 7)) { T = genTerrain(seed || 7); T.seed = seed || 7; }
  setCapFromT();
  setSeed(wseed == null ? Math.floor(Math.random() * 1e9) : wseed);
  S = { year: 0, season: 0, timer: 0, sets: new Map(), facs: new Map(), armies: [], humans: [], fx: [], zones: [], log: [], logSeq: 0, sidc: 0, fidc: 0, aidc: 0, used: new Set(), genUsed: new Set(), kingUsed: new Set(), news: [], nidc: 0, claim: new Int32Array(W * H).fill(-1), owner: new Int16Array(W * H).fill(-1), ownerSet: new Int32Array(W * H).fill(-1), _best: new Float32Array(W * H), byFac: new Map(), weather: { mode: 'natural', ev: null, drought: 0, mult: 1 }, hist: [], ver: 0 };
  S.wallG = new Int32Array(W * H).fill(-1); S.wallSeg = new Int32Array(W * H).fill(-1); S.wallHp = new Float32Array(W * H);
  SEA.clear(); seaCells = 0; seaJobReset(); S.walls = new Map(); S.segs = new Map(); S.widc = 0; S.sgidc = 0; S.wallVer = 0; FF.cache.clear();
  { const B = newFaction('도적'); B.traits = []; B.bandit = true; B.color = '#2a2a2a'; B.hue = 0; B.ag = 1; B.culture = 'steppe'; S.bid = B.id; }
  S.ops = []; S.opidc = 0; S.opHist = []; S.razed = {};
  S.steles = []; S.stidc = 0; S.talUsed = new Set(); S.admUsed = new Set(); S.nbs = []; S.wrecks = []; S.absurd = []; S.sfx = []; S.ships = []; S.shidc = 0; S.beasts = []; S.bidc = 0; S.caravans = []; S.cidc = 0; S.clock = 0; S.tradeYear = 0; S.tradeLast = 0; S.goodVol = {};
  if (preset !== 'empty') {
    const starts = [[123.2, 41.3], [126.2, 41.25], [125.4, 43.9], [129.5, 44.2], [126.6, 45.5], [130.3, 42.95], [131.8, 43.35], [123.4, 42.6], [128.0, 43.4], [122.3, 40.2], [124.5, 45.6], [130.8, 45.8], [130.45, 33.55], [131.4, 34.3], [129.3, 34.4], [125.7, 39.0], [127.0, 37.5], [128.6, 35.9], [126.9, 36.3], [126.9, 35.0], [129.2, 35.8], [127.5, 39.9], [128.8, 37.7], [125.8, 38.1], [127.9, 36.4], [128.9, 35.3], [127.6, 37.1], [126.5, 37.4], [127.7, 35.6], [129.1, 36.6], [126.4, 36.5], [127.3, 38.6],
      // 넓어진 왜 땅과 연해주 동쪽
      [130.75, 32.8], [131.4, 32.1], [130.4, 31.6], [132.75, 35.33], [133.9, 34.7], [134.7, 34.85], [135.6, 34.6], [132.8, 33.8], [134.2, 34.15], [133.5, 33.6], [134.5, 44.0],
      // 혼슈 중부·동부, 에조·사할린, 류큐, 만주 북부·흑룡강
      [136.9, 35.2], [138.1, 36.2], [139.6, 35.85], [138.9, 37.5], [140.4, 36.45], [141.1, 39.6], [140.2, 38.6], [141.45, 43.1], [143.2, 42.9], [142.75, 47.2], [127.5, 49.8], [130.4, 46.9], [135.0, 48.3],
      // v3.0 서쪽 땅: 요서·거란 초원, 화북·산동, 회수 유역
      [120.3, 41.6], [118.9, 41.5], [119.3, 43.9], [117.9, 42.9], [116.3, 44.4], [119.6, 49.1], [117.0, 47.2], [115.6, 41.6], [115.4, 46.2], [118.6, 45.8], [116.2, 49.6],
      [116.3, 39.85], [118.2, 39.7], [116.1, 38.4], [114.7, 38.1], [114.6, 36.5], [116.0, 37.1], [117.0, 36.6], [118.3, 36.8], [117.0, 35.6], [119.3, 35.6], [115.6, 34.45], [117.2, 34.3],
      [118.9, 33.5], [116.8, 32.6], [119.4, 32.45], [115.5, 33.0], [120.2, 33.3]];
    for (const [lon, lat] of starts) {
      const [x, y] = ll(lon, lat);
      const site = findSite(x, y, 0, 3, { sep: 4, fert: 0.3 }) || findSite(x, y, 0, 6, { sep: 4, fert: 0.2 });
      if (!site) continue;
      const f = newFaction(placeBase(site.x, site.y), site.x, site.y); const s = newSettlement(site.x, site.y, f.id, 22 + Math.floor(rnd() * 14), { base: f.base });
    }
    log('태초의 부족들이 한반도 곳곳에 자리를 잡았다.', 'info');
  } else log('텅 빈 땅이다. 신이시여, 인간을 소환하라.', 'info');
  rebuildByFac();
  for (const f of S.facs.values()) { f.n = setsOf(f).length; f.pop = setsOf(f).reduce((a, x) => a + x.pop, 0); }
  buildRoads(); territory(); S.chron = []; S.snaps = []; takeSnap(); S.ver++;
  return S;
}

// ---------- territory ----------
// 영토 반경: 고을 크기·성벽·성·도성에 따라 정해진다
// v3.0: 초원(말갈·거란풍) 고을은 띄엄띄엄 살며 넓은 목초지를 다스리므로 1.55배. 반경은 0.5칸 단위로 끊어, 봄마다 반경이 바뀐 고을만 다시 칠하게 한다.
function terrRad(s) { const R = (5 + Math.sqrt(Math.max(0, s.pop)) * 0.75 + s.wall * 1.2 + (s.castle ? 3 : 0) + (s.capital ? 3 : 0) + (s.han ? 2 : 0)) * (s.cult === 'steppe' ? 1.55 : 1); return Math.round(R * 2) / 2; }
// 고을 하나의 영토를 칠한다. clip(네모 [x0,y0,x1,y1])이 있으면 그 안만 칠한다. 더 가까운(반경 대비) 고을이 그 칸을 가진다.
function rasterTerr(s, R, clip, tgt) {
  const best = tgt ? tgt[0] : S._best;
  let x0 = Math.max(0, Math.floor(s.x - R)), x1 = Math.min(W - 1, Math.ceil(s.x + R)), y0 = Math.max(0, Math.floor(s.y - R)), y1 = Math.min(H - 1, Math.ceil(s.y + R));
  if (clip) { x0 = Math.max(x0, clip[0]); y0 = Math.max(y0, clip[1]); x1 = Math.min(x1, clip[2]); y1 = Math.min(y1, clip[3]); if (x0 > x1 || y0 > y1) return; }
  const R2 = R * R, inv = 1 / R2, sc0 = s.comp, fid = s.fid, sid = s.id, walk = T.walk, comp = T.comp, own = tgt ? tgt[1] : S.owner, ows = tgt ? tgt[2] : S.ownerSet;
  for (let y = y0; y <= y1; y++) { const dy = y + 0.5 - s.y, dy2 = dy * dy; if (dy2 > R2) continue; const row = y * W;
    // 원 밖인 줄 양 끝은 건너뛴다 (한 칸씩 넉넉히 잡고 아래에서 다시 거리를 확인한다)
    const hw = Math.sqrt(R2 - dy2), xa = Math.max(x0, Math.floor(s.x - 0.5 - hw) - 1), xb = Math.min(x1, Math.ceil(s.x - 0.5 + hw) + 1);
    for (let x = xa; x <= xb; x++) { const dx = x + 0.5 - s.x, d2 = dx * dx + dy2; if (d2 > R2) continue; const i = row + x; if (!walk[i]) continue; const sc = d2 * inv; if (sc < best[i] && comp[i] === sc0) { best[i] = sc; own[i] = fid; ows[i] = sid; } } }
}
function terrBoxOf(x, y, R) { return [Math.max(0, Math.floor(x - R)), Math.max(0, Math.floor(y - R)), Math.min(W - 1, Math.ceil(x + R)), Math.min(H - 1, Math.ceil(y + R))]; }
function addDirty(b) { const d = S.terrDirty; S.terrDirty = d ? [Math.min(d[0], b[0]), Math.min(d[1], b[1]), Math.max(d[2], b[2]), Math.max(d[3], b[3])] : b.slice(); }
// 영토 계산 (철마다)
// - 해마다 봄: 모든 고을의 영토 반경을 새로 재고 전부 다시 칠한다.
// - 나머지 철: 반경은 그대로 두고, 새로 생기거나 없어지거나 주인이 바뀐 고을 둘레만 다시 칠한다.
//   (예전엔 철마다 고을 400곳을 전부 다시 칠해서 계절 처리 시간의 3분의 2를 차지했다)
function territory() {
  // 봄에 지도 전체를 다시 칠하는 일은 고을 800곳에서 15ms가 넘게 걸려, 따로 마련한 판에 네 걸음에 나눠 칠한 뒤 한꺼번에 바꾼다 (terrJob)
  if (S.terrKeys) return S.season === 0 ? terrJobStart() : territoryPatch();
  const best = S._best, ob = S.terrBox;
  // 영토는 고을 둘레에만 생기므로, 지도 전체를 지우지 않고 지난번에 칠한 네모 범위(S.terrBox)만 지운다
  if (ob) { for (let y = ob[1]; y <= ob[3]; y++) { const a = y * W + ob[0], b = y * W + ob[2] + 1; best.fill(1e9, a, b); S.owner.fill(-1, a, b); S.ownerSet.fill(-1, a, b); } }
  else { best.fill(1e9); S.owner.fill(-1); S.ownerSet.fill(-1); }
  let bx0 = W, by0 = H, bx1 = -1, by1 = -1; const keys = S.terrKeys = new Map();
  for (const s of S.sets.values()) {
    const R = s.rad = s.terrR = terrRad(s);
    const b = terrBoxOf(s.x, s.y, R); if (b[0] < bx0) bx0 = b[0]; if (b[1] < by0) by0 = b[1]; if (b[2] > bx1) bx1 = b[2]; if (b[3] > by1) by1 = b[3];
    rasterTerr(s, R, null); keys.set(s.id, [s.x, s.y, R, s.comp, s.fid]);
  }
  // 이번 범위와 지난 범위를 합쳐 쌓아 둔다: 화면은 다음에 그릴 때 이 범위만 다시 칠하고 비운다 (S.terrDirty)
  const nb = bx1 >= 0 ? [bx0, by0, bx1, by1] : null;
  for (const b of [ob, nb]) if (b) addDirty(b);
  S.terrBox = nb;
  S.terrVer = (S.terrVer || 0) + 1;
}
const TJ_PARTS = 4; let tjPool = null;
function terrJobStart() {
  if (S.tj) terrJobFinish(); // (만일을 위해) 하던 일감이 남아 있으면 마저 끝낸다
  const N = W * H, P = tjPool && tjPool[0].length === N ? tjPool : [new Float32Array(N), new Int16Array(N), new Int32Array(N)]; tjPool = null;
  P[0].fill(1e9); P[1].fill(-1); P[2].fill(-1);
  const list = []; for (const s of S.sets.values()) { s.terrR = s.rad = terrRad(s); list.push(s.id); }
  S.tj = { list, q: 0, b: P[0], o: P[1], s: P[2], keys: new Map(), bb: [W, H, -1, -1] };
  terrJob(0);
}
function terrJob(q) {
  const J = S.tj; if (!J || J.q !== q) return;
  const n = J.list.length, a = Math.ceil(n * q / TJ_PARTS), e = Math.ceil(n * (q + 1) / TJ_PARTS), tgt = [J.b, J.o, J.s], bb = J.bb;
  for (let k = a; k < e; k++) { const s = S.sets.get(J.list[k]); if (!s) continue; const R = s.terrR; rasterTerr(s, R, null, tgt); J.keys.set(s.id, [s.x, s.y, R, s.comp, s.fid]);
    const b = terrBoxOf(s.x, s.y, R); if (b[0] < bb[0]) bb[0] = b[0]; if (b[1] < bb[1]) bb[1] = b[1]; if (b[2] > bb[2]) bb[2] = b[2]; if (b[3] > bb[3]) bb[3] = b[3]; }
  J.q = q + 1; if (J.q >= TJ_PARTS) terrJobFinish();
}
function terrJobFinish() {
  const J = S.tj; if (!J) return; while (J.q < TJ_PARTS) { const q = J.q; terrJob(q); if (!S.tj) return; }
  S._best.set(J.b); S.owner.set(J.o); S.ownerSet.set(J.s); tjPool = [J.b, J.o, J.s]; delete S.tj;
  const ob = S.terrBox, nb = J.bb[2] >= 0 ? J.bb : null; for (const b of [ob, nb]) if (b) addDirty(b);
  S.terrBox = nb; S.terrKeys = J.keys; S.terrVer = (S.terrVer || 0) + 1;
  // 나눠 칠하는 동안 생기거나 없어지거나 주인이 바뀐 고을을 바로잡는다
  territoryPatch();
}
function territoryPatch() {
  const keys = S.terrKeys, boxes = [], seen = new Set();
  for (const s of S.sets.values()) {
    seen.add(s.id); if (s.terrR == null) s.terrR = s.rad = terrRad(s); // 올해 새로 생긴 고을은 지금 반경으로 시작
    const R = s.terrR, k = keys.get(s.id);
    if (k && k[0] === s.x && k[1] === s.y && k[2] === R && k[3] === s.comp && k[4] === s.fid) continue;
    if (k) boxes.push(terrBoxOf(k[0], k[1], k[2]));
    boxes.push(terrBoxOf(s.x, s.y, R)); keys.set(s.id, [s.x, s.y, R, s.comp, s.fid]);
  }
  for (const [id, k] of keys) if (!seen.has(id)) { boxes.push(terrBoxOf(k[0], k[1], k[2])); keys.delete(id); }
  if (!boxes.length) return;
  // 겹치는 네모는 하나로 합친다
  const merged = [];
  for (let b of boxes) { for (let i = 0; i < merged.length; i++) { const m = merged[i]; if (b[0] <= m[2] + 1 && b[2] >= m[0] - 1 && b[1] <= m[3] + 1 && b[3] >= m[1] - 1) { b = [Math.min(b[0], m[0]), Math.min(b[1], m[1]), Math.max(b[2], m[2]), Math.max(b[3], m[3])]; merged.splice(i, 1); i = -1; } } merged.push(b); }
  const best = S._best, sets = [...S.sets.values()];
  for (const b of merged) {
    for (let y = b[1]; y <= b[3]; y++) { const a = y * W + b[0], e = y * W + b[2] + 1; best.fill(1e9, a, e); S.owner.fill(-1, a, e); S.ownerSet.fill(-1, a, e); }
    for (const s of sets) { const R = s.terrR; if (s.x + R < b[0] || s.x - R > b[2] + 1 || s.y + R < b[1] || s.y - R > b[3] + 1) continue; rasterTerr(s, R, b); }
    // 화면의 경계선은 이웃 칸을 보고 정하므로 한 칸 넓혀 다시 칠하게 한다
    addDirty([Math.max(0, b[0] - 1), Math.max(0, b[1] - 1), Math.min(W - 1, b[2] + 1), Math.min(H - 1, b[3] + 1)]);
    const tb = S.terrBox; S.terrBox = tb ? [Math.min(tb[0], b[0]), Math.min(tb[1], b[1]), Math.max(tb[2], b[2]), Math.max(tb[3], b[3])] : b.slice();
  }
  S.terrVer = (S.terrVer || 0) + 1;
}

// ---------- weather ----------
const EVENTS = {
  drought: { name: '가뭄', left: [3, 6] }, cold: { name: '냉해', left: [3, 4] }, good: { name: '풍년', left: [3, 4] }, flood: { name: '홍수', left: [2, 2] }
};
function weatherStep() {
  const w = S.weather;
  if (w.ev) { w.ev.left--; if (w.ev.left <= 0) { log(EVENTS[w.ev.type].name + '이(가) 끝났다.', 'info'); w.ev = null; } }
  if (S.season === 0 && w.mode === 'natural' && !w.ev) {
    const r = rnd();
    let t = null; if (r < 0.09) t = 'drought'; else if (r < 0.15) t = 'cold'; else if (r < 0.23) t = 'good'; else if (r < 0.28) t = 'flood';
    if (t) { const L = EVENTS[t].left; w.ev = { type: t, left: L[0] + Math.floor(rnd() * (L[1] - L[0] + 1)) }; log('온 땅에 ' + EVENTS[t].name + '이(가) 들었다.', t === 'good' ? 'good' : 'bad'); news(t === 'good' ? 'good' : 'disaster', '온 땅에 ' + EVENTS[t].name, { drought: '비가 내리지 않아 논밭이 갈라진다. 저수지와 곳간이 없는 마을이 위태롭다.', cold: '때아닌 냉해가 들어 곡식이 얼었다. 올해 수확이 크게 줄 전망이다.', good: '날씨가 고르고 비가 알맞아 올해는 큰 풍년이 예상된다.', flood: '큰비로 강이 넘쳐 들녘이 잠겼다.' }[t]); }
    else if (rnd() < 0.05 && S.sets.size) { const s = pick([...S.sets.values()]); addZone(s.x, s.y, 12, 'plague', 3); log(setName(s) + ' 일대에 역병이 돈다.', 'bad'); news('disaster', setName(s) + ' 일대에 역병', '열병이 번져 사람들이 쓰러지고 있다. 인근 마을로 번질 우려가 크다.', s.x, s.y); }
  }
  let m = 1, d = 0;
  if (w.mode === 'abundant') m = 1.55; else if (w.mode === 'poor') m = 0.5; else if (w.mode === 'drought') d = 1;
  else if (w.ev) { if (w.ev.type === 'drought') d = 0.85; else if (w.ev.type === 'cold') m = 0.55; else if (w.ev.type === 'good') m = 1.35; else if (w.ev.type === 'flood') m = 0.8; }
  w.mult = m; w.drought = d;
  for (const z of S.zones) z.left--; S.zones = S.zones.filter(z => z.left > 0);
}
function addZone(x, y, r, type, left) {
  for (const z of S.zones) if (z.type === type && Math.hypot(z.x - x, z.y - y) < r * 0.4) { z.left = Math.max(z.left, left || 8); return z; }
  const z = { x, y, r, type, left: left || 8 }; S.zones.push(z); return z;
}
function localWeather(s) {
  let m = S.weather.mult, d = S.weather.drought, plague = false;
  for (const z of S.zones) if (Math.hypot(z.x - s.x, z.y - s.y) < z.r) {
    if (z.type === 'bless') m *= 1.5; else if (z.type === 'curse') { d = Math.max(d, 0.95); m *= 0.8; } else if (z.type === 'plague') plague = true;
  }
  return { m, d, plague };
}

