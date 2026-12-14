'use strict';
// 한반도 월드박스 시뮬레이션 — 위기 때 신의 선택 (v3.5)
// 내 나라에 반란·왕의 죽음·대기근이 닥치면 그 일이 일어나기 직전에 멈추고 신에게 묻는다.
//   돕기    : 신이 직접 막거나 메운다. 대신 한 번 도우면 CRISIS_HELP_CD년 동안 다시 도울 수 없다.
//   벌하기  : 위기를 부른 쪽(반란군·왕족·이웃 나라)을 벌한다. 좋은 것과 나쁜 것이 함께 온다.
//   두고 보기: 세계가 원래 흘러가던 대로 둔다.
// 내 나라가 없거나 카드를 끄면 crisisAsk()가 곧바로 false를 돌려주므로 세계는 예전과 똑같이 흘러간다 (rnd() 호출도 같다).
const CRISIS_HELP_CD = 10;   // 돕기를 다시 쓰려면 기다려야 하는 해
const CRISIS_WAIT = 4;       // 화면이 답하지 않으면(자동 점검 등) 네 철 뒤 두고 보기로 넘긴다
const CRISIS_FAMINE_CD = 6;  // 대기근 카드는 6년에 한 번까지
const CRISIS_FAMINE_RES = 3.5; // 흉년에 백성 1명당 곳간이 이만큼 아래로 떨어지면 대기근 위기
let CRISIS_ON = true;        // 설정의 '위기 때 신의 선택' (기기마다 따로, 세계에 저장하지 않음)
const CRISIS_KINDS = {
  rebel: { name: '반란', icon: '叛', help: '하늘이 길조를 내려 백성을 달랜다. 반란이 일어나지 않고 민심이 45로 오른다.', punish: '반란은 일어나지만, 신이 반란군 고을을 쳐 사람과 군사를 절반으로 줄인다. 겁먹은 백성은 25년 동안 다시 들고일어나지 못한다. 민심은 30으로 떨어진다.', watch: '하늘은 손대지 않는다. 먼 고을들이 떨어져 나가 새 나라를 세운다.' },
  king: { name: '왕의 죽음', icon: '崩', help: '하늘이 어진 후계자를 점지한다. 다툼 없이 인자하거나 현명한 왕이 서고 민심이 8 오른다.', punish: '다투는 왕족을 벌하고 장군에게 왕위를 맡긴다. 용맹한 왕과 무신정권이 서서 군대가 강해지지만, 민심이 흔들리고 국고 3할이 사라진다.', watch: '하늘에 맡긴다. 대개는 조용히 왕위가 넘어가지만, 왕위 다툼이 일어날 수도 있다.' },
  famine: { name: '대기근', icon: '饑', help: '하늘에서 곡식 비가 내린다. 모든 고을의 곳간이 차고 민심이 5 오른다.', punish: '굶주림을 원수의 땅으로 돌린다. 내 나라 곳간을 반쯤 채우는 만큼 그 나라 곳간이 텅 비고, 그 나라와 사이가 더 나빠진다.', watch: '하늘은 손대지 않는다. 굶주림은 곡식이 날 때까지 이어진다.' }
};
function crisisT() { return S.year * 4 + S.season; }
function crisisCanHelp() { return S.crisisHelpAt == null || S.year - S.crisisHelpAt >= CRISIS_HELP_CD; }
function crisisHelpLeft() { return crisisCanHelp() ? 0 : CRISIS_HELP_CD - (S.year - S.crisisHelpAt); }
// 반란이 일어날 자리(rebellion()과 같은 방식으로 고른다): 도성에서 가장 먼 고을과 그 둘레
function crisisRebelData(f) {
  const sets = setsOf(f).filter(s => !s.capital && !s.castle); if (sets.length < 2) return null; // 이때 rebellion()은 나라를 쪼개지 않는다
  const cap = S.sets.get(f.capital) || sets[0]; let far = sets[0]; for (const s of sets) if (dist(s, cap) > dist(far, cap)) far = s;
  return { where: setName(far), n: Math.min(1 + Math.floor(f.n / 8), sets.filter(s => s === far || dist(s, far) < 14).length) };
}
// 위기가 닥쳤을 때 부른다. true를 돌려주면 원래 일은 일어나지 않고 신의 답을 기다린다.
function crisisAsk(f, kind, data) {
  if (!CRISIS_ON || !f || S.myFid == null || S.myFid !== f.id || f.bandit) return false;
  if (S.crisis) return true;
  if (typeof data === 'function') { data = data(f); if (!data) return false; } // 이미 다른 위기를 묻는 중이면 이번 일은 미룬다 (다음 철·다음 해에 다시 닥친다)
  const c = Object.assign({ id: (S.crisisN = (S.crisisN || 0) + 1), kind, fid: f.id, fname: Sim_facName(f), y: S.year, s: S.season, t: crisisT() }, data || {});
  S.crisis = c;
  const [x, y] = capXY(f); c.x = x; c.yy = y;
  news('crisis', Sim_facName(f) + '에 ' + CRISIS_KINDS[kind].name + ' 위기', crisisHead(c) + ' 신의 뜻을 기다린다.', x, y);
  return true;
}
function crisisHead(c) {
  const f = S.facs.get(c.fid), nm = f ? Sim_facName(f) : c.fname;
  if (c.kind === 'rebel') return nm + '의 민심이 ' + Math.round(f ? f.loyalty : 0) + '까지 떨어져 ' + (c.where || '먼 고을') + ' 일대 ' + (c.n || 1) + '곳이 들고일어나려 한다.';
  if (c.kind === 'king') return nm + '의 ' + c.old + '이(가) ' + c.age + '세의 나이로 죽음을 앞두고 있다. 왕위를 노리는 왕족들이 술렁인다.';
  return c.dead ? nm + '에 대기근이 들어 이번 철에만 ' + c.dead + '명이 굶어 죽었다.' : nm + '에 흉년이 들어 곳간이 바닥을 보인다. 이대로면 굶주림이 온 나라로 번진다.';
}
// 철마다: 답이 없으면 기다리다 두고 보기로 넘기고, 내 나라를 바꾸거나 나라가 사라지면 묻던 것을 거둔다
function crisisSeason() {
  const c = S.crisis;
  if (c) {
    if (!S.facs.has(c.fid) || S.myFid !== c.fid) S.crisis = null;
    else if (crisisT() - c.t >= CRISIS_WAIT) crisisAnswer('watch', true);
  }
  if (S.myFid != null && CRISIS_ON) crisisFamine();
  S.famD = 0;
}
// 대기근: 내 나라 백성이 굶어 죽기 시작했거나, 흉년(가뭄·냉해·홍수·신의 노여움)에 곳간이 바닥을 보일 때
function crisisBadYear(f) {
  const w = S.weather; if (w.drought > 0.3 || w.mult < 0.85) return true;
  const c = S.sets.get(f.capital); if (c) for (const z of S.zones) if (z.type === 'curse' && Math.hypot(z.x - c.x, z.y - c.y) < z.r) return true;
  return false;
}
function crisisFamine() {
  const f = S.facs.get(S.myFid); if (!f || f.bandit || !f.pop) return;
  if (S.famAt != null && S.year - S.famAt < CRISIS_FAMINE_CD) return;
  const d = S.famD || 0, res = (f.food || 0) / f.pop;
  if (d < Math.max(10, f.pop * 0.01) && !(res < CRISIS_FAMINE_RES && crisisBadYear(f))) return;
  if (crisisAsk(f, 'famine', { dead: Math.round(d), res: +res.toFixed(1) }) && S.crisis && S.crisis.kind === 'famine') S.famAt = S.year;
}
// 원래 왕의 노환 죽음 (04-factions.js kingYear에서 옮김: 두고 보기도 이것을 그대로 부른다)
function kingOld(f) {
  const k = f.king; if (!k) return; const old = k.name; const [cx, cy] = capXY(f);
  if (rnd() < 0.15) { loyHit(f, 15); crown(f, '노환으로 승하 (뒤이어 왕위 다툼)'); log(f.base + ' 왕국에서 ' + old + '이(가) 죽고 왕위를 다투는 난이 일어났다.', 'bad'); news('succ', f.base + ' 왕국, 왕위 계승 분쟁', old + '이(가) 승하하자 왕위를 다투는 난이 일어났다. 민심이 크게 흔들린다.', cx, cy); }
  else { crown(f, '노환으로 승하 · 향년 ' + k.age + '세'); log(f.base + ' 왕국의 ' + old + '이(가) 승하하고 ' + f.king.name + '이(가) 즉위했다.', 'info'); news('succ', f.base + ' 왕국, 새 왕 즉위', old + '이(가) 승하하고 ' + f.king.name + '(' + TRAITS[f.king.trait] + ')이(가) 즉위했다.', cx, cy); }
}
// 벌할 이웃: 싸우는 나라 가운데 가장 큰 나라, 없으면 도성이 가장 가까운 나라
function crisisFoe(f) {
  let best = null, bp = -1;
  for (const id in f.war) { const o = S.facs.get(+id); if (o && !o.bandit && setsOf(o).length && (o.pop || 0) > bp) { bp = o.pop || 0; best = o; } }
  if (best) return best;
  const [cx, cy] = capXY(f); if (cx == null) return null; let bd = 1e9;
  for (const o of S.facs.values()) { if (o === f || o.bandit || o.rank < 1) continue; const [ox, oy] = capXY(o); if (ox == null) continue; const d = Math.hypot(ox - cx, oy - cy); if (d < bd || (d === bd && best && o.id < best.id)) { bd = d; best = o; } }
  return best;
}
// 신의 답. choice: 'help' | 'punish' | 'watch'. 결과 문장을 돌려준다.
function crisisAnswer(choice, auto) {
  const c = S.crisis; if (!c) return { err: '묻고 있는 위기가 없습니다.' };
  const f = S.facs.get(c.fid); if (!f) { S.crisis = null; return { err: '나라가 이미 사라졌습니다.' }; }
  if (choice === 'help' && !crisisCanHelp()) return { err: '신의 도움은 ' + crisisHelpLeft() + '년 뒤에 다시 쓸 수 있습니다.' };
  if (choice !== 'help' && choice !== 'punish') choice = 'watch';
  S.crisis = null;
  const nm = Sim_facName(f), [x, y] = capXY(f); let msg = '';
  if (c.kind === 'rebel') {
    if (choice === 'help') { f.rebelAt = S.year; f.loyalty = Math.max(f.loyalty, 45); msg = '하늘이 길조를 내리자 ' + (c.where || '먼 고을') + ' 일대의 백성이 무기를 내려놓았다. ' + nm + '의 민심이 ' + Math.round(f.loyalty) + '(으)로 회복되었다.'; deed(f, '신의 길조로 반란을 잠재움'); }
    else if (choice === 'punish') {
      const nf = rebellion(f);
      if (nf) { for (const s of setsOf(nf)) { s.pop *= 0.5; s.garrison = (s.garrison || 0) * 0.5; s.morale = Math.min(s.morale || 50, 30); } for (const a of S.armies || []) if (a.fid === nf.id) a.size *= 0.5; }
      f.loyalty = Math.min(f.loyalty, 30); f.rebelAt = S.year + 10;
      msg = (nf ? (c.where || '먼 고을') + ' 일대가 ' + nf.base + ' 세력으로 들고일어났지만, 하늘이 반란군 고을을 쳐 사람과 군사가 절반으로 줄었다. ' : '반란의 싹을 하늘이 잘라 냈다. ') + nm + '의 백성은 겁에 질려 25년 동안 다시 들고일어나지 못한다.';
      deed(f, '신의 벌로 반란군을 꺾음');
    } else { rebellion(f); msg = '하늘은 지켜보기만 했다. ' + (c.where || '먼 고을') + ' 일대가 ' + nm + '에서 떨어져 나갔다.'; }
  } else if (c.kind === 'king') {
    if (!f.king) { msg = '왕이 이미 자리에 없어 하늘이 할 일이 없었다.'; }
    else if (choice === 'help') {
      const old = f.king.name; crown(f, '노환으로 승하 · 향년 ' + c.age + '세 (하늘이 후계를 점지함)'); f.king.trait = f.loyalty < 50 ? 'kind' : 'wise'; f.loyalty = Math.min(100, f.loyalty + 8);
      msg = old + '이(가) 승하하자 하늘이 ' + f.king.name + '을(를) 점지했다. ' + (f.king.trait === 'kind' ? '인자한' : '현명한') + ' 새 왕이 다툼 없이 즉위해 민심이 ' + Math.round(f.loyalty) + '(으)로 올랐다.';
      log(f.base + ' 왕국의 ' + old + '이(가) 승하하고 하늘이 점지한 ' + f.king.name + '이(가) 즉위했다.', 'info');
    } else if (choice === 'punish') {
      const old = f.king.name; crown(f, '노환으로 승하 (하늘이 왕실을 벌함)'); f.king.trait = 'brave';
      if (f.rank === 3 && f.gov !== 'junta') { f.gov = 'junta'; initPol(f); }
      loyHit(f, 10); f.treasury *= 0.7;
      msg = old + '이(가) 승하하자 하늘이 왕위를 다투던 왕족들을 벌하고, 장군 ' + f.king.name + '에게 나라를 맡겼다. ' + (f.rank === 3 ? '무신정권이 들어서 군대가 강해졌지만 ' : '') + '민심이 흔들리고 국고 3할이 사라졌다.';
      log(f.base + '의 왕족이 하늘의 벌을 받고 장군 ' + f.king.name + '이(가) 왕위에 올랐다.', 'bad');
    } else { kingOld(f); msg = '하늘은 왕위를 사람들에게 맡겼다. ' + f.king.name + '이(가) 뒤를 이었다.'; }
  } else {
    if (choice === 'help') { for (const s of setsOf(f)) { s.food = Math.max(s.food, s.pop * 4 + (s.garrison || 0) * 2); s.starve = 0; } f.loyalty = Math.min(100, f.loyalty + 5); msg = '하늘에서 곡식 비가 내려 ' + nm + '의 곳간이 가득 찼다. 굶주림이 멎고 민심이 올랐다.'; deed(f, '하늘의 곡식으로 대기근을 넘김'); }
    else if (choice === 'punish') {
      const o = crisisFoe(f);
      let give = 0; for (const s of setsOf(f)) { const want = Math.max(0, s.pop * 2 - s.food); s.food += want; give += want; s.starve = 0; }
      if (o) { const os = setsOf(o); let tot = 0; for (const s of os) tot += s.food; const take = Math.min(tot, give); for (const s of os) { s.food -= tot ? s.food * take / tot : 0; } if (o.rank === 3) loyHit(o, 8); f.hostile[o.id] = (f.hostile[o.id] || 0) + 20; o.hostile[f.id] = (o.hostile[f.id] || 0) + 20; }
      f.loyalty = Math.min(100, f.loyalty + 2);
      msg = '하늘이 ' + nm + '의 굶주림을 ' + (o ? Sim_facName(o) + '의 땅으로 돌렸다. ' + o.base + '의 곳간이 텅 비고 두 나라 사이가 더 나빠졌다.' : '거두어 갔다.');
      if (o) { const [ox, oy] = capXY(o); log(o.base + '의 곳간이 하룻밤 사이에 텅 비었다. 백성들은 하늘의 벌이라 수군댄다.', 'bad'); news('disaster', o.base + ', 하룻밤에 곳간이 비다', o.base + '의 곳간이 하룻밤 사이에 텅 비었다. ' + nm + '의 굶주림이 옮겨 왔다는 소문이 돈다.', ox, oy); }
    } else msg = '하늘은 굶주림을 지켜보기만 했다.';
  }
  if (choice === 'help') S.crisisHelpAt = S.year;
  const R = S.crisisRec || (S.crisisRec = { help: 0, punish: 0, watch: 0 }); R[choice] = (R[choice] || 0) + 1;
  const H = S.crisisHist || (S.crisisHist = []); H.push({ y: S.year, kind: c.kind, choice, auto: !!auto, fname: nm }); if (H.length > 40) H.shift();
  const word = { help: '도왔다', punish: '벌했다', watch: '지켜보았다' }[choice];
  news('crisis', nm + '의 ' + CRISIS_KINDS[c.kind].name + ', 신이 ' + word, (auto ? '신이 답하지 않아 ' : '') + msg, x, y);
  S.dirty = true;
  return { ok: true, choice, kind: c.kind, msg: josa(msg) };
}
Object.assign(Sim, {
  CRISIS_KINDS, CRISIS_HELP_CD, crisisAnswer, crisisCanHelp, crisisHelpLeft,
  crisisText: c => josa(crisisHead(c)),
  setCrisisOn: on => { CRISIS_ON = !!on; if (!on && S && S.crisis) crisisAnswer('watch', true); },
  crisisOn: () => CRISIS_ON
});
