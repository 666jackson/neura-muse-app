// Neura Chronicle — 繆斯戰記.
// A story RPG: visual-novel scenes between turn-based battles. This module is
// the battle engine and is framework-free. State is plain data so the page can
// structuredClone() it per action; every resolved action pushes `events` the
// UI turns into lunges, hits, numbers and cinematics.

import { beats, ELEMENT_ADVANTAGE } from './arts.js';

// ---- class kits by element -------------------------------------------------
const T = (zh, en, ja) => ({ zh, en, ja: ja || en });

export const KITS = {
  CRYO: {
    role: T('控場', 'CONTROL', 'コントロール'),
    base: { hp: 520, en: 60, atk: 58, def: 40, spd: 12 },
    skills: [
      { id: 'frost-edge', name: T('霜刃', 'Frost Edge', '霜刃'), cost: 10, target: 'enemy', power: 1.35, status: { freeze: 1 }, chance: 0.35, desc: T('單體傷害，35% 機率凍結 1 回合。', 'Single hit; 35% chance to freeze for 1 turn.') },
      { id: 'ice-wall', name: T('冰晶護壁', 'Crystal Wall', '氷晶障壁'), cost: 12, target: 'ally', status: { shield: 2 }, desc: T('為一名隊友展開護盾，受到傷害減半 2 回合。', 'Shield one ally: half damage for 2 turns.') }
    ]
  },
  PLASMA: {
    role: T('突擊', 'STRIKER', 'ストライカー'),
    base: { hp: 480, en: 55, atk: 66, def: 32, spd: 13 },
    skills: [
      { id: 'plasma-rend', name: T('電漿連斬', 'Plasma Rend', 'プラズマ連斬'), cost: 12, target: 'enemy', power: 0.85, hits: 2, desc: T('對單體連續斬擊兩次。', 'Two consecutive slashes on one foe.') },
      { id: 'overload', name: T('過載', 'Overload', 'オーバーロード'), cost: 8, target: 'self', status: { atkUp: 3 }, desc: T('自身攻擊力提升 3 回合。', 'Raise your attack for 3 turns.') }
    ]
  },
  GRAVITY: {
    role: T('削弱', 'BREAKER', 'ブレイカー'),
    base: { hp: 500, en: 70, atk: 56, def: 36, spd: 10 },
    skills: [
      { id: 'gravity-well', name: T('重力井', 'Gravity Well', '重力井'), cost: 16, target: 'enemies', power: 0.8, status: { slow: 2 }, desc: T('全體傷害並使敵人減速 2 回合。', 'Hit all foes and slow them for 2 turns.') },
      { id: 'collapse', name: T('崩解', 'Collapse', '崩壊'), cost: 12, target: 'enemy', power: 1.2, status: { defDown: 3 }, desc: T('單體傷害並降低防禦 3 回合。', 'Single hit that lowers defense for 3 turns.') }
    ]
  },
  RADIANT: {
    role: T('重裝', 'VANGUARD', 'ヴァンガード'),
    base: { hp: 620, en: 50, atk: 62, def: 48, spd: 8 },
    skills: [
      { id: 'gilded-smash', name: T('鎏金重擊', 'Gilded Smash', '黄金重撃'), cost: 14, target: 'enemy', power: 1.9, desc: T('對單體造成巨大傷害。', 'A massive blow to one foe.') },
      { id: 'provoke', name: T('挑釁', 'Provoke', '挑発'), cost: 8, target: 'self', status: { taunt: 2, guard: 1 }, desc: T('吸引敵人攻擊自己並進入防禦 2 回合。', 'Draw enemy fire and brace for 2 turns.') }
    ]
  },
  AETHER: {
    role: T('治療', 'HEALER', 'ヒーラー'),
    base: { hp: 460, en: 80, atk: 50, def: 34, spd: 11 },
    skills: [
      { id: 'mend', name: T('修復詠唱', 'Mending Hymn', '修復詠唱'), cost: 12, target: 'ally', heal: 2.2, desc: T('大量回復一名隊友。', 'Restore a lot of HP to one ally.') },
      { id: 'choir', name: T('群體修復', 'Uptime Chorus', '群体修復'), cost: 20, target: 'allies', heal: 1.1, desc: T('回復全體隊友。', 'Restore HP to the whole party.') }
    ]
  },
  IGNIS: {
    role: T('守護', 'GUARDIAN', 'ガーディアン'),
    base: { hp: 600, en: 55, atk: 58, def: 50, spd: 9 },
    skills: [
      { id: 'crimson-flame', name: T('緋焰', 'Crimson Flame', '緋焔'), cost: 12, target: 'enemy', power: 1.2, status: { burn: 3 }, desc: T('單體傷害並附加灼燒 3 回合。', 'Single hit that burns for 3 turns.') },
      { id: 'aegis', name: T('守護領域', 'Aegis Field', '守護領域'), cost: 18, target: 'allies', status: { shield: 2 }, desc: T('全體隊友受到傷害減半 2 回合。', 'Whole party takes half damage for 2 turns.') }
    ]
  },
  TIDE: {
    role: T('支援', 'SUPPORT', 'サポート'),
    base: { hp: 500, en: 70, atk: 54, def: 38, spd: 11 },
    skills: [
      { id: 'riptide', name: T('潮汐衝擊', 'Riptide', '潮汐衝撃'), cost: 14, target: 'enemies', power: 0.95, desc: T('對全體敵人造成傷害。', 'Damage every foe.') },
      { id: 'cleanse', name: T('淨化之潮', 'Cleansing Tide', '浄化の潮'), cost: 16, target: 'allies', heal: 0.8, cleanse: true, desc: T('回復全體並解除負面狀態。', 'Heal the party and clear ailments.') }
    ]
  },
  FLARE: {
    role: T('迅擊', 'SKIRMISHER', 'スカーミッシャー'),
    base: { hp: 470, en: 55, atk: 60, def: 32, spd: 15 },
    skills: [
      { id: 'sun-dash', name: T('日炎突擊', 'Solar Dash', '日炎突撃'), cost: 10, target: 'enemy', power: 1.45, critBonus: 0.25, desc: T('高爆擊率的單體突擊。', 'A strike with a high critical rate.') },
      { id: 'ignite', name: T('點火', 'Ignition', '点火'), cost: 16, target: 'allies', status: { atkUp: 2 }, desc: T('全體隊友攻擊力提升 2 回合。', 'Raise the whole party\'s attack for 2 turns.') }
    ]
  }
};

// Signature arts in RPG form, keyed by the Arena art fx id.
export const ART_RPG = {
  frost:  { target: 'enemies', power: 2.0, status: { freeze: 1 }, chance: 1, desc: T('全體重創並凍結 1 回合。', 'Heavy hit on all foes and freeze them for 1 turn.') },
  nova:   { target: 'enemies', power: 2.7, desc: T('全體爆發巨大傷害。', 'A huge blast on all foes.') },
  void:   { target: 'enemies', power: 1.9, status: { defDown: 3 }, chance: 1, desc: T('全體傷害並大幅降低防禦。', 'Hit all foes and shred their defense.') },
  gild:   { target: 'enemy', power: 4.2, desc: T('對單體的終結一擊。', 'A finishing blow on one foe.') },
  aether: { target: 'allies', healPct: 0.6, revive: 0.3, desc: T('全體回復 60%，並以 30% 喚醒倒下的隊友。', 'Heal all for 60% and revive fallen allies at 30%.') },
  ignis:  { target: 'enemies', power: 1.5, partyStatus: { shield: 3 }, desc: T('全體傷害，並為隊伍展開 3 回合護盾。', 'Hit all foes and shield the party for 3 turns.') },
  tide:   { target: 'enemies', power: 1.7, status: { slow: 3 }, chance: 1, partyHealPct: 0.3, desc: T('全體傷害、減速，並回復隊伍 30%。', 'Hit and slow all foes; heal the party 30%.') },
  flare:  { target: 'enemy', power: 2.4, hits: 2, partyStatus: { atkUp: 3 }, desc: T('對單體兩連擊，並提升全隊攻擊。', 'Two blows on one foe and raise the party\'s attack.') }
};

export const BASIC = { id: 'attack', name: T('攻擊', 'Attack', '攻撃'), cost: 0, target: 'enemy', power: 1.0 };

export const ITEMS = {
  repair: { name: T('修復套件', 'Repair Kit', '修復キット'), target: 'ally', heal: 320, desc: T('回復一名隊友 320 HP。', 'Restore 320 HP to one ally.') },
  cell:   { name: T('能量電池', 'Energy Cell', 'エネルギーセル'), target: 'ally', en: 40, desc: T('回復一名隊友 40 EN。', 'Restore 40 EN to one ally.') },
  reboot: { name: T('重啟晶片', 'Reboot Chip', '再起動チップ'), target: 'fallen', revive: 0.5, desc: T('以 50% HP 喚醒倒下的隊友。', 'Revive a fallen ally at 50% HP.') }
};

export const STATUS_LABEL = {
  freeze: T('凍結', 'FROZEN', '凍結'), burn: T('灼燒', 'BURN', '炎上'), shield: T('護盾', 'SHIELD', 'シールド'),
  atkUp: T('攻↑', 'ATK↑', '攻↑'), defDown: T('防↓', 'DEF↓', '防↓'), slow: T('減速', 'SLOW', '鈍足'),
  taunt: T('挑釁', 'TAUNT', '挑発'), guard: T('防禦', 'GUARD', '防御'), charge: T('蓄力', 'CHARGING', 'チャージ')
};

// ---- enemies ---------------------------------------------------------------
export const FOES = {
  scout: {
    name: T('偵察無人機', 'Scout Drone', '偵察ドローン'), shape: 'drone', size: 1,
    base: { hp: 300, atk: 50, def: 26, spd: 11 },
    moves: [{ id: 'pulse', name: T('脈衝射擊', 'Pulse Shot', 'パルス射撃'), target: 'party1', power: 1.0, w: 3 }, { id: 'zap', name: T('電弧', 'Arc Zap', 'アークザップ'), target: 'party1', power: 1.3, w: 1 }]
  },
  lancer: {
    name: T('槍騎兵', 'Null Lancer', 'ヌル・ランサー'), shape: 'lancer', size: 1.15,
    base: { hp: 500, atk: 60, def: 34, spd: 9 },
    moves: [{ id: 'thrust', name: T('突刺', 'Thrust', '刺突'), target: 'party1', power: 1.1, w: 3 }, { id: 'pierce', name: T('貫穿槍', 'Piercing Lance', '貫通槍'), target: 'party1', power: 1.7, w: 1 }]
  },
  warden: {
    name: T('典獄者', 'Warden', 'ウォーデン'), shape: 'warden', size: 1.1,
    base: { hp: 420, atk: 46, def: 42, spd: 8 },
    moves: [{ id: 'beam', name: T('拘束光束', 'Bind Beam', '拘束ビーム'), target: 'party1', power: 1.0, status: { slow: 2 }, w: 2 }, { id: 'repair', name: T('自我修復', 'Self Repair', '自己修復'), target: 'foeAlly', heal: 0.22, w: 1, needHurt: true }]
  },
  sentinel: {
    name: T('緋紅哨兵 Mk-II', 'Crimson Sentinel Mk-II', '緋紅の歩哨 Mk-II'), shape: 'sentinel', size: 1.7, boss: true,
    base: { hp: 2300, atk: 64, def: 44, spd: 10 },
    moves: [
      { id: 'sweep', name: T('掃射', 'Sweep Fire', '掃射'), target: 'party', power: 0.9, w: 2 },
      { id: 'crush', name: T('重壓', 'Crush', '圧砕'), target: 'party1', power: 1.5, w: 2 },
      { id: 'lockon', name: T('鎖定', 'Lock-On', 'ロックオン'), target: 'party1', charge: 'railgun', w: 1 }
    ],
    charged: { railgun: { id: 'railgun', name: T('軌道砲', 'Railgun', 'レールガン'), target: 'locked', power: 2.8 } }
  },
  queen: {
    name: T('零號女王', 'The Null Queen', 'ヌル・クイーン'), shape: 'queen', size: 1.9, boss: true,
    base: { hp: 3200, atk: 70, def: 46, spd: 11 },
    moves: [
      { id: 'nullwave', name: T('歸零之波', 'Null Wave', 'ヌル・ウェーブ'), target: 'party', power: 1.0, status: { defDown: 2 }, w: 2 },
      { id: 'erase', name: T('抹除', 'Erase', '抹消'), target: 'party1', power: 2.0, w: 2 },
      { id: 'silence', name: T('靜默', 'Silence', '沈黙'), target: 'party1', power: 0.6, status: { freeze: 1 }, w: 1 }
    ],
    phase2: {
      at: 0.5,
      line: T('……原來，被記住是這種感覺。那就讓我把它們全部歸零。', '…So this is what being remembered feels like. Then I will zero it all.'),
      moves: [
        { id: 'nullwave', name: T('歸零之波', 'Null Wave', 'ヌル・ウェーブ'), target: 'party', power: 1.15, status: { defDown: 2 }, w: 2 },
        { id: 'erase', name: T('抹除', 'Erase', '抹消'), target: 'party1', power: 2.2, w: 2 },
        { id: 'genesis', name: T('事件視界', 'Event Null', 'イベント・ヌル'), target: 'party', charge: 'eventnull', w: 1 }
      ]
    },
    charged: { eventnull: { id: 'eventnull', name: T('原初歸零', 'Genesis Null', '原初ヌル'), target: 'party', power: 1.9 } }
  }
};

// Each story battle: the foes and their level.
export const BATTLES = {
  b1: { foes: ['scout', 'scout'], lv: 1, atk: 1.1 },
  b2: { foes: ['scout', 'lancer', 'scout'], lv: 2, atk: 1.6 },
  b3: { foes: ['sentinel'], lv: 3, boss: true, atk: 1.75 },
  b4: { foes: ['lancer', 'warden', 'lancer'], lv: 4, atk: 1.75 },
  b5: { foes: ['queen'], lv: 5, boss: true, final: true, atk: 1.15 }
};

const ELEMENTS = Object.keys(KITS);
const rand = (a, b) => a + Math.random() * (b - a);
const pickW = (arr) => { const tot = arr.reduce((s, x) => s + (x.w || 1), 0); let r = Math.random() * tot; for (const x of arr) { r -= x.w || 1; if (r <= 0) return x; } return arr[0]; };

// ---- units -----------------------------------------------------------------
const grow = (lv) => 1 + 0.09 * (lv - 1);

export function makeHero(pilot, lv = 1) {
  const kit = KITS[pilot.element] || KITS.CRYO;
  const g = grow(lv);
  const maxHp = Math.round(kit.base.hp * g);
  const maxEn = kit.base.en;
  return {
    uid: 'h-' + pilot.key, key: pilot.key, side: 'party', name: pilot.name, codename: pilot.codename,
    image: pilot.image, color: pilot.color, element: pilot.element, art: pilot.art, lv,
    maxHp, hp: maxHp, maxEn, en: maxEn,
    atk: Math.round(kit.base.atk * g), def: Math.round(kit.base.def * g), spd: kit.base.spd,
    gauge: 0, ct: rand(0, 40), status: {}
  };
}

function makeFoe(key, lv, idx, mult = 1) {
  const f = FOES[key];
  const g = 1 + 0.14 * (lv - 1);
  const element = f.boss ? (key === 'queen' ? 'GRAVITY' : 'IGNIS') : ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
  const maxHp = Math.round(f.base.hp * g);
  return {
    uid: `f-${key}-${idx}`, key, side: 'foes', name: f.name, shape: f.shape, size: f.size, boss: !!f.boss,
    element, lv, maxHp, hp: maxHp, atk: Math.round(f.base.atk * g * mult), def: Math.round(f.base.def * g), spd: f.base.spd,
    ct: rand(0, 30), status: {}, phase: 1, charging: null, lockUid: null
  };
}

export function newBattle(party, battleId, bag) {
  const b = BATTLES[battleId];
  const foes = b.foes.map((k, i) => makeFoe(k, b.lv, i, b.atk || 1));
  // same-key foes get a letter suffix so the player can tell them apart
  const counts = {};
  foes.forEach((f) => { counts[f.key] = (counts[f.key] || 0) + 1; });
  const seen = {};
  foes.forEach((f) => {
    if (counts[f.key] > 1) {
      seen[f.key] = (seen[f.key] || 0) + 1;
      const s = String.fromCharCode(64 + seen[f.key]);
      f.name = { zh: f.name.zh + ' ' + s, en: f.name.en + ' ' + s, ja: f.name.ja + ' ' + s };
    }
  });
  return {
    id: battleId, boss: !!b.boss, final: !!b.final,
    party: party.map((h) => ({ ...h, status: {}, ct: rand(0, 40) })),
    foes, bag: { ...bag }, turn: 0, active: null, outcome: null, events: [], log: []
  };
}

export const alive = (u) => u.hp > 0;
export const living = (s, side) => s[side].filter(alive);
const all = (s) => [...s.party, ...s.foes];
const find = (s, uid) => all(s).find((u) => u.uid === uid);
const effSpd = (u) => u.spd * (u.status.slow ? 0.6 : 1);

// ---- turn order (charge-time) ----------------------------------------------
export function advance(s) {
  if (s.outcome) return null;
  for (let guard = 0; guard < 5000; guard++) {
    const ready = all(s).filter((u) => alive(u) && u.ct >= 100).sort((a, b) => b.ct - a.ct);
    if (ready.length) {
      const u = ready[0];
      u.ct -= 100;
      s.active = u.uid;
      s.turn += 1;
      startTurn(s, u);
      return u.uid;
    }
    all(s).forEach((u) => { if (alive(u)) u.ct += effSpd(u); });
  }
  return null;
}

// Peek at the next n actors without touching the real state.
export function forecast(s, n = 6) {
  const sim = all(s).filter(alive).map((u) => ({ uid: u.uid, ct: u.ct, spd: effSpd(u) }));
  const out = [];
  for (let guard = 0; out.length < n && guard < 5000; guard++) {
    const ready = sim.filter((u) => u.ct >= 100).sort((a, b) => b.ct - a.ct);
    if (ready.length) { ready[0].ct -= 100; out.push(ready[0].uid); continue; }
    sim.forEach((u) => { u.ct += u.spd; });
  }
  return out;
}

function ev(s, e) { s.events.push(e); }

// Ticks that happen as a unit's turn begins: burn, durations, freeze skip.
function startTurn(s, u) {
  const st = u.status;
  if (st.burn) {
    const dmg = Math.max(1, Math.round(u.maxHp * 0.06));
    u.hp = Math.max(0, u.hp - dmg);
    ev(s, { type: 'hit', uid: u.uid, amount: dmg, dot: true });
    if (u.hp <= 0) { ev(s, { type: 'ko', uid: u.uid }); checkEnd(s); }
  }
  ['burn', 'shield', 'atkUp', 'defDown', 'slow', 'taunt', 'guard'].forEach((k) => {
    if (st[k]) { st[k] -= 1; if (st[k] <= 0) delete st[k]; }
  });
  if (u.side === 'party') u.en = Math.min(u.maxEn, u.en + 4);
}

export function isFrozen(s, uid) { const u = find(s, uid); return !!(u && u.status.freeze); }

// A frozen unit loses its turn.
export function skipFrozen(s, uid) {
  const u = find(s, uid);
  delete u.status.freeze;
  ev(s, { type: 'skip', uid });
}

// ---- damage ----------------------------------------------------------------
function damage(s, attacker, target, power, opts = {}) {
  const atk = attacker.atk * (attacker.status.atkUp ? 1.3 : 1);
  const def = target.def * (target.status.defDown ? 0.6 : 1);
  let dmg = atk * power * (100 / (100 + def * 1.6)) * 2.1;
  const weak = beats(attacker.element, target.element);
  if (weak) dmg *= ELEMENT_ADVANTAGE;
  const crit = Math.random() < 0.08 + (opts.critBonus || 0);
  if (crit) dmg *= 1.5;
  if (target.status.guard) dmg *= 0.5;
  if (target.status.shield) dmg *= 0.5;
  dmg = Math.max(1, Math.round(dmg * rand(0.92, 1.08)));
  target.hp = Math.max(0, target.hp - dmg);
  ev(s, { type: 'hit', uid: target.uid, from: attacker.uid, amount: dmg, crit, weak });
  // ART gauge: dealing and taking damage both charge it
  if (attacker.side === 'party') attacker.gauge = Math.min(100, attacker.gauge + (opts.art ? 0 : 7));
  if (target.side === 'party') target.gauge = Math.min(100, target.gauge + Math.round((dmg / target.maxHp) * 60));
  if (target.hp <= 0) ev(s, { type: 'ko', uid: target.uid });
  return dmg;
}

function heal(s, target, amount) {
  if (!alive(target)) return;
  const v = Math.round(Math.min(amount, target.maxHp - target.hp));
  target.hp += v;
  ev(s, { type: 'heal', uid: target.uid, amount: v });
}

function applyStatus(s, target, status, chance = 1) {
  if (!status || !alive(target)) return;
  if (Math.random() > chance) return;
  // bosses shrug off freeze half the time
  Object.entries(status).forEach(([k, v]) => {
    if (k === 'freeze' && target.boss && Math.random() < 0.5) { ev(s, { type: 'resist', uid: target.uid }); return; }
    target.status[k] = Math.max(target.status[k] || 0, v);
    ev(s, { type: 'status', uid: target.uid, status: k });
  });
}

function phaseCheck(s) {
  s.foes.forEach((f) => {
    const def = FOES[f.key];
    if (def.phase2 && f.phase === 1 && alive(f) && f.hp <= f.maxHp * def.phase2.at) {
      f.phase = 2;
      f.status = {};
      f.atk = Math.round(f.atk * 1.1);
      ev(s, { type: 'phase', uid: f.uid, line: def.phase2.line });
    }
  });
}

function checkEnd(s) {
  if (!living(s, 'foes').length) s.outcome = 'win';
  else if (!living(s, 'party').length) s.outcome = 'lose';
}

// ---- party actions ---------------------------------------------------------
export function skillsOf(u) { return [BASIC, ...(KITS[u.element] || KITS.CRYO).skills]; }
export function artOf(u) { return { ...ART_RPG[u.art.fx], name: u.art.name, codename: u.art.codename, fx: u.art.fx, color: u.art.color }; }

export function canUse(u, skill) { return (skill.cost || 0) <= u.en; }

// targets: uid list (already resolved by the UI for single-target skills)
export function useSkill(s, uid, skill, targetUid) {
  const u = find(s, uid);
  u.en -= skill.cost || 0;
  ev(s, { type: 'act', uid, name: skill.name, kind: skill.id === 'attack' ? 'attack' : 'skill', target: targetUid || null, aoe: skill.target === 'enemies' || skill.target === 'allies' });
  resolve(s, u, skill, targetUid);
  if (skill.id !== 'attack') u.gauge = Math.min(100, u.gauge + 5);
  phaseCheck(s);
  checkEnd(s);
}

export function useArt(s, uid, targetUid) {
  const u = find(s, uid);
  const art = artOf(u);
  u.gauge = 0;
  ev(s, { type: 'art', uid, fx: art.fx, color: art.color, codename: art.codename, name: art.name });
  resolve(s, u, art, targetUid, true);
  if (art.partyStatus) s.party.filter(alive).forEach((h) => applyStatus(s, h, art.partyStatus));
  if (art.partyHealPct) s.party.filter(alive).forEach((h) => heal(s, h, h.maxHp * art.partyHealPct));
  phaseCheck(s);
  checkEnd(s);
}

function resolve(s, u, sk, targetUid, isArt = false) {
  const enemies = living(s, u.side === 'party' ? 'foes' : 'party');
  const friends = living(s, u.side);
  if (sk.target === 'enemy' || sk.target === 'enemies') {
    const list = sk.target === 'enemies' ? enemies : [find(s, targetUid) || enemies[0]].filter(Boolean);
    list.forEach((t) => {
      for (let h = 0; h < (sk.hits || 1); h++) {
        if (!alive(t)) break;
        damage(s, u, t, sk.power, { critBonus: sk.critBonus, art: isArt });
      }
      applyStatus(s, t, sk.status, sk.chance ?? 1);
    });
  } else if (sk.target === 'ally' || sk.target === 'self' || sk.target === 'allies') {
    const list = sk.target === 'allies' ? friends : sk.target === 'self' ? [u] : [find(s, targetUid) || u];
    list.forEach((t) => {
      if (sk.heal) heal(s, t, u.atk * sk.heal * 2.4);
      if (sk.healPct) heal(s, t, t.maxHp * sk.healPct);
      if (sk.cleanse) ['burn', 'defDown', 'slow', 'freeze'].forEach((k) => delete t.status[k]);
      applyStatus(s, t, sk.status);
    });
    if (sk.revive) s.party.filter((h) => !alive(h)).forEach((h) => { h.hp = Math.round(h.maxHp * sk.revive); h.status = {}; ev(s, { type: 'revive', uid: h.uid }); });
  }
}

export function defend(s, uid) {
  const u = find(s, uid);
  u.status.guard = 1;
  u.en = Math.min(u.maxEn, u.en + 10);
  u.gauge = Math.min(100, u.gauge + 6);
  ev(s, { type: 'act', uid, name: { zh: '防禦', en: 'Guard', ja: '防御' }, kind: 'guard' });
  ev(s, { type: 'status', uid, status: 'guard' });
}

export function useItem(s, uid, itemKey, targetUid) {
  const it = ITEMS[itemKey];
  if (!s.bag[itemKey]) return;
  s.bag[itemKey] -= 1;
  const t = find(s, targetUid);
  ev(s, { type: 'act', uid, name: it.name, kind: 'item', target: targetUid });
  if (it.heal) heal(s, t, it.heal);
  if (it.en) { t.en = Math.min(t.maxEn, t.en + it.en); ev(s, { type: 'en', uid: t.uid, amount: it.en }); }
  if (it.revive && !alive(t)) { t.hp = Math.round(t.maxHp * it.revive); t.status = {}; ev(s, { type: 'revive', uid: t.uid }); }
}

// ---- enemy AI --------------------------------------------------------------
function pickTarget(s) {
  const p = living(s, 'party');
  const taunt = p.find((h) => h.status.taunt);
  if (taunt && Math.random() < 0.75) return taunt;
  // prefer the wounded a little
  const sorted = [...p].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  return Math.random() < 0.4 ? sorted[0] : p[Math.floor(Math.random() * p.length)];
}

export function foeTurn(s, uid) {
  const f = find(s, uid);
  const def = FOES[f.key];
  // release a telegraphed attack
  if (f.charging) {
    const mv = def.charged[f.charging];
    f.charging = null;
    delete f.status.charge;
    ev(s, { type: 'act', uid, name: mv.name, kind: 'big', aoe: mv.target === 'party' });
    const targets = mv.target === 'party' ? living(s, 'party') : [find(s, f.lockUid)].filter((t) => t && alive(t));
    (targets.length ? targets : [pickTarget(s)]).forEach((t) => damage(s, f, t, mv.power));
    f.lockUid = null;
    checkEnd(s);
    return;
  }
  const pool = (f.phase === 2 && def.phase2 ? def.phase2.moves : def.moves)
    .filter((m) => !m.needHurt || s.foes.some((o) => alive(o) && o.hp < o.maxHp * 0.7));
  const mv = pickW(pool);
  if (mv.charge) {
    const t = pickTarget(s);
    f.charging = mv.charge;
    f.lockUid = mv.target === 'party1' ? t.uid : null;
    f.status.charge = 1;
    ev(s, { type: 'act', uid, name: mv.name, kind: 'charge', target: f.lockUid });
    ev(s, { type: 'telegraph', uid, lock: f.lockUid, next: def.charged[mv.charge].name });
    return;
  }
  if (mv.target === 'foeAlly') {
    const hurt = living(s, 'foes').sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    ev(s, { type: 'act', uid, name: mv.name, kind: 'skill', target: hurt.uid });
    heal(s, hurt, hurt.maxHp * mv.heal);
    return;
  }
  const targets = mv.target === 'party' ? living(s, 'party') : [pickTarget(s)];
  ev(s, { type: 'act', uid, name: mv.name, kind: mv.target === 'party' ? 'big' : 'attack', target: targets.length === 1 ? targets[0].uid : null, aoe: mv.target === 'party' });
  targets.forEach((t) => { damage(s, f, t, mv.power); applyStatus(s, t, mv.status); });
  checkEnd(s);
}

// ---- auto-battle (used by the sim and the AUTO toggle) ---------------------
export function autoChoice(s, uid) {
  const u = find(s, uid);
  const foes = living(s, 'foes');
  const weakest = [...foes].sort((a, b) => a.hp - b.hp)[0];
  const boss = foes.find((f) => f.boss) || weakest;
  const party = living(s, 'party');
  const fallen = s.party.filter((h) => !alive(h));
  const low = [...party].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (u.gauge >= 100) {
    const a = artOf(u);
    if (a.target !== 'allies' || low.hp / low.maxHp < 0.5 || fallen.length) return { kind: 'art', target: boss.uid };
  }
  if (fallen.length && s.bag.reboot) return { kind: 'item', item: 'reboot', target: fallen[0].uid };
  const kit = skillsOf(u);
  const heals = kit.filter((k) => k.heal && canUse(u, k));
  if (low.hp / low.maxHp < 0.45) {
    if (heals.length) { const h = heals.find((k) => k.target === 'allies' && party.filter((p) => p.hp / p.maxHp < 0.6).length > 1) || heals[0]; return { kind: 'skill', skill: h.id, target: low.uid }; }
    if (s.bag.repair) return { kind: 'item', item: 'repair', target: low.uid };
  }
  const dmgSkills = kit.filter((k) => k.power && k.id !== 'attack' && canUse(u, k));
  if (dmgSkills.length && Math.random() < 0.65) {
    const k = foes.length > 1 ? (dmgSkills.find((d) => d.target === 'enemies') || dmgSkills[0]) : dmgSkills[0];
    return { kind: 'skill', skill: k.id, target: (k.status && k.status.defDown ? boss : weakest).uid };
  }
  const buffs = kit.filter((k) => !k.power && !k.heal && canUse(u, k));
  if (buffs.length && Math.random() < 0.2) return { kind: 'skill', skill: buffs[0].id, target: u.uid };
  return { kind: 'skill', skill: 'attack', target: weakest.uid };
}

export function perform(s, uid, choice) {
  const u = find(s, uid);
  if (choice.kind === 'art') return useArt(s, uid, choice.target);
  if (choice.kind === 'guard') return defend(s, uid);
  if (choice.kind === 'item') return useItem(s, uid, choice.item, choice.target);
  const sk = skillsOf(u).find((k) => k.id === choice.skill) || BASIC;
  return useSkill(s, uid, sk, choice.target);
}

export const clone = (s) => (typeof structuredClone === 'function' ? structuredClone(s) : JSON.parse(JSON.stringify(s)));
export { find as unitOf };
