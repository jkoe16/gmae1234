'use strict';
// 한반도 월드박스 시뮬레이션 — 세력·체제·특성·정책·왕·외교·반란
// sim/ 폴더의 파일들은 번호 순서대로 불러오며, 같은 전역 범위를 함께 쓴다 (index.html 참고).
// ---------- factions ----------
function pickGov(f) {
  const r = rnd(); const a = f.ag;
  if (a > 0.65) return r < 0.5 ? 'junta' : (r < 0.85 ? 'despot' : 'clan');
  if (a > 0.4) return r < 0.3 ? 'despot' : (r < 0.55 ? 'junta' : (r < 0.8 ? 'civil' : 'clan'));
  return r < 0.5 ? 'civil' : (r < 0.7 ? 'clan' : (r < 0.9 ? 'despot' : 'junta'));
}
const TRAITS = { brave: '용맹', kind: '인자', wise: '현명', greedy: '탐욕', cunning: '교활' };
const FTRAITS = {
  farm: ['농경', '가을 수확 +15%'],
  trade: ['상업', '상업과 교역 수입 +25%'],
  martial: ['상무', '군대 전투력 +12% · 민심이 조금씩 닳는다'],
  build: ['축성', '성벽·망루·장성 비용 -30% · 성 방어 +10%'],
  sea: ['해양', '항구와 조선소를 일찍 짓고 배 값 -25%'],
  fertile: ['다산', '인구가 더 빨리 는다'],
  hardy: ['강인', '기근과 역병 피해 -40%'],
  devout: ['신앙', '민심이 두텁고 요괴 피해가 절반'],
  horse: ['기마', '기병 +8% · 행군 속도 +10%'],
  archer: ['궁술', '화살 생산 +40% · 궁병 +6%'],
  warlike: ['호전', '싸움을 즐긴다 · 호전성 +20'],
  peaceful: ['평화', '싸움을 꺼리고 화친과 연맹을 잘 맺는다']
};
const FT_CLASH = { warlike: 'peaceful', peaceful: 'warlike' };
const FT_BASE = 2, FT_MAX = Object.keys(FTRAITS).length - 1;
function ft(f, k) { return !!(f && f.traits && f.traits.indexOf(k) >= 0); }
function rollFTraits(f, x, y, keep) {
  const w = {}; for (const k in FTRAITS) w[k] = 1;
  if (y != null) {
    const lat = GEO.LAT0 - y / H * (GEO.LAT0 - GEO.LAT1); const i = Math.floor(y) * W + Math.floor(x);
    if (lat > 39.2) { w.horse += 2; w.hardy += 1; }
    if (T.cdist[i] <= 3) { w.sea += 2.5; w.trade += 0.5; }
    if (T.comp[i] !== T.mainComp) w.sea += 3;
    if (T.elev[i] > 0.4) { w.build += 1.5; w.archer += 1; }
    if (T.fert[i] > 0.45) { w.farm += 1.5; w.fertile += 1; }
    if (T.hanD[i] >= 0 && T.hanD[i] <= HAN_R) { w.farm += 1; w.trade += 1.5; }
  }
  if (f.ag > 0.65) w.warlike += 1.5; else if (f.ag < 0.35) w.peaceful += 1.5;
  f.traits = (keep || []).slice();
  while (f.traits.length < FT_BASE) {
    let t = 0; for (const k in w) if (f.traits.indexOf(k) < 0 && f.traits.indexOf(FT_CLASH[k]) < 0) t += w[k];
    let r = rnd() * t, got = null;
    for (const k in w) { if (f.traits.indexOf(k) >= 0 || f.traits.indexOf(FT_CLASH[k]) >= 0) continue; r -= w[k]; if (r <= 0) { got = k; break; } }
    if (!got) break; f.traits.push(got);
  }
}
function ftNames(f) { return (f.traits || []).map(k => FTRAITS[k][0]).join('·'); }
function toggleTrait(fid, k) {
  const f = S.facs.get(fid); if (!f || f.bandit || !FTRAITS[k]) return { err: '없는 특성입니다.' };
  f.traits = f.traits || []; const [x, y] = capXY(f);
  if (ft(f, k)) {
    f.traits = f.traits.filter(t => t !== k);
    log('신의 뜻으로 ' + Sim_facName(f) + '에서 ' + FTRAITS[k][0] + '의 기풍이 사라졌다.', 'epic');
    news('god', Sim_facName(f) + ', ' + FTRAITS[k][0] + '의 기풍을 잃다', '하늘이 ' + f.base + ' 사람들의 마음에서 ' + FTRAITS[k][0] + '의 기풍을 거두어 갔다.', x, y);
    return { on: false };
  }
  const cl = FT_CLASH[k]; let msg2 = '';
  if (cl && ft(f, cl)) { f.traits = f.traits.filter(t => t !== cl); msg2 = ' ' + FTRAITS[cl][0] + '의 기풍은 사라졌다.'; }
  f.traits.push(k);
  log('신의 뜻으로 ' + Sim_facName(f) + '에 ' + FTRAITS[k][0] + '의 기풍이 깃들었다.' + msg2, 'epic');
  news('god', Sim_facName(f) + '에 ' + FTRAITS[k][0] + '의 기풍', '하늘이 ' + f.base + ' 사람들에게 ' + FTRAITS[k][0] + '의 기풍을 내렸다. ' + FTRAITS[k][1] + '.' + msg2, x, y);
  return { on: true };
}
const GTRAITS = {
  valiant: ['용맹', '공격 +10% · 앞장서다 전사할 위험이 조금 크다'],
  strategist: ['지략', '공격 +6% · 매복을 당해도 덜 흔들린다'],
  beloved: ['덕장', '출정 사기 +10 · 싸움에서 사기가 덜 꺾인다'],
  prodigy: ['천재', '경험을 50% 더 빨리 쌓는다'],
  lucky: ['천운', '전사할 확률이 절반이다'],
  plunder: ['약탈', '약탈해 오는 곡식과 가축이 많다'],
  siege: ['공성', '성과 장성을 더 빨리 무너뜨린다'],
  logistic: ['병참', '군량이 절반만 줄어든다'],
  cruel: ['잔혹', '점령한 성을 피로 물들이고 적의 민심을 꺾는다'],
  coward: ['겁쟁이', '사기가 꺾이면 일찍 물러나 목숨을 건진다']
};
const GT_CLASH = { valiant: 'coward', coward: 'valiant' };
const GT_BASE = 2, GT_MAX = Object.keys(GTRAITS).length - 1;
function gt(c, k) { return !!(c && c.traits && c.traits.indexOf(k) >= 0); }
function toggleGTrait(aid, k) {
  const a = S.armies.find(x => x.id === aid); if (!a || !a.cmd || !GTRAITS[k]) return { err: '없는 특성입니다.' };
  const g = a.cmd; g.traits = g.traits || []; const F = S.facs.get(a.fid); const who = (F ? (F.bandit ? '도적떼' : F.base) + '의 ' : '') + g.title + ' ' + g.name;
  if (gt(g, k)) {
    g.traits = g.traits.filter(t => t !== k); if (!g.king) refreshGen(g);
    log('신의 뜻으로 ' + who + '에게서 ' + GTRAITS[k][0] + '의 기질이 사라졌다.', 'epic');
    news('god', who + ', ' + GTRAITS[k][0] + '의 기질을 잃다', '하늘이 ' + who + '에게서 ' + GTRAITS[k][0] + '의 기질을 거두어 갔다.', a.x, a.y);
    return { on: false };
  }
  const cl = GT_CLASH[k]; let msg2 = '';
  if (cl && gt(g, cl)) { g.traits = g.traits.filter(t => t !== cl); msg2 = ' ' + GTRAITS[cl][0] + '의 기질은 사라졌다.'; }
  g.traits.push(k); if (!g.king) refreshGen(g);
  log('신의 뜻으로 ' + who + '에게 ' + GTRAITS[k][0] + '의 기질이 깃들었다.' + msg2, 'epic');
  news('god', who + '에게 ' + GTRAITS[k][0] + '의 기질', '하늘이 ' + who + '에게 ' + GTRAITS[k][0] + '의 기질을 내렸다. ' + GTRAITS[k][1] + '.' + msg2, a.x, a.y);
  return { on: true };
}
function rollGTraits(g, f) {
  const w = { valiant: 1, strategist: 1, beloved: 1, prodigy: 0.6, lucky: 0.5, plunder: 0.8, siege: 0.8, logistic: 0.8, cruel: 0.6, coward: 0.5 };
  if (f) { if (f.gov === 'junta') { w.valiant += 0.8; w.cruel += 0.4; } if (f.gov === 'civil') { w.strategist += 0.6; w.beloved += 0.6; } if (f.gov === 'clan') w.logistic += 0.6; if (ft(f, 'martial')) w.valiant += 0.6; if (ft(f, 'build')) w.siege += 0.6; if (f.bandit) { w.plunder += 2; w.cruel += 1; } }
  const n = GT_BASE; g.traits = [];
  for (let q = 0; q < n; q++) {
    let t = 0; for (const k in w) if (g.traits.indexOf(k) < 0 && g.traits.indexOf(GT_CLASH[k]) < 0) t += w[k];
    let r = rnd() * t;
    for (const k in w) { if (g.traits.indexOf(k) >= 0 || g.traits.indexOf(GT_CLASH[k]) >= 0) continue; r -= w[k]; if (r <= 0) { g.traits.push(k); break; } }
  }
}
// ---------- 민심 ----------
// 민심은 0까지 내려갈 수 있다. 다만 낮을수록 떨어지는 힘이 덜 먹혀서(바닥 저항) 0에 닿기는 매우 어렵다:
// 민심 32 이상에서는 그대로, 20에서는 67%, 10에서는 38%, 0 근처에서는 9%만 떨어진다.
function loyDamp(l) { return clamp(0.09 + l / 34, 0.09, 1); }
function loyHit(f, x) { if (!f) return; f.loyalty = Math.max(0, f.loyalty - x * loyDamp(f.loyalty)); }
const CRISIS_KING = ['성난 백성이 궁궐 문을 부수고 들어와 시해되었다.', '근위대마저 등을 돌려 붙잡힌 뒤 폐위되어 처형되었다.', '민란을 피해 도성을 빠져나가다 성난 무리에게 붙잡혀 죽었다.', '굶주린 백성이 불 지른 궁궐에서 빠져나오지 못하고 승하했다.'];
// 민심 0: 대위기. 왕이 죽거나(시해·폐위) 나라가 여러 갈래로 쪼개지는 대내전이 난다. 끝나면 20년 동안 회복기를 받는다.
function loyaltyCrisis(f) {
  f.crisisAt = S.year; f.recover = S.year + 20; S.crises = (S.crises || 0) + 1;
  const sets = setsOf(f), [x, y] = capXY(f);
  const coupP = ({ junta: 0.55, despot: 0.45, civil: 0.3, clan: 0.3 })[f.gov] || 0.35;
  if (sets.length < 6 || rnd() < coupP) {
    const old = f.king ? f.king.name : '왕'; const why = pick(CRISIS_KING);
    crown(f, '민란으로 ' + (why.indexOf('폐위') >= 0 ? '폐위' : '시해'));
    f.treasury *= 0.5; if (f.gov === 'despot' && rnd() < 0.5) f.gov = 'junta'; else if (f.gov === 'junta' && rnd() < 0.3) f.gov = 'civil';
    initPol(f); f.pol.tax = 0; f.pol.relief = 1; f.loyalty = 38;
    const msg = '민심이 바닥까지 떨어진 ' + f.base + ' 왕국에서 ' + old + '이(가) ' + why + ' 새 왕 ' + f.king.name + '이(가) 대사면과 조세 감면을 선포하고 ' + GOV[f.gov].name + ' 체제로 나라를 추스른다.';
    log(msg, 'bad'); news('coup', f.base + ' 왕국, 민란으로 ' + old + ' 최후', msg, x, y); deed(f, '민란으로 선왕 ' + old + ' 최후, 즉위');
  } else {
    // 대내전: 도성에서 먼 고을부터 두세 갈래로 떨어져 나간다 (도성 밖 고을의 최대 45%, 성도 함께 넘어간다)
    const cap = S.sets.get(f.capital) || sets[0]; const rest = sets.filter(s => s !== cap).sort((a, b) => dist(b, cap) - dist(a, cap));
    const nGroups = rest.length >= 14 ? 3 : 2, lim = Math.max(2, Math.floor(rest.length * 0.45)); const taken = new Set(), made = [];
    for (let g = 0; g < nGroups && taken.size < lim; g++) {
      const seed = rest.find(s => !taken.has(s.id) && (!made.length || made.every(m => dist(s, m.seed) > 14))) || rest.find(s => !taken.has(s.id)); if (!seed) break;
      const nf = newFaction(seed.base, seed.x, seed.y, (f.traits && f.traits.length && rnd() < 0.6) ? [pick(f.traits)] : []); nf.ag = 0.45 + rnd() * 0.45; nf.culture = seed.cult || cultureAt(seed.x, seed.y);
      let c = 0; const per = Math.ceil(lim / nGroups);
      for (const s of rest.slice().sort((a, b) => dist(a, seed) - dist(b, seed))) { if (c >= per || taken.size >= lim) break; if (taken.has(s.id) || (c > 0 && dist(s, seed) > 22)) continue; s.fid = nf.id; s.morale = Math.max(s.morale, 60); taken.add(s.id); c++; }
      f.war[nf.id] = S.year; nf.war[f.id] = S.year; f.hostile[nf.id] = 30; nf.hostile[f.id] = 30; made.push({ nf, seed, c });
    }
    if (f.king && rnd() < 0.25) { const old = f.king.name; crown(f, '내전 중 시해'); log(f.base + ' 왕국의 ' + old + '이(가) 내전의 혼란 속에 시해되었다.', 'bad'); }
    f.loyalty = 40;
    const msg = '민심이 바닥까지 떨어진 ' + f.base + ' 왕국이 ' + made.length + '갈래로 쪼개졌다. ' + made.map(m => setName(m.seed) + ' 일대 ' + m.c + '곳(' + m.nf.base + ')').join(', ') + '이(가) 왕조에 맞서 일어섰다. 남은 조정은 대사면을 내리고 민심을 추스른다.';
    log(msg, 'bad'); news('rebel', f.base + ' 왕국, 대내전 발발', msg, x, y); deed(f, '대내전 (' + made.length + '갈래 분열)');
    S.dirty = true; rebuildByFac();
  }
}
// 민심 수습책: 민심이 20 아래면 왕이 나라 곳간을 열어 대사면·조세 감면을 내린다 (6년에 한 번)
function loyaltyRelief(f) {
  if (f.loyalty >= 20 || f.treasury < 120 || (f.reliefAt && S.year - f.reliefAt < 6)) return;
  const low = f.loyalty; const spend = Math.max(100, f.treasury * 0.4); f.treasury -= spend; f.reliefAt = S.year;
  const gain = Math.min(12, 6 + spend / 150); f.loyalty = Math.min(100, f.loyalty + gain);
  const [x, y] = capXY(f); const msg = f.base + ' 왕국이 나라 곳간을 열어 대사면과 조세 감면을 내렸다. 민심이 ' + Math.round(gain) + '만큼 돌아섰다.';
  log(msg, 'good'); if (low < 10) news('policy', f.base + ' 왕국, 민심 수습책', msg, x, y);
}
const POLS = { tax: ['경세', '평세', '중과세'], draft: ['모병', '징병', '총동원'], stance: ['수성', '균형', '팽창'], relief: ['끔', '켬'], farm: ['끔', '켬'] };
const POL_NAME = { tax: '조세', draft: '병역', stance: '대외 기조', relief: '진휼', farm: '권농' };
const POL_FX = {
  tax: ['세 부담을 덜어 민심을 달랜다.', '통상의 세율을 유지한다.', '국고를 채우려 세금을 크게 거둔다.'],
  draft: ['직업 군인 위주로 병력을 줄인다.', '장정을 징발해 병력을 유지한다.', '총동원령을 내려 장정을 대거 징발한다.'],
  stance: ['성을 지키는 데 힘을 모은다.', '방비와 공세의 균형을 취한다.', '영토를 넓히겠다고 선언했다.'],
  relief: ['흉년에도 곳간을 열지 않는다.', '흉년에는 국고를 풀어 백성을 구휼한다.'],
  farm: ['권농 정책을 거둔다.', '농기구와 종자를 나눠 주며 농사를 권한다.']
};
const KING_FAMOUS = ['동명', '유리', '대무신', '태조', '고국천', '미천', '광개토', '장수', '평원', '영양', '온조', '다루', '고이', '근초고', '근구수', '침류', '동성', '무령', '성', '위덕', '의자', '혁거세', '내물', '지증', '법흥', '진흥', '진평', '무열', '문무', '수로', '거등', '시조'];
function newKing(f) {
  const free = KING_FAMOUS.filter(n => !S.kingUsed.has(n)); const nm = free.length && rnd() < 0.8 ? pick(free) : pick(SY1) + pick(SY2); S.kingUsed.add(nm); if (S.kingUsed.size > 40) S.kingUsed.clear();
  return { name: nm + '왕', age: 20 + Math.floor(rnd() * 12), since: S.year, trait: pick(Object.keys(TRAITS)) };
}
function endReign(f, cause) {
  const k = f.king; if (!k) return; f.kings = f.kings || [];
  f.kings.push({ name: k.name, from: k.since, to: S.year, trait: k.trait, age: k.age, cause: cause || '왕위를 물려줌', deeds: (k.deeds || []).slice(), conq: k.conq || 0, lost: k.lost || 0, wins: k.wins || 0, led: k.led || 0, peak: Math.round(k.peak || 0), peakN: k.peakN || 0, gov: f.gov });
  if (f.kings.length > 60) f.kings.splice(1, 1);
  f.past.push({ name: k.name, from: k.since, to: S.year, trait: k.trait }); if (f.past.length > 8) f.past.shift();
}
function deed(f, text) { text = josa(text); if (!f || !f.king) return; const d = f.king.deeds || (f.king.deeds = []); const t = S.year + '년 ' + text; const last = d[d.length - 1]; if (last) { const m = last.match(/^(.*?)(?: ×(\d+))?$/); if (m[1] === t) { d[d.length - 1] = t + ' ×' + ((+m[2] || 1) + 1); return; } } if (d.length >= 14) d.splice(3, 1); d.push(t); }
function crown(f, cause) { if (f.king) endReign(f, cause); f.king = newKing(f); f.king.deeds = []; return f.king; }
function kingFall(f, where, how) {
  if (!f || !f.king) return; const old = f.king.name; const [cx, cy] = capXY(f);
  crown(f, how || ('전사 · ' + where)); loyHit(f, 18);
  const msg = f.base + ' 왕국의 ' + old + '이(가) ' + where + (how ? '' : '에서 전사했다') + '. ' + f.king.name + '이(가) 급히 왕위에 올랐다. 나라가 크게 흔들린다.';
  log(msg, 'epic'); news('succ', f.base + ' 왕국, ' + old + ' ' + (how ? '최후' : '전사'), msg, cx, cy);
}
function initPol(f) { const g = f.gov; f.pol = { tax: ({ despot: 2, junta: 1, civil: 0, clan: 0 })[g] ?? 1, draft: ({ despot: 1, junta: 2, civil: 0, clan: 1 })[g] ?? 1, stance: f.ag > 0.65 ? 2 : (f.ag < 0.35 ? 0 : 1), relief: g === 'civil' ? 1 : 0, farm: g === 'civil' ? 1 : 0 }; }
function taxRate(f) { return GOV[f.gov].tax * [0.6, 1, 1.5][f.pol.tax] * (f.king && f.king.trait === 'greedy' ? 1.15 : 1); }
function farmPol(f) { return (f && f.rank === 3 && f.pol) ? (f.pol.farm ? 1.08 : 1) * (f.king && f.king.trait === 'wise' ? 1.05 : 1) : 1; }
function capXY(f) { const c = S.sets.get(f.capital) || setsOf(f)[0]; return c ? [c.x, c.y] : [null, null]; }
function sfx(type, x, y) { if (S.sfx && S.sfx.length < 40) S.sfx.push({ type, x, y }); }
// 연표에 남길 큰 사건 (건국·멸망·합병·정변·반란·왕위·한강·개척·평화·재난·황당한 죽음)
const CHRON_K = { trial: 1, oracle: 1, found: 1, end: 1, merge: 1, coup: 1, rebel: 1, succ: 1, han: 1, colony: 1, peace: 1, disaster: 1, absurd: 1, culture: 1 };
function news(k, head, body, x, y) { head = josa(head); body = josa(body); if (CHRON_K[k]) { const C = S.chron || (S.chron = []); C.push({ yr: S.year, s: S.season, k, head, x, y }); if (C.length > 800) C.splice(0, C.length - 800); } const snd = { war: 'horn', found: 'gong', fall: 'gong', beast: 'roar', god: 'chime', trial: 'chime', coup: 'gong', end: 'gong' }[k]; if (snd) sfx(snd, x, y); S.news.push({ id: ++S.nidc, yr: S.year, s: S.season, k, head, body, x, y }); if (S.news.length > 240) S.news.shift(); }
function applyPolicy(f, key, val, by) {
  if (f.rank !== 3 || !f.pol || !POLS[key] || val < 0 || val >= POLS[key].length || f.pol[key] === val) return false;
  f.pol[key] = val; const [x, y] = capXY(f); const txt = POL_NAME[key] + ' ' + POLS[key][val];
  if (f.king) f.king.pol = (f.king.pol || 0) + 1;
  log(f.base + ' 왕국이 ' + txt + ' 정책을 ' + (by === 'god' ? '신의 뜻으로 ' : '') + '발표했다.', 'epic');
  news('policy', f.base + ' 왕국, ' + (by === 'god' ? '신탁에 따른 ' : '') + '정책 발표', POL_NAME[key] + ': ' + POLS[key][val] + '. ' + POL_FX[key][val], x, y); return true;
}
function aiPolicy(f) {
  if (f.rank !== 3 || !f.pol) return;
  const p = f.pol, warring = Object.keys(f.war).length > 0; let starving = 0; for (const s of setsOf(f)) if (s.starve > 0) starving++;
  // 민심이 25 아래면 해마다 반드시 민심부터 챙긴다 (세금·병역을 낮추고, 진휼을 켜고, 팽창을 거둔다)
  if (f.loyalty < 25) { const fix = []; if (p.tax > 0) fix.push(['tax', p.tax - 1]); if (p.draft > 0) fix.push(['draft', p.draft - 1]); if (!p.relief) fix.push(['relief', 1]); if (p.stance === 2) fix.push(['stance', 1]); if (fix.length) { const [k, v] = fix[0]; applyPolicy(f, k, v, 'ai'); return; } }
  if (rnd() > 0.3) return;
  const c = [];
  if (f.treasury < 40 && p.tax < 2) c.push(['tax', p.tax + 1]);
  if (f.loyalty < 38 && p.tax > 0) c.push(['tax', p.tax - 1]);
  if (f.loyalty < 38 && p.draft > 0) c.push(['draft', p.draft - 1]);
  if (warring && p.draft < 2 && f.loyalty > 50) c.push(['draft', p.draft + 1]);
  if (!warring && p.draft > 1) c.push(['draft', p.draft - 1]);
  if (starving >= 2 && !p.relief) c.push(['relief', 1]);
  if (!starving && p.relief && f.treasury < 60) c.push(['relief', 0]);
  if (f.treasury > 300 && !p.farm) c.push(['farm', 1]);
  if (f.treasury < 30 && p.farm) c.push(['farm', 0]);
  if (warring && p.stance === 0 && f.ag > 0.5) c.push(['stance', 1]);
  if (!warring && f.pop > 500 && p.stance < 2 && f.ag > 0.5) c.push(['stance', 2]);
  if (!c.length && rnd() < 0.12) { const k = pick(['tax', 'draft', 'stance', 'relief', 'farm']); const v = clamp(p[k] + (rnd() < 0.5 ? -1 : 1), 0, POLS[k].length - 1); if (v !== p[k]) c.push([k, v]); }
  if (c.length) { const [k, v] = pick(c); applyPolicy(f, k, v, 'ai'); }
}
function declareWar(f, tf, why) {
  if (!f || !tf || f.bandit || tf.bandit) return;
  if (f.war[tf.id]) return; f.war[tf.id] = S.year; tf.war[f.id] = S.year; f.hostile[tf.id] = 30; tf.hostile[f.id] = 30;
  if (f.rank >= 2 && tf.rank >= 2 && (f.rank === 3 || tf.rank === 3)) { const [x, y] = capXY(f); news('war', f.base + ' ' + RANKS[f.rank] + ', ' + tf.base + ' ' + RANKS[tf.rank] + '에 선전포고', why + ' ' + f.base + '와(과) ' + tf.base + '의 전쟁이 시작되었다. (인구 ' + Math.round(f.pop) + ' 대 ' + Math.round(tf.pop) + ')', x, y); }
}
function makePeace(f, o) {
  delete f.war[o.id]; delete o.war[f.id]; delete f.hostile[o.id]; delete o.hostile[f.id];
  const yrs = Math.round((6 + Math.floor(rnd() * 8)) * ((livingTalent(f, 'dip') || livingTalent(o, 'dip')) ? 1.5 : 1)); f.truce[o.id] = S.year + yrs; o.truce[f.id] = S.year + yrs;
  for (const a of S.armies) { const t = S.sets.get(a.tid); if (a.kind === 'cut' || (t && ((a.fid === f.id && t.fid === o.id) || (a.fid === o.id && t.fid === f.id)))) if (a.fid === f.id || a.fid === o.id) if (a.state === 'march' || a.state === 'siege' || a.state === 'hold' || a.state === 'blockade' || a.state === 'breach' || a.state === 'melee') { a.state = 'return'; a.hidden = false; } }
  if (f.rank >= 2 && o.rank >= 2 && (f.rank === 3 || o.rank === 3)) { const [x, y] = capXY(f); news('peace', f.base + '와(과) ' + o.base + ', 평화협정 체결', '두 나라는 ' + yrs + '년간 서로 병사를 거두기로 했다.', x, y); }
  else log(f.base + '와(과) ' + o.base + '이(가) 화친했다.', 'good');
  deed(f, o.base + '와(과) 화친'); deed(o, f.base + '와(과) 화친');
}
function warYear(f) {
  for (const k of Object.keys(f.war)) {
    const o = S.facs.get(+k); if (!o || o.bandit) { delete f.war[k]; continue; } if (f.id > o.id) continue;
    if (S.oracle && S.oracle.kind === 'take' && ((S.oracle.fid === f.id && S.oracle.tfid === o.id) || (S.oracle.fid === o.id && S.oracle.tfid === f.id))) continue; // 신탁을 받든 전쟁은 스스로 거두지 않는다
    if (S.trial && !S.trial.res && S.trial.foe != null && ((S.trial.fid === f.id && S.trial.foe === o.id) || (S.trial.fid === o.id && S.trial.foe === f.id))) continue; // 나라 지키기 시험: 몰아붙이는 적은 스스로 물러나지 않는다 (신탁으로 화친은 된다)
    const yrs = S.year - f.war[k]; const ex = yrs * 0.06 + (f.rank === 3 && f.loyalty < 40 ? 0.12 : 0) + (o.rank === 3 && o.loyalty < 40 ? 0.12 : 0) + (f.rank === 3 && f.loyalty < 20 ? 0.15 : 0) + (o.rank === 3 && o.loyalty < 20 ? 0.15 : 0);
    const opOn = S.ops.some(op => !op.done && op.kind !== 'colony' && ((op.fid === f.id && op.tfid === o.id) || (op.fid === o.id && op.tfid === f.id))); // 큰 작전이 진행 중이면 화친을 미룬다
    if (yrs >= 2 && rnd() < (opOn ? 0.35 : 1) * (0.06 + ex + (ft(f, 'peaceful') || ft(o, 'peaceful') ? 0.06 : 0) - (ft(f, 'warlike') && ft(o, 'warlike') ? 0.03 : 0)) * ((livingTalent(f, 'dip') || livingTalent(o, 'dip')) ? 1.5 : 1)) makePeace(f, o);
  }
  for (const k of Object.keys(f.truce)) if (f.truce[k] <= S.year) delete f.truce[k];
}
function setPolicy(fid, key, val) { const f = S.facs.get(fid); return f ? applyPolicy(f, key, val, 'god') : false; }
function facStep(f) {
  if (f.bandit) { banditFac(f); return; }
  const sets = setsOf(f);
  f.n = sets.filter(s => !s.outpost).length; f.pop = 0; let maxPop = 0, foodSum = 0, popNC = 0;
  for (const s of sets) { f.pop += s.pop; maxPop = Math.max(maxPop, s.pop); if (!s.castle) { foodSum += s.food; popNC += s.pop; } }
  f.food = foodSum;
  f.gdp = 0; for (const s of sets) f.gdp += s.gdp || 0; f.gdpPc = f.gdp / Math.max(1, f.pop);
  { let mtax = 0; const rate = f.rank === 3 && f.gov ? taxRate(f) * 0.6 : (f.rank >= 1 ? 0.06 : 0.03);
    for (const s of sets) if (!s.castle && !s.cut && s.taxBase) { const t = Math.min(s.wealth, s.taxBase * rate); s.wealth -= t; mtax += t; }
    if (livingTalent(f, 'pol')) mtax *= 1.5;
    f.mtax = mtax; f.treasury = (f.treasury || 0) * (f.treasury > 400 ? 0.95 : 0.98) + mtax; }
  if (f.treasury > 700 && sets.length) { const inv = (f.treasury - 700) * 0.12; f.treasury -= inv; const civ = sets.filter(s => !s.castle); const tp = civ.reduce((x, s) => x + s.pop, 0) || 1; for (const s of civ) s.wealth += inv * s.pop / tp; f.invest = inv; } else f.invest = 0;
  for (const k in f.hostile) { f.hostile[k]--; if (f.hostile[k] <= 0) delete f.hostile[k]; }
  let r = (f.n >= 2 || maxPop >= 40) ? 1 : 0;
  if (f.n >= 3 && f.pop >= 130) r = 2;
  // 왕국: 땅이 넓어져 세력마다 고을이 많아졌으므로 문턱을 높인다 (예전 6곳·380명이면 세력 대부분이 왕국이 되었다. 점검해 보니 8곳·520명도 세력 3곳 중 2곳이 왕국이었다)
  if (f.n >= 12 && f.pop >= 800) r = 3;
  if (f.rank === 3 && f.n >= 8 && f.pop >= 520) r = 3;
  else if (f.rank === 2 && f.n >= 2 && f.pop >= 90 && r < 2) r = 2;
  const prev = f.rank;
  if (r !== prev) {
    f.rank = r;
    if (r > prev) {
      if (r === 3) {
        f.gov = f.gov || pickGov(f); crown(f); initPol(f); f.loyalty = 65; deed(f, facName(f) + ' 건국');
        log(facName(f) + '이(가) 건국되었다! ' + f.king.name + '이(가) 즉위하고 ' + GOV[f.gov].name + '이(가) 열렸다.', 'epic');
        { const [cx, cy] = capXY(f); news('found', facName(f) + ' 건국', f.king.name + '(' + TRAITS[f.king.trait] + ')이(가) 즉위하고 ' + GOV[f.gov].name + '이(가) 열렸다. 영토는 ' + f.n + '곳, 백성은 ' + Math.round(f.pop) + '명이다.', cx, cy); }
      } else if (r === 2) log(f.base + ' 세력이 여러 마을을 아우르는 연맹을 이루었다.', 'good');
      else if (r === 1 && prev === 0 && S.sets.size > 3) log(f.base + ' 부족이 마을로 자리 잡았다.', 'info');
    } else {
      log(f.base + ' ' + RANKS[prev] + '이(가) 쇠하여 ' + RANKS[r] + '(으)로 물러났다.', 'bad');
      if (r < 3) { endReign(f, '나라가 쇠하여 왕호를 잃음'); f.king = null; }
    }
  }
  // capital
  if (f.rank >= 2) {
    let cap = null; for (const s of sets) if (!s.castle && (!cap || s.pop > cap.pop)) cap = s;
    for (const s of sets) s.capital = false;
    if (cap) { cap.capital = true; f.capital = cap.id; }
  } else for (const s of sets) s.capital = false;
  f.castles = sets.filter(s => s.castle && !s.outpost).length;
  if (f.rank === 2 && S.season === 1 && f.treasury >= 400 && (Object.keys(f.war).length || Object.keys(f.hostile).length) && rnd() < 0.04) planWall(f, sets);
  if (S.season === 0) warYear(f);
  if (f.rank === 3) {
    const g = GOV[f.gov]; let tax = 0;
    for (const s of sets) if (!s.castle && !s.cut) { const sur = Math.max(0, s.food - s.pop * 3); const t = sur * taxRate(f); s.food -= t; tax += t; }
    f.treasury = f.treasury * 0.97 + tax; if (f.pol.farm) f.treasury = Math.max(0, f.treasury - 6);
    const avgRes = popNC ? foodSum / popNC : 0;
    let dl = Math.min(0.6, sets.filter(o => o.landmark).length * 0.12) + (livingTalent(f, 'pol') ? 0.45 : 0) + (ft(f, 'devout') ? 0.3 : 0) - (ft(f, 'martial') ? 0.1 : 0) + clamp((avgRes - 2.5) * 0.5, -3, 0.8) + g.loy - taxRate(f) * 5 - Math.min(3, Math.max(0, f.n - 8) * 0.07) + (f.king && f.king.trait === 'kind' ? 0.3 : 0) - (f.king && f.king.trait === 'greedy' ? 0.2 : 0) - (f.pol.draft === 2 ? 0.5 : 0) + (f.pol.relief ? 0.2 : 0) + clamp((f.gdpPc - 6) * 0.08, -0.3, 0.5) + (sets.some(o => o.han) ? 0.3 : 0);
    if (dl < 0) dl *= loyDamp(f.loyalty); // 바닥 저항
    if (f.loyalty < 30) dl += 0.25 + (Object.keys(f.war).length ? 0 : 0.25) + (f.loyalty < 10 ? 0.15 : 0); // 낮으면 백성이 스스로 안정을 찾는 힘
    if (f.recover > S.year) dl += 0.4; // 대위기 뒤 20년 회복기
    const before = f.loyalty; f.loyalty = clamp(f.loyalty + dl, 0, 100);
    if (before >= 6 && f.loyalty < 6 && (!f.warnAt || S.year - f.warnAt >= 10)) { f.warnAt = S.year; const [wx, wy] = capXY(f); news('rebel', f.base + ' 왕국, 민심이 바닥으로', f.base + ' 왕국의 민심이 ' + Math.round(f.loyalty) + '까지 떨어졌다. 이대로 0이 되면 왕이 쫓겨나거나 나라가 쪼개질 수 있다.', wx, wy); }
    if (f.loyalty <= 0.5 && (!f.crisisAt || S.year - f.crisisAt >= 25)) loyaltyCrisis(f);
    else if (f.loyalty < (f.gov === 'clan' ? 35 : 18) && (!f.rebelAt || S.year - f.rebelAt >= 15)) rebellion(f); // (예전엔 반란 뒤 15년 동안 민심이 24 아래로 내려가지 않게 막았다)
    if (S.season === 0) loyaltyRelief(f);
    if (f.king) { if (f.pop > (f.king.peak || 0)) f.king.peak = f.pop; if (f.n > (f.king.peakN || 0)) f.king.peakN = f.n; }
    if (S.season === 0) { kingYear(f); aiPolicy(f); }
    if (S.season === 0 && f.king && !f.king.stele && f.treasury >= 2500 && ((f.king.conq || 0) >= 5 || f.n >= 20) && rnd() < 0.08 && S.steles.filter(x => x.fid === f.id && !x.down).length < 3) erectStele(f);
    navyFac(f, sets);
    if (S.season === 2 && f.treasury >= 160 && S.sets.size < SET_CAP + 20) buildOutpost(f, sets);
    if (S.season === 1 && f.treasury >= (ft(f, 'build') ? 560 : 800) && rnd() < (ft(f, 'build') ? 0.3 : 0.15)) planWall(f, sets);
    if (S.season === 0 && f.treasury >= 220 && f.castles < Math.floor(f.n / 3) + 1 && S.sets.size < SET_CAP) buildCastle(f, sets);
  } else if (f.rank >= 1 && sets.some(o => o.yard)) navyFac(f, sets); // 조선소를 가진 연맹·섬나라도 배를 부린다
}
const TALENT_NAMES = { pol: ['을파소', '정도전', '최승로', '성충', '명림답부', '창조리', '김후직', '이규보', '정약용', '이이', '유성룡'], dip: ['서희', '김춘추', '이예', '신숙주', '설인귀', '박제상', '강수', '최치원', '을지문덕의 아우'], mil: ['연개소문', '을지문덕', '계백', '김유신', '양만춘', '강감찬', '최영', '이순신', '척준경', '권율', '대조영'] };
const TALENT_TYPES = { pol: '정치', dip: '외교', mil: '군사' };
function livingTalent(f, type) { return !!(f && f.talents && f.talents.some(t => t.type === type && !t.dead)); }
function talentStep() {
  let tp = 0; for (const s of S.sets.values()) tp += s.pop;
  if (rnd() >= tp * 0.0000001) return;
  let r = rnd() * tp, s = null; for (const o of S.sets.values()) { r -= o.pop; if (r <= 0) { s = o; break; } } if (!s) return;
  const f = S.facs.get(s.fid); if (!f || f.bandit) return;
  const type = pick(['pol', 'dip', 'mil']); const pool = TALENT_NAMES[type].filter(n => !S.talUsed.has(n)); const name = pool.length && rnd() < 0.7 ? pick(pool) : pick(SUR2) + pick(GIV2) + pick(GIV2); S.talUsed.add(name);
  const t = { name, type, born: S.year, home: s.base, dies: S.year + 30 + Math.floor(rnd() * 25), fid: f.id };
  if (type === 'mil') { const g = newGeneral(f); g.name = name; g.genius = true; refreshGen(g); t.gen = g; }
  f.talents = f.talents || []; f.talents.push(t); if (f.talents.length > 10) f.talents.shift();
  const eff = { pol: '나라 살림을 맡아 세금이 1.5배 잘 걷히고 민심이 오른다.', dip: '외교를 맡아 화친과 복속이 1.5배 잘 이루어진다.', mil: '장군이 되어 남들보다 1.5배의 힘으로 군을 이끈다.' }[type];
  const msg = setName(s) + '에서 ' + TALENT_TYPES[type] + '에 뛰어난 인재 ' + name + '이(가) 나타나 ' + Sim_facName(f) + '을(를) 섬기게 되었다. ' + eff;
  log(msg, 'epic'); news('talent', TALENT_TYPES[type] + ' 인재 ' + name + ' 출현', msg, s.x, s.y); deed(f, TALENT_TYPES[type] + ' 인재 ' + name + ' 등용');
}
function talentYear() {
  for (const f of S.facs.values()) for (const t of (f.talents || [])) {
    if (t.dead) continue;
    if (t.gen && t.gen.dead) { t.dead = true; t.cause = '전사'; continue; }
    if (S.year >= t.dies) { t.dead = true; t.cause = '천수를 누림'; if (t.gen) { t.gen.dead = true; f.gens = (f.gens || []).filter(x => x !== t.gen); } log(f.base + '의 ' + TALENT_TYPES[t.type] + ' 인재 ' + t.name + '이(가) 세상을 떠났다.', 'info'); }
  }
}
function erectStele(f) {
  const cap = S.sets.get(f.capital); if (!cap) return; f.treasury -= 500; f.king.stele = true;
  const k = f.king; const yrs = S.year - k.since;
  const big = (k.deeds || []).filter(d => /함락|승리|건국|차지|축성|건립/.test(d)).slice(-3).map(d => d.replace(/^\d+년 /, '').replace(/ ×\d+$/, ''));
  const text = '“' + k.name + '은(는) 하늘의 뜻을 받아 ' + yrs + '년을 다스렸다. ' + ((k.conq || 0) ? (k.conq) + '곳의 성과 고을을 정복하고 ' : '') + '백성 ' + Math.round(f.pop).toLocaleString('ko-KR') + '명과 ' + f.n + '곳의 땅을 거느렸다. ' + (big.length ? big.join(', ') + '. ' : '') + '그 공덕을 돌에 새겨 영원히 전한다.”';
  const st = { id: ++S.stidc, x: cap.x + 1.7, y: cap.y - 1.3, fid: f.id, fbase: f.base, cult: f.culture || cap.cult, king: k.name, year: S.year, text, down: false };
  S.steles.push(st); f.loyalty = Math.min(100, f.loyalty + 4); f.prestige = (f.prestige || 0) + 1; deed(f, k.name + ' 공덕비 건립');
  const msg = f.base + ' 왕국이 도성 ' + setName(cap) + '에 ' + k.name + ' 공덕비를 세웠다. ' + text; log(f.base + ' 왕국이 ' + k.name + ' 공덕비를 세웠다.', 'epic'); news('culture', k.name + ' 공덕비 건립', msg, cap.x, cap.y);
}
function steleConquered(t, F) {
  for (const st of S.steles) { if (st.down || Math.hypot(st.x - t.x, st.y - t.y) > 3) continue; if (st.fid === F.id) continue;
    if (rnd() < 0.5) { st.down = true; st.downBy = F.base; st.downYear = S.year; const msg = F.base + '이(가) ' + setName(t) + '을(를) 빼앗고 ' + st.king + ' 공덕비를 쓰러뜨렸다.'; log(msg, 'war'); news('culture', st.king + ' 공덕비 쓰러지다', msg, st.x, st.y); }
    else log(F.base + '이(가) ' + st.king + ' 공덕비를 그대로 남겨 두었다.', 'info'); }
}
function kingYear(f) {
  const k = f.king; if (!k) return; k.age++;
  if (rnd() < 1 - Math.pow(1 - ABSURD_P, 4)) { const how = pick(ABSURD_KING); const nm = k.name; kingFall(f, nm + '이(가) ' + how, '황당한 죽음 · ' + how); S.absurd.unshift({ y: S.year, msg: f.base + ' 왕국의 ' + nm + '이(가) ' + how }); const [ax, ay] = capXY(f); news('absurd', f.base + ' 왕국 ' + nm + ', 어이없는 최후', f.base + ' 왕국의 ' + nm + '이(가) ' + how + ' 온 나라가 할 말을 잃었다.', ax, ay); return; } const g = f.gov; const [cx, cy] = capXY(f);
  if (g === 'despot' && f.loyalty < 30 && rnd() < 0.12) { f.gov = 'junta'; crown(f, '무신정변으로 쫓겨남'); f.loyalty = 45; initPol(f); log('장군들이 궁을 에워싸 ' + f.base + ' 왕국의 전제왕정이 무너졌다. 무신정권이 들어섰다.', 'epic'); news('coup', f.base + ' 왕국, 무신정변', '장군들이 궁을 에워싸 전제왕정이 무너졌다. ' + f.king.name + '을(를) 앞세운 무신정권이 들어섰다.', cx, cy); return; }
  if (g === 'junta' && rnd() < (f.loyalty < 50 ? 0.04 : 0.015)) { const old = k.name; crown(f, '정변으로 실각'); loyHit(f, 10); log(f.base + ' 왕국에서 무신정변이 일어나 권신이 바뀌었다.', 'bad'); news('coup', f.base + ' 왕국, 권신 교체', old + ' 세력이 쫓겨나고 ' + f.king.name + '이(가) 실권을 쥐었다.', cx, cy); return; }
  if (rnd() < Math.max(0, k.age - 45) * 0.012) {
    const old = k.name;
    if (rnd() < 0.15) { loyHit(f, 15); crown(f, '노환으로 승하 (뒤이어 왕위 다툼)'); log(f.base + ' 왕국에서 ' + old + '이(가) 죽고 왕위를 다투는 난이 일어났다.', 'bad'); news('succ', f.base + ' 왕국, 왕위 계승 분쟁', old + '이(가) 승하하자 왕위를 다투는 난이 일어났다. 민심이 크게 흔들린다.', cx, cy); }
    else { crown(f, '노환으로 승하 · 향년 ' + k.age + '세'); log(f.base + ' 왕국의 ' + old + '이(가) 승하하고 ' + f.king.name + '이(가) 즉위했다.', 'info'); news('succ', f.base + ' 왕국, 새 왕 즉위', old + '이(가) 승하하고 ' + f.king.name + '(' + TRAITS[f.king.trait] + ')이(가) 즉위했다.', cx, cy); }
  }
}
function rebellion(f) {
  f.rebelAt = S.year;
  const sets = setsOf(f).filter(s => !s.capital && !s.castle);
  if (sets.length < 2) { f.loyalty = 45; return; }
  const cap = S.sets.get(f.capital) || sets[0];
  sets.sort((a, b) => dist(b, cap) - dist(a, cap));
  const seed = sets[0];
  const nf = newFaction(seed.base, seed.x, seed.y, (f.traits && f.traits.length && rnd() < 0.6) ? [pick(f.traits)] : []); nf.ag = 0.3 + rnd() * 0.5; nf.culture = seed.cult || cultureAt(seed.x, seed.y);
  const lim = 1 + Math.floor(f.n / 8);
  let c = 0;
  for (const s of sets) { if (c >= lim) break; if (c === 0 || dist(s, seed) < 14) { s.fid = nf.id; c++; } }
  f.loyalty = 42; f.hostile[nf.id] = 30; nf.hostile[f.id] = 30;
  log(setName(seed) + ' 일대 ' + c + '곳이 ' + f.base + ' 왕국에 반기를 들고 떨어져 나갔다.', 'bad');
  deed(f, setName(seed) + ' 일대 ' + c + '곳의 반란');
  f.war[nf.id] = S.year; nf.war[f.id] = S.year; if (c >= 2 || seed.pop >= 60) news('rebel', f.base + ' 왕국에 반란', setName(seed) + ' 일대 ' + c + '곳이 민심을 잃은 왕조에 맞서 ' + nf.base + ' 세력으로 독립을 선언했다.', seed.x, seed.y);
  S.dirty = true; rebuildByFac();
}
function buildCastle(f, sets) {
  const cap = S.sets.get(f.capital); if (!cap) return;
  let foe = null, fd = 45;
  for (const s of S.sets.values()) if (s.fid !== f.id && s.comp === cap.comp) { const d = dist(s, cap); if (d < fd) { fd = d; foe = s; } }
  let tx, ty;
  if (foe) { const t = clamp(14 / fd, 0.35, 0.8); tx = cap.x + (foe.x - cap.x) * t; ty = cap.y + (foe.y - cap.y) * t; } else { const a = rnd() * 6.28; tx = cap.x + Math.cos(a) * 14; ty = cap.y + Math.sin(a) * 14; }
  const site = findSite(tx, ty, 0, 5, { sep: 9, fert: 0, minElev: 0.3, comp: cap.comp });
  if (!site) { f.treasury -= 40; return; }
  const donor = sets.filter(s => !s.castle && s.pop > 50).sort((a, b) => b.pop - a.pop)[0]; if (!donor) return;
  donor.pop -= 18; f.treasury -= 200;
  const c = newSettlement(site.x, site.y, f.id, 18, { castle: true, wall: 2, garrison: 25, arrows: 30, gran: 1, food: 60 });
  log(f.base + ' 왕국이 요충지에 ' + setName(c) + '을(를) 쌓았다.', 'build'); S.dirty = true; rebuildByFac();
}
function buildOutpost(f, sets) {
  const mine = sets.filter(s => s.outpost); if (mine.length >= 1 + Math.floor(f.n / 4)) return;
  // 가장 가까운 남의 고을(40칸 안)을 찾는다. 예전엔 내 고을마다 세상 모든 고을과 거리를 재서, 고을이 800곳 가까이 되는
  // 80~100년 무렵부터 여름 한 걸음이 40~70ms씩 걸려 화면이 뚝 끊겼다. 격자로 40칸 안만 본다 (살피는 순서가 같아 결과도 같다)
  let pair = null, bd = 40; const g = setGrid(40), all = g.arr, near = [];
  for (const a of sets) { if (a.castle && a.outpost) continue; for (const j of gridNear(g, a.x, a.y, 40, near)) { const b = all[j]; if (b.fid === f.id || b.comp !== a.comp) continue; const d = dist(a, b); if (d < bd) { bd = d; pair = [a, b]; } } }
  if (!pair) return;
  const [a, b] = pair; const atk = !!f.hostile[b.fid] || aggr(f) > 0.5; const t = atk ? 0.68 : 0.32;
  const site = findSite(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 0, 4, { sep: 10, fert: 0, minElev: 0.2, comp: a.comp });
  if (!site) { f.treasury -= 15; return; }
  f.treasury -= 150;
  const o = newSettlement(site.x, site.y, f.id, 8, { castle: true, outpost: true, post: atk ? 'atk' : 'def', wall: 1, garrison: 14, arrows: 20, food: 40 });
  log(f.base + ' ' + RANKS[f.rank] + '이(가) ' + (atk ? '공격' : '방어') + '용 전초기지 ' + setName(o) + '을(를) 세웠다.', 'build'); S.dirty = true; rebuildByFac();
}
function facGone(f, heir) {
  for (const a of S.armies) if (a.fid === f.id) { if (heir) { a.fid = heir.id; if (a.cmd && !a.cmd.king) a.cmd.fid = heir.id; } else a.state = 'dead'; }
  for (const sh of S.ships) if (sh.fid === f.id) { if (heir) sh.fid = heir.id; else sh.dead = true; }
  for (const o of S.facs.values()) { if (o === f) continue; delete o.war[f.id]; delete o.hostile[f.id]; if (o.truce) delete o.truce[f.id]; }
  if (heir) { heir.gens = heir.gens || []; for (const g of (f.gens || []).filter(g => !g.dead && !g.king).sort((x, y) => (y.busy ? 1e6 : 0) + y.xp - (x.busy ? 1e6 : 0) - x.xp)) if (g.busy || heir.gens.length < 9) { g.fid = heir.id; heir.gens.push(g); } }
}
function mergeFaction(small, big, msg, kind) {
  for (const s of setsOf(small)) s.fid = big.id; facGone(small, big);
  if (small.rank >= 2) { const [x, y] = capXY(big); news('merge', small.base + ' ' + RANKS[small.rank] + '의 운명', msg, x, y); }
  S.facs.delete(small.id); log(msg, kind || 'good'); rebuildByFac(); S.dirty = true;
}
function diplomacy() {
  rebuildByFac();
  const g = setGrid(16), sets = g.arr, near = []; const pairs = new Map();
  for (let i = 0; i < sets.length; i++) for (const j of gridNear(g, sets[i].x, sets[i].y, 15, near)) {
    if (j <= i) continue;
    const a = sets[i], b = sets[j]; if (a.fid === b.fid || a.comp !== b.comp) continue;
    const d = dist(a, b); if (d > 15) continue;
    const key = Math.min(a.fid, b.fid) + '-' + Math.max(a.fid, b.fid);
    if (!pairs.has(key) || pairs.get(key) > d) pairs.set(key, d);
  }
  for (const key of pairs.keys()) {
    const [ia, ib] = key.split('-').map(Number); const a = S.facs.get(ia), b = S.facs.get(ib); if (!a || !b) continue;
    if (a.bandit || b.bandit) continue;
    if (a.hostile[b.id] || b.hostile[a.id]) continue;
    const big = a.pop >= b.pop ? a : b, small = big === a ? b : a;
    if (small.rank >= 3) continue;
    if (S.trial && !S.trial.res && S.trial.fid === small.id) continue; // 신의 시험을 치르는 나라는 남에게 팔리거나 복속하지 않는다
    if (small.rank <= 1 && big.rank >= 2 && big.treasury > small.pop * 5 + 50 && rnd() < 0.12) {
      const price = Math.round(small.pop * 5); big.treasury -= price;
      mergeFaction(small, big, big.base + ' ' + RANKS[big.rank] + '이(가) 재물 ' + price + '냥을 내고 ' + small.base + ' ' + RANKS[small.rank] + '을(를) 사들였다.', 'good'); continue;
    }
    const ratio = small.pop / Math.max(1, big.pop);
    const dipM = livingTalent(big, 'dip') ? 1.5 : 1;
    if (ratio < 0.55 && rnd() < 0.09 * dipM) mergeFaction(small, big, small.base + ' ' + RANKS[small.rank] + '이(가) ' + big.base + ' ' + RANKS[big.rank] + '에 복속하였다.', 'good');
    else if (ratio >= 0.55 && a.ag < 0.6 && b.ag < 0.6 && rnd() < 0.07 * dipM) mergeFaction(small, big, small.base + '와(과) ' + big.base + '이(가) 손잡고 연맹을 맺었다.', 'good');
  }
}

