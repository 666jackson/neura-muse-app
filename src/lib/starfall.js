// Neura Starfall — 星墜突擊.
// A vertical arcade shooter starring the archive's muses. Pick a pilot, she
// flies with a weapon shaped by her element, and her signature art (the same
// one she fires in the Arena) is the screen-clearing ultimate.
//
// This module is framework-free: createGame() builds a mutable state object,
// step() advances it, render() paints it to a 2D canvas. The React page owns
// the loop, input and HUD. Events the UI cares about are pushed to s.events.

import { ARTS, artForCard, beats, ELEMENT_ADVANTAGE } from './arts.js';
import { ARCHETYPES } from './oracle.js';

// Logical playfield. The canvas is scaled to fit; all game math uses these.
export const W = 540;
export const H = 900;

export const HP_MAX = 5;
export const ART_MAX = 100;
const ELEMENTS = ['CRYO', 'PLASMA', 'GRAVITY', 'RADIANT', 'AETHER', 'IGNIS', 'TIDE', 'FLARE'];
const BEST_KEY = 'nm_starfall_best';

// ---- pilots ----------------------------------------------------------------
// Each element flies differently. Stats are 1–5 for the select screen bars.
export const WEAPONS = {
  CRYO:    { pattern: 'needle', interval: 0.12, dmg: 1.0, speed: 330, stats: { power: 3, rate: 4, speed: 4 }, name: { en: 'Piercing Needle', zh: '貫穿冰針', ja: '貫通氷針' } },
  PLASMA:  { pattern: 'spread', interval: 0.15, dmg: 1.0, speed: 320, stats: { power: 3, rate: 3, speed: 4 }, name: { en: 'Plasma Fan', zh: '電漿扇射', ja: 'プラズマ扇' } },
  GRAVITY: { pattern: 'homing', interval: 0.23, dmg: 1.05, speed: 300, stats: { power: 4, rate: 2, speed: 3 }, name: { en: 'Seeker Orbs', zh: '追蹤重力球', ja: '追尾重力球' } },
  RADIANT: { pattern: 'heavy',  interval: 0.24, dmg: 2.8, speed: 280, stats: { power: 5, rate: 2, speed: 2 }, name: { en: 'Gilded Lance', zh: '鎏金重槍', ja: '黄金重槍' } },
  AETHER:  { pattern: 'twin',   interval: 0.10, dmg: 0.9, speed: 350, stats: { power: 2, rate: 5, speed: 5 }, name: { en: 'Seraph Twins', zh: '熾天雙翼', ja: '熾天双翼' } },
  IGNIS:   { pattern: 'burst',  interval: 0.2, dmg: 1.0, speed: 310, stats: { power: 4, rate: 2, speed: 3 }, name: { en: 'Crimson Burst', zh: '緋紅散彈', ja: '緋紅散弾' } },
  TIDE:    { pattern: 'wave',   interval: 0.12, dmg: 1.1, speed: 320, stats: { power: 3, rate: 4, speed: 4 }, name: { en: 'Tidal Weave', zh: '潮汐波紋', ja: '潮汐波紋' } },
  FLARE:   { pattern: 'rapid',  interval: 0.07, dmg: 0.75, speed: 340, stats: { power: 2, rate: 5, speed: 4 }, name: { en: 'Solar Gatling', zh: '日炎連射', ja: '日炎連射' } }
};

// Built-in archetype → pilot. DB characters go through pilotFromMuse().
function pilotFromArchetype(a) {
  const art = ARTS[a.key];
  const element = art ? art.element : 'CRYO';
  return {
    key: a.key, name: a.name, codename: a.codename, color: a.color,
    image: null, element, art, weapon: WEAPONS[element]
  };
}

export function pilotFromMuse(m) {
  const art = artForCard(m.key, m.element && m.element.en);
  const element = art.element;
  return {
    key: m.key, name: m.name, codename: m.codename, color: m.color || art.color,
    image: m.image || null, element, art, weapon: WEAPONS[element]
  };
}

// The roster: real characters first (with their photos), then fill any
// element that is not yet represented with its built-in archetype.
export function buildRoster(pool) {
  const fromDb = (pool || []).map(pilotFromMuse);
  const have = new Set(fromDb.map((p) => p.element));
  const builtIns = ARCHETYPES.map(pilotFromArchetype).filter((p) => !have.has(p.element));
  return fromDb.length ? [...fromDb, ...builtIns] : ARCHETYPES.map(pilotFromArchetype);
}

// What each art does in THIS game (the Arena copy describes the card effect).
export const ART_EFFECT = {
  frost:  { en: 'Clears enemy fire, freezes every foe for 3s and chills them for 7 damage.', zh: '清除敵彈，凍結所有敵人 3 秒並造成 7 點傷害。', ja: '敵弾を消し、全敵を3秒凍結して7ダメージ。' },
  nova:   { en: 'Clears enemy fire and detonates for 22 damage on everything.', zh: '清除敵彈，全畫面爆發 22 點傷害。', ja: '敵弾を消し、全体に22ダメージの爆発。' },
  void:   { en: 'Clears enemy fire, 12 damage to all and pulls every shard to you.', zh: '清除敵彈，全體 12 點傷害並吸回所有能量碎片。', ja: '敵弾を消し、全体12ダメージ＋破片を全回収。' },
  gild:   { en: 'Clears enemy fire, 60 damage to the toughest foe and 9 to the rest.', zh: '清除敵彈，對最強敵人造成 60 點、其餘 9 點傷害。', ja: '敵弾を消し、最強の敵に60、他に9ダメージ。' },
  aether: { en: 'Clears enemy fire, repairs 2 HP and deals 7 to all.', zh: '清除敵彈，回復 2 格耐久並對全體造成 7 點傷害。', ja: '敵弾を消し、HPを2回復＋全体7ダメージ。' },
  ignis:  { en: 'Clears enemy fire and raises a 6s shield; 7 damage to all.', zh: '清除敵彈，展開 6 秒護盾並對全體造成 7 點傷害。', ja: '敵弾を消し、6秒のシールド＋全体7ダメージ。' },
  tide:   { en: 'Clears enemy fire, repairs 1 HP, slows foes for 4s; 9 damage to all.', zh: '清除敵彈，回復 1 格耐久、敵人減速 4 秒並造成 9 點傷害。', ja: '敵弾を消し、HP1回復・4秒減速＋全体9ダメージ。' },
  flare:  { en: 'Clears enemy fire and triples your fire rate for 5s; 7 damage to all.', zh: '清除敵彈，5 秒內射速三倍並對全體造成 7 點傷害。', ja: '敵弾を消し、5秒間連射3倍＋全体7ダメージ。' }
};

// ---- best scores -----------------------------------------------------------
export function readBest() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}; } catch { return {}; }
}
export function saveBest(pilotKey, score) {
  const all = readBest();
  const prev = all[pilotKey] || 0;
  if (score <= prev) return false;
  all[pilotKey] = score;
  all.__top = Math.max(all.__top || 0, score);
  try { localStorage.setItem(BEST_KEY, JSON.stringify(all)); } catch { /* private mode */ }
  return true;
}

// ---- helpers ---------------------------------------------------------------
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ELEMENT_COLOR = {
  CRYO: '#7dd3fc', PLASMA: '#f9a8d4', GRAVITY: '#a78bfa', RADIANT: '#fbbf24',
  AETHER: '#6ee7b7', IGNIS: '#fb7185', TIDE: '#94a3b8', FLARE: '#f59e0b'
};

function makeStars() {
  const layers = [[], [], []];
  const counts = [70, 40, 18];
  layers.forEach((l, i) => {
    for (let k = 0; k < counts[i]; k++) l.push({ x: Math.random() * W, y: Math.random() * H, r: 0.5 + i * 0.6 + Math.random() * 0.5 });
  });
  return layers;
}

// ---- game ------------------------------------------------------------------
export function createGame(pilot, { reduced = false } = {}) {
  return {
    pilot, reduced,
    t: 0, timeScale: 1, slowUntil: 0,
    player: { x: W / 2, y: H - 140, vx: 0, r: 7, hp: HP_MAX, inv: 0, fireCd: 0, level: 1, shield: 0, overdrive: 0, regen: 0, bank: 0 },
    bullets: [], foeBullets: [], enemies: [], drops: [], parts: [], texts: [], rings: [],
    stars: makeStars(),
    wave: 0, waveQueue: [], spawnCd: 0, waveGap: 1.2, waveCleared: true,
    score: 0, kills: 0, combo: 0, comboT: 0, maxCombo: 0, shots: 0, hits: 0,
    art: 0, shake: 0, flash: 0,
    over: false, events: []
  };
}

function ev(s, e) { s.events.push(e); }

// ---- waves -----------------------------------------------------------------
function buildWave(n) {
  const q = [];
  if (n % 5 === 0) {
    q.push({ type: 'boss', delay: 1.6 });
    for (let i = 0; i < 4; i++) q.push({ type: 'drone', delay: 3 });
    return q;
  }
  const count = 6 + Math.floor(n * 1.6);
  for (let i = 0; i < count; i++) {
    let type = 'drone';
    const r = Math.random();
    if (n >= 2 && r < 0.35) type = 'weaver';
    if (n >= 3 && r < 0.12 + n * 0.01) type = 'gunner';
    q.push({ type, delay: Math.max(0.28, 0.9 - n * 0.05) + Math.random() * 0.3 });
  }
  return q;
}

function spawn(s, type) {
  const n = s.wave;
  const hpScale = 1 + n * 0.16;
  const element = pick(ELEMENTS);
  const base = { id: Math.random(), type, element, color: ELEMENT_COLOR[element], t: 0, hit: 0, frozen: 0, slow: 0, fireCd: rand(0.8, 2) };
  if (type === 'drone') {
    s.enemies.push({ ...base, x: rand(40, W - 40), y: -30, vy: rand(95, 130) + n * 4, r: 16, hp: 2 * hpScale, max: 2 * hpScale, score: 100 });
  } else if (type === 'weaver') {
    s.enemies.push({ ...base, x: rand(90, W - 90), x0: 0, y: -30, vy: 80 + n * 3, amp: rand(60, 120), freq: rand(1.4, 2.2), r: 18, hp: 3.5 * hpScale, max: 3.5 * hpScale, score: 160 });
    s.enemies[s.enemies.length - 1].x0 = s.enemies[s.enemies.length - 1].x;
  } else if (type === 'gunner') {
    s.enemies.push({ ...base, x: rand(80, W - 80), y: -40, vy: 120, stopY: rand(130, 260), life: 9, r: 24, hp: 10 * hpScale, max: 10 * hpScale, score: 420 });
  } else if (type === 'boss') {
    const lvl = n / 5;
    const hp = 220 + 120 * lvl;
    s.enemies.push({ ...base, type: 'boss', x: W / 2, y: -90, vy: 70, stopY: 175, r: 58, hp, max: hp, score: 5000 * lvl, phase: 0, spin: 0 });
    ev(s, { type: 'boss' });
  }
}

// ---- shooting --------------------------------------------------------------
function pShot(s, x, y, vx, vy, extra = {}) {
  s.bullets.push({ x, y, vx, vy, r: 4, dmg: s.pilot.weapon.dmg, color: s.pilot.color, life: 1.6, ...extra });
  s.shots += 1;
}

function firePlayer(s) {
  const p = s.player;
  const w = s.pilot.weapon;
  const x = p.x, y = p.y - 20;
  const lvl = p.level;
  switch (w.pattern) {
    case 'needle':
      pShot(s, x - 6, y, 0, -900, { r: 3, pierce: 2, kind: 'needle' });
      pShot(s, x + 6, y, 0, -900, { r: 3, pierce: 2, kind: 'needle' });
      break;
    case 'spread':
      [-0.16, 0, 0.16].forEach((a) => pShot(s, x, y, Math.sin(a) * 720, -Math.cos(a) * 720));
      break;
    case 'homing':
      pShot(s, x - 10, y, -60, -560, { r: 6, homing: true, kind: 'orb' });
      pShot(s, x + 10, y, 60, -560, { r: 6, homing: true, kind: 'orb' });
      break;
    case 'heavy':
      pShot(s, x, y - 4, 0, -760, { r: 8, kind: 'lance' });
      break;
    case 'twin':
      pShot(s, x - 9, y, 0, -880, { r: 3 });
      pShot(s, x + 9, y, 0, -880, { r: 3 });
      break;
    case 'burst':
      [-0.36, -0.18, 0, 0.18, 0.36].forEach((a) => pShot(s, x, y, Math.sin(a) * 700, -Math.cos(a) * 700, { life: 1.1 }));
      break;
    case 'wave':
      pShot(s, x, y, 0, -760, { r: 4, wave: 1, x0: x, kind: 'wave' });
      pShot(s, x, y, 0, -760, { r: 4, wave: -1, x0: x, kind: 'wave' });
      break;
    case 'rapid':
    default:
      pShot(s, x + rand(-5, 5), y, rand(-25, 25), -940, { r: 3 });
  }
  // weapon level adds wing shots
  if (lvl >= 2) {
    pShot(s, x - 18, y + 10, -110, -800, { r: 3, dmg: w.dmg * 0.6 });
    pShot(s, x + 18, y + 10, 110, -800, { r: 3, dmg: w.dmg * 0.6 });
  }
  if (lvl >= 3) {
    pShot(s, x - 26, y + 16, -260, -740, { r: 3, dmg: w.dmg * 0.5 });
    pShot(s, x + 26, y + 16, 260, -740, { r: 3, dmg: w.dmg * 0.5 });
  }
}

function eShot(s, x, y, ang, speed, color, r = 5) {
  s.foeBullets.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r, color });
}

function enemyFire(s, e) {
  const p = s.player;
  const toP = Math.atan2(p.y - e.y, p.x - e.x);
  const sp = 170 + s.wave * 6;
  if (e.type === 'drone') {
    if (s.wave >= 2) eShot(s, e.x, e.y + 10, toP, sp, e.color);
    e.fireCd = rand(2.2, 3.4);
  } else if (e.type === 'weaver') {
    [-0.3, 0, 0.3].forEach((d) => eShot(s, e.x, e.y + 10, Math.PI / 2 + d, sp * 0.9, e.color));
    e.fireCd = rand(2.4, 3.2);
  } else if (e.type === 'gunner') {
    const n = 10;
    const off = e.t;
    for (let i = 0; i < n; i++) eShot(s, e.x, e.y, off + (i / n) * Math.PI * 2, sp * 0.8, e.color, 6);
    e.fireCd = 2.1;
  } else if (e.type === 'boss') {
    e.phase = (e.phase + 1) % 3;
    if (e.phase === 0) {          // spiral bloom
      for (let i = 0; i < 18; i++) eShot(s, e.x, e.y, e.spin + (i / 18) * Math.PI * 2, sp * 0.75, e.color, 6);
      e.spin += 0.35;
      e.fireCd = 1.1;
    } else if (e.phase === 1) {   // aimed fan
      for (let i = -3; i <= 3; i++) eShot(s, e.x, e.y + 40, toP + i * 0.12, sp * 1.1, '#ffffff', 5);
      e.fireCd = 0.9;
    } else {                      // twin streams
      for (let i = 0; i < 6; i++) {
        eShot(s, e.x - 44, e.y + 20, Math.PI / 2 - 0.5 + i * 0.2, sp, e.color, 5);
        eShot(s, e.x + 44, e.y + 20, Math.PI / 2 - 0.5 + i * 0.2, sp, e.color, 5);
      }
      e.fireCd = 1.4;
    }
  }
}

// ---- particles -------------------------------------------------------------
function burst(s, x, y, color, n = 14, speed = 220) {
  const count = s.reduced ? Math.ceil(n / 3) : n;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(speed * 0.3, speed);
    s.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.35, 0.8), max: 0.8, r: rand(1, 3), color });
  }
}
function ring(s, x, y, color, max = 80) { s.rings.push({ x, y, r: 6, max, color, life: 0.45 }); }
function popText(s, x, y, text, color) { s.texts.push({ x, y, text, color, life: 0.8 }); }

// ---- damage ----------------------------------------------------------------
function hurtEnemy(s, e, dmg, crit) {
  e.hp -= dmg;
  e.hit = 0.08;
  if (crit) popText(s, e.x, e.y - e.r - 6, 'WEAK', '#ffffff');
  if (e.hp <= 0 && !e.dead) killEnemy(s, e);
}

function killEnemy(s, e) {
  e.dead = true;
  s.kills += 1;
  s.combo += 1;
  s.comboT = 2.2;
  s.maxCombo = Math.max(s.maxCombo, s.combo);
  const mult = 1 + Math.min(s.combo, 50) * 0.05;
  const gained = Math.round(e.score * mult);
  s.score += gained;
  s.art = Math.min(ART_MAX, s.art + (e.type === 'boss' ? 40 : e.type === 'gunner' ? 9 : 4));
  burst(s, e.x, e.y, e.color, e.type === 'boss' ? 60 : 16, e.type === 'boss' ? 420 : 240);
  ring(s, e.x, e.y, e.color, e.type === 'boss' ? 260 : 70);
  if (e.type !== 'drone') popText(s, e.x, e.y, '+' + gained, e.color);
  // drops
  const shards = e.type === 'boss' ? 14 : e.type === 'gunner' ? 4 : Math.random() < 0.45 ? 1 : 0;
  for (let i = 0; i < shards; i++) s.drops.push({ kind: 'shard', x: e.x + rand(-14, 14), y: e.y + rand(-14, 14), vx: rand(-60, 60), vy: rand(-120, -30), r: 6 });
  if (e.type === 'gunner' || e.type === 'boss' || Math.random() < 0.025) s.drops.push({ kind: 'power', x: e.x, y: e.y, vx: 0, vy: -60, r: 10 });
  if (e.type === 'boss' || (s.player.hp < HP_MAX && Math.random() < 0.018)) s.drops.push({ kind: 'repair', x: e.x + 20, y: e.y, vx: 0, vy: -60, r: 10 });
  if (e.type === 'boss') {
    s.shake = 22; s.flash = 0.6;
    s.slowUntil = s.t + 0.9; // hit-stop on boss kill
    ev(s, { type: 'bossDown' });
  } else {
    s.shake = Math.max(s.shake, 3);
  }
}

function hurtPlayer(s) {
  const p = s.player;
  if (p.inv > 0 || p.shield > 0 || s.over) return;
  p.hp -= 1;
  p.inv = 1.4;
  p.level = Math.max(1, p.level - 1);
  s.combo = 0;
  s.shake = 16;
  burst(s, p.x, p.y, '#ffffff', 22, 260);
  ev(s, { type: 'hurt', hp: p.hp });
  // mercy: clear bullets near the player
  s.foeBullets = s.foeBullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 140);
  if (p.hp <= 0) {
    s.over = true;
    s.slowUntil = s.t + 1.2;
    burst(s, p.x, p.y, s.pilot.color, 70, 420);
    ring(s, p.x, p.y, s.pilot.color, 300);
    ev(s, { type: 'over' });
  }
}

// ---- signature art ---------------------------------------------------------
export function canFireArt(s) { return s.art >= ART_MAX && !s.over; }

export function fireArt(s) {
  if (!canFireArt(s)) return false;
  s.art = 0;
  const p = s.player;
  const fx = s.pilot.art.fx;
  // every art wipes enemy fire and converts it into score shards
  s.foeBullets.forEach((b, i) => { if (i % 3 === 0) s.drops.push({ kind: 'shard', x: b.x, y: b.y, vx: 0, vy: -40, r: 6 }); });
  s.foeBullets = [];
  const all = (dmg) => s.enemies.forEach((e) => hurtEnemy(s, e, e.type === 'boss' ? dmg * 1.5 : dmg, false));
  switch (fx) {
    case 'frost':  s.enemies.forEach((e) => { e.frozen = 3.2; }); all(7); break;
    case 'nova':   all(22); break;
    case 'void':   all(12); s.drops.forEach((d) => { d.magnet = true; }); break;
    case 'gild': {
      const strongest = s.enemies.reduce((m, e) => (!m || e.hp > m.hp ? e : m), null);
      if (strongest) hurtEnemy(s, strongest, 60, false);
      all(9); break;
    }
    case 'aether': p.hp = Math.min(HP_MAX, p.hp + 2); all(7); break;
    case 'ignis':  p.shield = 6; all(7); break;
    case 'tide':   p.hp = Math.min(HP_MAX, p.hp + 1); s.enemies.forEach((e) => { e.slow = 4; }); all(9); break;
    case 'flare':  p.overdrive = 5.5; all(7); break;
    default: all(10);
  }
  s.shake = 18; s.flash = 0.5;
  s.slowUntil = s.t + 1.1;
  ring(s, p.x, p.y, s.pilot.color, 700);
  burst(s, p.x, p.y, s.pilot.color, 50, 520);
  ev(s, { type: 'art' });
  return true;
}

// ---- step ------------------------------------------------------------------
// input: { keys: {x,y} in -1..1, target: {x,y}|null, art: bool }
export function step(s, rawDt, input) {
  const realDt = Math.min(rawDt, 1 / 30);
  s.t += realDt;
  const slow = s.t < s.slowUntil ? 0.25 : 1;
  const dt = realDt * slow;
  const p = s.player;

  // stars always drift (even during game over) for a living backdrop
  const sp = [22, 55, 120];
  s.stars.forEach((layer, i) => layer.forEach((st) => { st.y += sp[i] * dt; if (st.y > H) { st.y = -2; st.x = Math.random() * W; } }));

  // ---- player
  if (!s.over) {
    const speed = p.overdrive > 0 ? s.pilot.weapon.speed * 1.15 : s.pilot.weapon.speed;
    if (input.target) {
      const dx = input.target.x - p.x, dy = input.target.y - p.y;
      const d = Math.hypot(dx, dy);
      const maxStep = speed * 2.4 * dt;
      if (d > 0.5) { const k = Math.min(1, maxStep / d); p.x += dx * k; p.y += dy * k; p.vx = dx; }
      else p.vx = 0;
    } else {
      p.x += input.keys.x * speed * dt;
      p.y += input.keys.y * speed * dt;
      p.vx = input.keys.x * speed;
    }
    p.x = clamp(p.x, 22, W - 22);
    p.y = clamp(p.y, 60, H - 40);

    p.inv = Math.max(0, p.inv - dt);
    p.shield = Math.max(0, p.shield - dt);
    p.overdrive = Math.max(0, p.overdrive - dt);
    p.fireCd -= dt;
    if (p.fireCd <= 0) {
      firePlayer(s);
      p.fireCd = s.pilot.weapon.interval / (p.overdrive > 0 ? 3 : 1);
    }
    if (s.pilot.element === 'AETHER') {   // seraph passive: slow self-repair
      p.regen += dt;
      if (p.regen > 28) { p.regen = 0; if (p.hp < HP_MAX) { p.hp += 1; popText(s, p.x, p.y - 30, '+1', '#6ee7b7'); ev(s, { type: 'heal' }); } }
    }
    // thruster
    if (!s.reduced || Math.random() < 0.3) {
      s.parts.push({ x: p.x + rand(-4, 4), y: p.y + 20, vx: rand(-20, 20), vy: rand(140, 220), life: 0.25, max: 0.25, r: rand(1.5, 3), color: s.pilot.color });
    }
    if (input.art) fireArt(s);
  }

  // ---- combo decay
  if (s.comboT > 0) { s.comboT -= dt; if (s.comboT <= 0) s.combo = 0; }

  // ---- waves
  if (!s.over) {
    if (s.waveQueue.length === 0 && s.enemies.length === 0) {
      if (!s.waveCleared) { s.waveCleared = true; s.waveGap = 1.6; }
      s.waveGap -= dt;
      if (s.waveGap <= 0) {
        s.wave += 1;
        s.waveQueue = buildWave(s.wave);
        s.spawnCd = 0.6;
        s.waveCleared = false;
        ev(s, { type: 'wave', n: s.wave, boss: s.wave % 5 === 0 });
      }
    } else if (s.waveQueue.length) {
      s.spawnCd -= dt;
      if (s.spawnCd <= 0) {
        const next = s.waveQueue.shift();
        spawn(s, next.type);
        s.spawnCd = s.waveQueue.length ? s.waveQueue[0].delay : 0;
      }
    }
  }

  // ---- player bullets
  for (const b of s.bullets) {
    b.life -= dt;
    if (b.homing && s.enemies.length) {
      let best = null, bd = 1e9;
      for (const e of s.enemies) { const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd) { bd = d; best = e; } }
      if (best) {
        const a = Math.atan2(best.y - b.y, best.x - b.x);
        const v = Math.hypot(b.vx, b.vy);
        const cur = Math.atan2(b.vy, b.vx);
        let diff = a - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const na = cur + clamp(diff, -6 * dt, 6 * dt);
        b.vx = Math.cos(na) * v; b.vy = Math.sin(na) * v;
      }
    }
    b.y += b.vy * dt;
    if (b.wave) { b.age = (b.age || 0) + dt; b.x = b.x0 + Math.sin(b.age * 14) * 22 * b.wave; }
    else b.x += b.vx * dt;
    if (b.y < -20 || b.x < -20 || b.x > W + 20 || b.life <= 0) { b.dead = true; continue; }
    for (const e of s.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
        const crit = beats(s.pilot.element, e.element);
        s.hits += 1;
        hurtEnemy(s, e, b.dmg * (crit ? ELEMENT_ADVANTAGE : 1), crit && Math.random() < 0.25);
        if (!s.reduced) s.parts.push({ x: b.x, y: b.y, vx: rand(-60, 60), vy: rand(-80, 20), life: 0.18, max: 0.18, r: 2, color: '#ffffff' });
        if (b.pierce) { b.pierce -= 1; if (b.pierce <= 0) b.dead = true; }
        else b.dead = true;
        break;
      }
    }
  }
  s.bullets = s.bullets.filter((b) => !b.dead);

  // ---- enemies
  for (const e of s.enemies) {
    if (e.dead) continue;
    e.hit = Math.max(0, e.hit - dt);
    if (e.frozen > 0) { e.frozen -= dt; continue; }
    const k = e.slow > 0 ? 0.35 : 1;
    if (e.slow > 0) e.slow -= dt;
    const edt = dt * k;
    e.t += edt;
    if (e.type === 'drone') e.y += e.vy * edt;
    else if (e.type === 'weaver') { e.y += e.vy * edt; e.x = e.x0 + Math.sin(e.t * e.freq) * e.amp; }
    else if (e.type === 'gunner') {
      if (e.y < e.stopY) e.y += e.vy * edt;
      e.life -= edt;
      if (e.life <= 0) e.y += 160 * edt; // leave
      if (e.life <= 0 && e.y > H + 60) e.dead = true;
    } else if (e.type === 'boss') {
      if (e.y < e.stopY) e.y += e.vy * edt;
      else e.x = W / 2 + Math.sin(e.t * 0.6) * 150;
    }
    if (e.y > H + 60) { e.dead = true; e.escaped = true; continue; }
    if (e.y > 20 && !s.over) {
      e.fireCd -= edt;
      if (e.fireCd <= 0) enemyFire(s, e);
    }
    // body collision
    if (!s.over && Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r + 6) {
      hurtPlayer(s);
      if (e.type !== 'boss') hurtEnemy(s, e, 999, false);
    }
  }
  s.enemies = s.enemies.filter((e) => !e.dead);

  // ---- enemy bullets
  for (const b of s.foeBullets) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y > H + 20 || b.y < -40 || b.x < -20 || b.x > W + 20) { b.dead = true; continue; }
    if (!s.over && Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r) {
      if (p.shield > 0) { b.dead = true; burst(s, b.x, b.y, s.pilot.color, 4, 120); continue; }
      b.dead = true;
      hurtPlayer(s);
    }
  }
  s.foeBullets = s.foeBullets.filter((b) => !b.dead);

  // ---- drops
  for (const d of s.drops) {
    const dx = p.x - d.x, dy = p.y - d.y;
    const dist = Math.hypot(dx, dy);
    if (!s.over && (d.magnet || dist < 120)) {
      const pull = d.magnet ? 900 : 520;
      d.vx += (dx / (dist || 1)) * pull * dt;
      d.vy += (dy / (dist || 1)) * pull * dt;
    } else {
      d.vy = Math.min(d.vy + 160 * dt, 120);
      d.vx *= 0.96;
    }
    d.x += d.vx * dt; d.y += d.vy * dt;
    if (d.y > H + 20) d.dead = true;
    if (!s.over && dist < p.r + d.r + 14) {
      d.dead = true;
      if (d.kind === 'shard') { s.art = Math.min(ART_MAX, s.art + 2); s.score += 25; }
      else if (d.kind === 'power') {
        if (p.level < 3) { p.level += 1; popText(s, p.x, p.y - 34, 'POWER UP', s.pilot.color); }
        else { s.score += 1000; popText(s, p.x, p.y - 34, '+1000', s.pilot.color); }
        ev(s, { type: 'power', level: p.level });
      } else if (d.kind === 'repair') {
        p.hp = Math.min(HP_MAX, p.hp + 1);
        popText(s, p.x, p.y - 34, 'REPAIR', '#6ee7b7');
        ev(s, { type: 'heal' });
      }
    }
  }
  s.drops = s.drops.filter((d) => !d.dead);

  // ---- fx
  for (const q of s.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.97; q.vy *= 0.97; }
  s.parts = s.parts.filter((q) => q.life > 0);
  if (s.parts.length > 900) s.parts.splice(0, s.parts.length - 900);
  for (const r of s.rings) { r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 9); }
  s.rings = s.rings.filter((r) => r.life > 0);
  for (const t of s.texts) { t.life -= dt; t.y -= 40 * dt; }
  s.texts = s.texts.filter((t) => t.life > 0);
  s.shake = Math.max(0, s.shake - realDt * 60);
  s.flash = Math.max(0, s.flash - realDt * 1.6);
}

// ---- render ----------------------------------------------------------------
function poly(ctx, x, y, r, sides, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function render(ctx, s, img) {
  const p = s.player;
  ctx.save();
  // background
  ctx.fillStyle = '#04050d';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.5, H * 0.15, 20, W * 0.5, H * 0.3, H * 0.9);
  g.addColorStop(0, hexA(s.pilot.color, 0.16));
  g.addColorStop(1, 'rgba(4,5,13,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (s.shake > 0 && !s.reduced) ctx.translate(rand(-s.shake, s.shake) * 0.5, rand(-s.shake, s.shake) * 0.5);

  // perspective grid floor lines
  ctx.strokeStyle = 'rgba(125,211,252,0.05)';
  ctx.lineWidth = 1;
  const gy = (s.t * 60) % 60;
  for (let y = gy; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // stars
  s.stars.forEach((layer, i) => {
    ctx.fillStyle = i === 2 ? 'rgba(232,236,244,0.85)' : i === 1 ? 'rgba(232,236,244,0.5)' : 'rgba(232,236,244,0.28)';
    layer.forEach((st) => { ctx.fillRect(st.x, st.y, st.r, st.r * (i === 2 ? 3 : 1)); });
  });

  ctx.globalCompositeOperation = 'lighter';

  // drops
  for (const d of s.drops) {
    if (d.kind === 'shard') {
      ctx.fillStyle = hexA(s.pilot.color, 0.9);
      poly(ctx, d.x, d.y, 5, 4, s.t * 4);
      ctx.fill();
    } else {
      const c = d.kind === 'power' ? s.pilot.color : '#6ee7b7';
      ctx.strokeStyle = c; ctx.lineWidth = 2;
      poly(ctx, d.x, d.y, 11, 6, s.t * 2);
      ctx.stroke();
      ctx.fillStyle = c;
      ctx.font = '700 10px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(d.kind === 'power' ? 'P' : '+', d.x, d.y + 0.5);
    }
  }

  // player bullets
  for (const b of s.bullets) {
    ctx.fillStyle = hexA(b.color, 0.35);
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    if (b.kind === 'needle' || b.kind === 'lance') {
      ctx.fillRect(b.x - b.r / 2, b.y - b.r * 3, b.r, b.r * 6);
    } else {
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  // particles
  for (const q of s.parts) {
    ctx.fillStyle = hexA(q.color, Math.max(0, q.life / q.max));
    ctx.fillRect(q.x - q.r / 2, q.y - q.r / 2, q.r, q.r);
  }
  // shock rings
  for (const r of s.rings) {
    ctx.strokeStyle = hexA(r.color, Math.max(0, r.life / 0.45) * 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.globalCompositeOperation = 'source-over';

  // enemies
  for (const e of s.enemies) {
    const c = e.hit > 0 ? '#ffffff' : e.color;
    ctx.save();
    ctx.shadowColor = e.color; ctx.shadowBlur = s.reduced ? 0 : 14;
    ctx.fillStyle = 'rgba(8,10,22,0.92)';
    ctx.strokeStyle = c; ctx.lineWidth = e.type === 'boss' ? 3 : 2;
    if (e.type === 'drone') { poly(ctx, e.x, e.y, e.r, 4, Math.PI / 4 + e.t); }
    else if (e.type === 'weaver') { poly(ctx, e.x, e.y, e.r, 3, Math.PI / 2); }
    else if (e.type === 'gunner') { poly(ctx, e.x, e.y, e.r, 6, e.t * 0.6); }
    else { poly(ctx, e.x, e.y, e.r, 6, 0); }
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    if (e.type === 'boss') {
      // rotating armour arcs + core
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        const a = e.t * 1.2 + (i * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 16, a, a + 1.2); ctx.stroke();
      }
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(e.x, e.y, 12 + Math.sin(e.t * 6) * 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.type === 'gunner' ? 5 : 3, 0, Math.PI * 2); ctx.fill();
    }
    if (e.frozen > 0) {
      ctx.strokeStyle = 'rgba(125,211,252,0.9)'; ctx.lineWidth = 1.5;
      poly(ctx, e.x, e.y, e.r + 6, 6, 0); ctx.stroke();
    }
    // hp tick for sturdy foes
    if (e.type === 'gunner' && e.hp < e.max) {
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(e.x - 20, e.y - e.r - 10, 40, 3);
      ctx.fillStyle = e.color; ctx.fillRect(e.x - 20, e.y - e.r - 10, 40 * Math.max(0, e.hp / e.max), 3);
    }
    ctx.restore();
  }

  // enemy bullets — bright core + coloured rim so they always read on top
  for (const b of s.foeBullets) {
    ctx.fillStyle = hexA(b.color, 0.35);
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 1.5, 0, Math.PI * 2); ctx.fill();
  }

  // player
  if (!s.over) {
    const blink = p.inv > 0 && Math.floor(s.t * 18) % 2 === 0;
    if (!blink) {
      const tilt = clamp(p.vx / 900, -0.25, 0.25);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(tilt);
      // wings
      ctx.fillStyle = hexA(s.pilot.color, 0.85);
      ctx.beginPath(); ctx.moveTo(-34, 14); ctx.lineTo(-12, -2); ctx.lineTo(-14, 16); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(34, 14); ctx.lineTo(12, -2); ctx.lineTo(14, 16); ctx.closePath(); ctx.fill();
      // portrait pod
      ctx.shadowColor = s.pilot.color; ctx.shadowBlur = s.reduced ? 0 : 22;
      ctx.fillStyle = '#0a0c1a';
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.clip();
      if (img && img.complete && img.naturalWidth) {
        const ar = img.naturalWidth / img.naturalHeight;
        const h = 38 / Math.min(1, ar), w = h * ar;
        ctx.drawImage(img, -w / 2, -19, w, h);
      } else {
        const pg = ctx.createLinearGradient(-19, -19, 19, 19);
        pg.addColorStop(0, s.pilot.color); pg.addColorStop(1, '#0a0c1a');
        ctx.fillStyle = pg; ctx.fillRect(-19, -19, 38, 38);
        ctx.fillStyle = '#04050d';
        ctx.font = '400 13px Michroma, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText((s.pilot.codename || 'NM').slice(0, 2), 0, 1);
      }
      ctx.restore();
      ctx.strokeStyle = s.pilot.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      // the true hitbox, always visible (genre convention)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.pilot.color; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.shield > 0) {
      ctx.strokeStyle = hexA(s.pilot.color, 0.5 + Math.sin(s.t * 10) * 0.2);
      ctx.lineWidth = 2;
      poly(ctx, p.x, p.y, 36, 6, s.t);
      ctx.stroke();
    }
  }

  // floating text
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '600 12px "Space Grotesk", sans-serif';
  for (const t of s.texts) {
    ctx.fillStyle = hexA(t.color.length === 7 ? t.color : '#ffffff', Math.min(1, t.life * 2));
    ctx.fillText(t.text, t.x, t.y);
  }

  ctx.restore();

  if (s.flash > 0) {
    ctx.fillStyle = hexA(s.pilot.color, s.flash * 0.35);
    ctx.fillRect(0, 0, W, H);
  }
}

// Which boss is up, for the HUD bar.
export function bossOf(s) { return s.enemies.find((e) => e.type === 'boss') || null; }
