import React from 'react';
import { motion, AnimatePresence, useReducedMotion, animate } from 'framer-motion';
import { FxLayer, elLabel } from '../game/parts.jsx';
import { posterStyle } from '../oracle/parts.jsx';
import { FoeSprite, SceneBg } from './Sprites.jsx';
import {
  newBattle, advance, forecast, isFrozen, skipFrozen, foeTurn, perform, autoChoice,
  skillsOf, artOf, canUse, alive, living, unitOf, clone, ITEMS, STATUS_LABEL, KITS
} from '../../lib/chronicle.js';

const tx = (o, lang) => (o ? o[lang] || o.en : '');
const EASE = [0.22, 1, 0.36, 1];
const ELEMENT_COLOR = {
  CRYO: '#7dd3fc', PLASMA: '#f9a8d4', GRAVITY: '#a78bfa', RADIANT: '#fbbf24',
  AETHER: '#6ee7b7', IGNIS: '#fb7185', TIDE: '#94a3b8', FLARE: '#f59e0b'
};
let fid = 0;

export const BUI = {
  en: { attack: 'ATTACK', skills: 'SKILLS', guard: 'GUARD', items: 'ITEMS', art: 'ART', auto: 'AUTO', back: 'BACK', target: 'CHOOSE A TARGET', ally: 'CHOOSE AN ALLY', fallen: 'CHOOSE A FALLEN ALLY', none: 'Nothing to use', turn: 'NEXT', en: 'EN', weak: 'WEAK', crit: 'CRITICAL', resist: 'RESIST', skip: 'FROZEN — TURN LOST', lock: 'LOCK-ON', incoming: 'INCOMING', victory: 'VICTORY', defeat: 'DEFEATED', retry: 'RETRY BATTLE', quit: 'BACK TO TITLE', cont: 'CONTINUE', lvup: 'LEVEL UP', guardDesc: 'Halve damage until your next turn and recover 10 EN.', artLocked: 'Fill the ART gauge to unleash', keys: '↑↓ select · Enter confirm · Esc back' },
  zh: { attack: '攻擊', skills: '技能', guard: '防禦', items: '道具', art: '必殺', auto: '自動', back: '返回', target: '選擇目標', ally: '選擇隊友', fallen: '選擇倒下的隊友', none: '沒有可用的道具', turn: '行動順序', en: 'EN', weak: '弱點', crit: '暴擊', resist: '抵抗', skip: '凍結 — 無法行動', lock: '鎖定', incoming: '即將發動', victory: '戰鬥勝利', defeat: '全員倒下', retry: '重新挑戰', quit: '回到標題', cont: '繼續', lvup: '等級提升', guardDesc: '到下次行動前傷害減半，並回復 10 EN。', artLocked: 'ART 量表集滿即可發動', keys: '↑↓ 選擇 · Enter 確認 · Esc 返回' },
  ja: { attack: 'こうげき', skills: 'スキル', guard: 'ぼうぎょ', items: 'アイテム', art: '必殺', auto: 'オート', back: 'もどる', target: '対象を選択', ally: '味方を選択', fallen: '倒れた味方を選択', none: '使えるアイテムがない', turn: '行動順', en: 'EN', weak: '弱点', crit: 'クリティカル', resist: '抵抗', skip: '凍結 — 行動不能', lock: 'ロックオン', incoming: '発動予告', victory: '勝利', defeat: '全滅', retry: '再挑戦', quit: 'タイトルへ', cont: 'つづける', lvup: 'レベルアップ', guardDesc: '次の行動までダメージ半減、EN を10回復。', artLocked: 'ARTゲージが満タンで発動', keys: '↑↓ 選択 · Enter 決定 · Esc もどる' }
};

function Portrait({ unit, className = '' }) {
  return unit.image
    ? <img src={unit.image} alt="" draggable={false} className={'absolute inset-0 w-full h-full object-cover object-top ' + className} />
    : <div className={'absolute inset-0 ' + className} style={posterStyle(unit.color)} />;
}

function Bar({ value, max, color, h = 'h-1.5', className = '' }) {
  return (
    <div className={`${h} rounded-full bg-white/10 overflow-hidden ${className}`}>
      <div className="h-full rounded-full origin-left transition-transform duration-500 ease-out"
        style={{ transform: `scaleX(${Math.max(0, value / max)})`, background: color }} />
    </div>
  );
}

function StatusChips({ unit, lang }) {
  const keys = Object.keys(unit.status || {});
  if (!keys.length) return null;
  return (
    <div className="flex flex-wrap gap-1 justify-center">
      {keys.map((k) => (
        <span key={k} className="font-mono text-[8px] tracking-[0.1em] px-1.5 py-px rounded bg-ink/80 text-chrome/80"
          style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.15)' }}>{tx(STATUS_LABEL[k], lang)}</span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
export default function BattleScene({ lang, pilots, level, battleId, bag, perk, scene, onWin, onLose, onQuit }) {
  const t = BUI[lang] || BUI.en;
  const reduce = useReducedMotion();
  const [s, setS] = React.useState(null);
  const [mode, setMode] = React.useState('anim');      // anim | menu | skills | items | target | over
  const [cursor, setCursor] = React.useState(0);
  const [pending, setPending] = React.useState(null);  // { kind, skill|item, targetType }
  const [tIdx, setTIdx] = React.useState(0);
  const [auto, setAuto] = React.useState(false);
  const [acting, setActing] = React.useState(null);    // uid lunging
  const [flash, setFlash] = React.useState({});        // uid → n
  const [floats, setFloats] = React.useState([]);
  const [impacts, setImpacts] = React.useState([]);
  const [banner, setBanner] = React.useState(null);
  const [burst, setBurst] = React.useState(null);
  const [shake, setShake] = React.useState(0);
  const [result, setResult] = React.useState(null);

  const sRef = React.useRef(null);
  const autoRef = React.useRef(false);
  const timers = React.useRef([]);
  const stageRef = React.useRef(null);
  const nodes = React.useRef({});
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.current.push(id); return id; };
  React.useEffect(() => () => timers.current.forEach(clearTimeout), []);
  React.useEffect(() => {
    autoRef.current = auto;
    // switching AUTO on mid-turn takes over the current command too
    const cur = sRef.current;
    if (auto && cur && cur.active && !cur.outcome && ['menu', 'skills', 'items', 'target'].includes(mode)) {
      const a = unitOf(cur, cur.active);
      if (a && a.side === 'party') act(autoChoice(cur, cur.active));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);
  const clearBurst = React.useCallback(() => setBurst(null), []);
  React.useEffect(() => {
    if (!shake || reduce || !stageRef.current) return;
    const c = animate(stageRef.current, { x: [0, -8, 7, -4, 2, 0] }, { duration: 0.36 });
    return () => c.stop();
  }, [shake, reduce]);

  // position of a unit inside the stage, in % so floaters survive resizes
  const posOf = (uid) => {
    const el = nodes.current[uid], st = stageRef.current;
    if (!el || !st) return { x: 50, y: 50 };
    const r = el.getBoundingClientRect(), sr = st.getBoundingClientRect();
    return { x: ((r.left + r.width / 2 - sr.left) / sr.width) * 100, y: ((r.top + r.height * 0.35 - sr.top) / sr.height) * 100 };
  };
  const pop = (uid, text, kind, big = false) => {
    const p = posOf(uid);
    const f = { id: 'f' + ++fid, ...p, text, kind, big, dx: (Math.random() - 0.5) * 6 };
    setFloats((x) => [...x, f]);
    later(() => setFloats((x) => x.filter((y) => y.id !== f.id)), 1100);
  };

  // ---- event playback ------------------------------------------------------
  // Shows the action against the OLD state, swaps in the new state at the
  // moment of impact, then plays numbers in sequence.
  const play = (next, done) => {
    const evs = next.events;
    let tm = 0;
    let committed = false;
    const commit = () => { if (!committed) { committed = true; sRef.current = next; setS(next); } };
    const prev = sRef.current;
    evs.forEach((e) => {
      if (e.type === 'act') {
        const u = unitOf(prev, e.uid) || unitOf(next, e.uid);
        later(() => {
          setActing(e.uid);
          setBanner({ id: 'b' + ++fid, text: tx(e.name, lang), color: u.side === 'party' ? u.color : ELEMENT_COLOR[u.element], side: u.side });
        }, tm);
        later(() => setActing(null), tm + 520);
        tm += reduce ? 200 : 380;
      } else if (e.type === 'art') {
        later(() => setBurst({ id: 'a' + ++fid, fx: e.fx, color: e.color, title: e.codename, subtitle: tx(e.name, lang), long: true }), tm);
        tm += reduce ? 400 : 1500;
      } else if (e.type === 'hit') {
        later(() => {
          commit();
          setFlash((f) => ({ ...f, [e.uid]: (f[e.uid] || 0) + 1 }));
          const from = e.from && (unitOf(next, e.from));
          setImpacts((x) => [...x, { id: 'i' + ++fid, ...posOf(e.uid), color: from ? (from.side === 'party' ? from.color : ELEMENT_COLOR[from.element]) : '#fb7185' }]);
          pop(e.uid, String(e.amount), e.dot ? 'dot' : e.crit ? 'crit' : 'dmg', e.crit || e.amount > 400);
          if (e.weak) later(() => pop(e.uid, t.weak, 'tag'), 120);
          if (e.crit || e.amount > 380) setShake((n) => n + 1);
        }, tm);
        tm += 170;
      } else if (e.type === 'heal' || e.type === 'revive' || e.type === 'en') {
        later(() => { commit(); pop(e.uid, e.type === 'en' ? `+${e.amount} EN` : e.type === 'revive' ? 'REBOOT' : '+' + e.amount, 'heal'); }, tm);
        tm += 150;
      } else if (e.type === 'status') {
        later(() => { commit(); pop(e.uid, tx(STATUS_LABEL[e.status], lang), 'tag'); }, tm + 60);
        tm += 90;
      } else if (e.type === 'resist') {
        later(() => pop(e.uid, t.resist, 'tag'), tm);
        tm += 90;
      } else if (e.type === 'skip') {
        later(() => { commit(); pop(e.uid, t.skip, 'tag'); }, tm);
        tm += 650;
      } else if (e.type === 'telegraph') {
        later(() => { commit(); setBanner({ id: 'tg' + ++fid, text: `${t.lock} ▸ ${tx(e.next, lang)}`, color: '#fb7185', warn: true }); }, tm + 200);
        tm += 1100;
      } else if (e.type === 'phase') {
        later(() => { commit(); setBanner({ id: 'ph' + ++fid, text: tx(e.line, lang), color: '#f9a8d4', line: true }); setShake((n) => n + 1); }, tm + 300);
        tm += 2800;
      } else if (e.type === 'ko') {
        tm += 120;
      }
    });
    later(() => { commit(); done(next); }, tm + 380);
  };

  // ---- turn loop -----------------------------------------------------------
  const step = React.useCallback(() => {
    const cur = sRef.current;
    if (!cur) return;
    if (cur.outcome) return finish(cur);
    const n = clone(cur);
    n.events = [];
    const uid = advance(n);
    if (!uid) return finish(n);
    const proceed = (m) => {
      sRef.current = m;
      if (m.outcome) return finish(m);
      if (!alive(unitOf(m, uid))) return later(step, 50);
      if (isFrozen(m, uid)) { const k = clone(m); k.events = []; skipFrozen(k, uid); return play(k, () => later(step, 150)); }
      afterTick(m, uid);
    };
    if (n.events.length) return play(n, proceed); // burn ticked at turn start
    setS(n);
    proceed(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const afterTick = (n, uid) => {
    const u = unitOf(n, uid);
    if (u.side === 'foes') {
      setMode('anim');
      later(() => {
        const m = clone(sRef.current); m.events = [];
        foeTurn(m, uid);
        play(m, () => later(step, 120));
      }, 520);
    } else if (autoRef.current) {
      setMode('anim');
      later(() => act(autoChoice(sRef.current, uid)), 380);
    } else {
      setCursor(0); setPending(null); setMode('menu');
    }
  };

  const act = (choice) => {
    const cur = sRef.current;
    const m = clone(cur); m.events = [];
    perform(m, cur.active, choice);
    setMode('anim'); setPending(null);
    play(m, () => later(step, 120));
  };

  const finish = (n) => {
    setMode('over');
    later(() => setResult(n.outcome || 'lose'), 600);
  };

  // init
  React.useEffect(() => {
    const party = pilots.map((p) => p.hero);
    const b = newBattle(party, battleId, bag);
    if (perk) {
      if (perk.shield) b.party.forEach((h) => { h.status.shield = perk.shield; });
      if (perk.gauge) b.party.forEach((h) => { h.gauge = Math.min(100, perk.gauge); });
      if (perk.foeDefDown) b.foes.forEach((f) => { f.status.defDown = perk.foeDefDown; });
    }
    sRef.current = b; setS(b);
    later(step, 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- command menu --------------------------------------------------------
  const actor = s && s.active ? unitOf(s, s.active) : null;
  const myTurn = actor && actor.side === 'party' && ['menu', 'skills', 'items', 'target'].includes(mode);
  const skills = actor && actor.side === 'party' ? skillsOf(actor).slice(1) : [];
  const art = actor && actor.side === 'party' ? artOf(actor) : null;
  const items = s ? Object.keys(ITEMS).filter((k) => s.bag[k] > 0) : [];

  const mainCmds = actor && actor.side === 'party' ? [
    { id: 'attack', label: t.attack, on: true },
    { id: 'skills', label: t.skills, on: true },
    { id: 'guard', label: t.guard, on: true },
    { id: 'items', label: t.items, on: items.length > 0 },
    { id: 'art', label: t.art, on: actor.gauge >= 100, art: true }
  ] : [];

  const targetList = () => {
    if (!s || !pending) return [];
    const tt = pending.targetType;
    if (tt === 'enemy') return living(s, 'foes').map((u) => u.uid);
    if (tt === 'ally') return living(s, 'party').map((u) => u.uid);
    if (tt === 'fallen') return s.party.filter((u) => !alive(u)).map((u) => u.uid);
    return [];
  };
  const targets = mode === 'target' ? targetList() : [];

  const choose = (p) => {
    const needs = ['enemy', 'ally', 'fallen'].includes(p.targetType);
    if (!needs) return act({ ...p, target: actor.uid });
    setPending(p);
    // default: weakest enemy / most hurt ally
    const list = p.targetType === 'enemy' ? living(s, 'foes') : p.targetType === 'ally' ? living(s, 'party') : s.party.filter((u) => !alive(u));
    if (!list.length) return;
    const pickIdx = p.targetType === 'ally'
      ? list.reduce((bi, u, i, arr) => (u.hp / u.maxHp < arr[bi].hp / arr[bi].maxHp ? i : bi), 0)
      : 0;
    setTIdx(pickIdx);
    setMode('target');
  };

  const pickMain = (id) => {
    if (id === 'attack') return choose({ kind: 'skill', skill: 'attack', targetType: 'enemy' });
    if (id === 'skills') { setCursor(0); return setMode('skills'); }
    if (id === 'guard') return act({ kind: 'guard' });
    if (id === 'items') { setCursor(0); return setMode('items'); }
    if (id === 'art' && actor.gauge >= 100) return choose({ kind: 'art', targetType: art.target === 'enemy' ? 'enemy' : 'none' });
  };
  const pickSkill = (sk) => { if (!canUse(actor, sk)) return; choose({ kind: 'skill', skill: sk.id, targetType: sk.target === 'enemy' ? 'enemy' : sk.target === 'ally' ? 'ally' : 'none' }); };
  const pickItem = (k) => choose({ kind: 'item', item: k, targetType: ITEMS[k].target });
  const confirmTarget = (uid) => act({ ...pending, target: uid });
  const back = () => { if (mode === 'target') setMode(pending && pending.kind === 'skill' && pending.skill !== 'attack' ? 'skills' : pending && pending.kind === 'item' ? 'items' : 'menu'); else setMode('menu'); setCursor(0); };

  // keyboard
  React.useEffect(() => {
    if (!myTurn) return;
    const onKey = (e) => {
      const list = mode === 'menu' ? mainCmds : mode === 'skills' ? skills : mode === 'items' ? items : targets;
      if (!list.length && mode !== 'menu') { if (e.key === 'Escape') back(); return; }
      // menu cursor skips commands that can't be used right now
      const usable = (i) => mode === 'menu' ? list[i].on : mode === 'skills' ? canUse(actor, list[i]) : true;
      const moveCursor = (d) => setCursor((c) => { let n = c; for (let k = 0; k < list.length; k++) { n = (n + d + list.length) % list.length; if (usable(n)) return n; } return c; });
      if (e.key === 'ArrowDown' || (mode === 'target' && e.key === 'ArrowRight')) { e.preventDefault(); mode === 'target' ? setTIdx((i) => (i + 1) % list.length) : moveCursor(1); }
      else if (e.key === 'ArrowUp' || (mode === 'target' && e.key === 'ArrowLeft')) { e.preventDefault(); mode === 'target' ? setTIdx((i) => (i - 1 + list.length) % list.length) : moveCursor(-1); }
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (mode === 'menu') { const c = mainCmds[cursor]; if (c && c.on) pickMain(c.id); }
        else if (mode === 'skills') pickSkill(skills[cursor]);
        else if (mode === 'items') pickItem(items[cursor]);
        else if (mode === 'target') confirmTarget(targets[tIdx]);
      } else if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); if (mode !== 'menu') back(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!s) return <div className="aspect-video grid place-items-center font-mono text-[10px] tracking-[0.4em] text-chrome/40">LOADING…</div>;

  const order = forecast(s, 7);
  const foeLock = s.foes.find((f) => f.charging && f.lockUid);

  return (
    <div className="relative">
      {/* ===== stage ===== */}
      <div ref={stageRef}
        className="relative w-full overflow-hidden rounded-[28px] min-h-[430px] h-[calc(100dvh-8.5rem-220px)] lg:min-h-[560px] lg:h-[calc(100dvh-8.5rem)] max-h-[860px]"
        style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.08), 0 50px 140px -60px rgba(125,211,252,0.35)' }}>
        <SceneBg bg={scene} />

        {/* turn order */}
        <div className="absolute top-4 left-4 right-4 z-20 flex items-center gap-3">
          <span className="font-mono text-[9px] tracking-[0.3em] text-chrome/50 shrink-0">{t.turn}</span>
          <div className="flex items-center gap-1.5 overflow-hidden">
            <AnimatePresence initial={false}>
              {order.map((uid, i) => {
                const u = unitOf(s, uid);
                if (!u) return null;
                const c = u.side === 'party' ? u.color : ELEMENT_COLOR[u.element];
                return (
                  <motion.div key={uid + '-' + i} layout initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ duration: 0.25, ease: EASE }}
                    className={'relative shrink-0 rounded-lg overflow-hidden ' + (i === 0 ? 'w-10 h-10' : 'w-7 h-7 opacity-70')}
                    style={{ boxShadow: `inset 0 0 0 ${i === 0 ? 2 : 1}px ${c}`, background: '#0a0c1a' }}>
                    {u.side === 'party' ? <Portrait unit={u} /> : <div className="absolute inset-0 grid place-items-center scale-[0.32]"><FoeSprite shape={u.shape} color={c} size={0.6} /></div>}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
          <button onClick={() => setAuto((a) => !a)} aria-pressed={auto}
            className={'nm-press ml-auto shrink-0 font-mono text-[10px] tracking-[0.25em] h-9 px-4 rounded-full transition-colors ' + (auto ? 'bg-ice text-ink' : 'bg-ink/60 text-chrome/70 hover:text-chrome')}
            style={auto ? undefined : { boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18)' }}>
            {t.auto} {auto ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* ===== enemies ===== */}
        <div className="absolute inset-x-0 top-[12%] h-[42%] z-10 flex items-end justify-center gap-4 sm:gap-12 px-4">
          {s.foes.map((f) => {
            const c = ELEMENT_COLOR[f.element];
            const isTarget = mode === 'target' && pending && pending.targetType === 'enemy' && targets[tIdx] === f.uid;
            const targetable = mode === 'target' && pending && pending.targetType === 'enemy' && alive(f);
            const dead = !alive(f);
            return (
              <motion.button key={f.uid} ref={(el) => { nodes.current[f.uid] = el; }}
                disabled={!targetable}
                onClick={() => targetable && confirmTarget(f.uid)}
                onMouseEnter={() => targetable && setTIdx(targets.indexOf(f.uid))}
                animate={dead ? { opacity: 0, scale: 0.7, filter: 'blur(8px)' } : acting === f.uid ? { y: 34, scale: 1.08 } : { y: 0, scale: 1, opacity: 1, filter: 'blur(0px)' }}
                transition={dead ? { duration: 0.6, ease: 'easeOut' } : { type: 'spring', duration: 0.35, bounce: 0.2 }}
                className={'relative flex flex-col items-center gap-2 ' + (targetable ? 'cursor-pointer' : 'cursor-default')}
                aria-label={tx(f.name, lang)}>
                {isTarget && (
                  <motion.div layoutId="cr-target" className="absolute -top-7 font-display text-ice text-lg" transition={{ type: 'spring', duration: 0.3, bounce: 0 }}>▼</motion.div>
                )}
                <div className={'relative ' + (dead ? '' : 'cr-idle')}>
                  <motion.div key={flash[f.uid] || 0} initial={flash[f.uid] ? { filter: 'brightness(4)', x: -6 } : false} animate={{ filter: 'brightness(1)', x: 0 }} transition={{ duration: 0.3 }}>
                    <FoeSprite shape={f.shape} color={c} size={(f.size || 1) * (typeof window !== 'undefined' && window.innerWidth < 640 ? 0.62 : 1)} charging={!!f.charging} />
                  </motion.div>
                  {isTarget && <div className="absolute inset-0 rounded-full cr-target-ring" style={{ '--c': c }} />}
                </div>
                <div className="w-24 sm:w-32 text-center">
                  <div className="font-mono text-[9px] sm:text-[10px] tracking-[0.15em] text-chrome/80 truncate mb-1">{tx(f.name, lang)}</div>
                  <Bar value={f.hp} max={f.maxHp} color={c} h="h-1" />
                  <div className="mt-1 flex items-center justify-center gap-1">
                    <span className="font-mono text-[8px] tracking-[0.15em] px-1.5 py-px rounded" style={{ color: c, boxShadow: `inset 0 0 0 1px ${c}55` }}>{elLabel(f.element, lang)}</span>
                    <StatusChips unit={f} lang={lang} />
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* lock-on line */}
        {foeLock && alive(unitOf(s, foeLock.lockUid)) && (
          <div className="absolute z-[5] inset-0 pointer-events-none cr-lockpulse" />
        )}

        {/* impacts */}
        <div className="absolute inset-0 z-30 pointer-events-none">
          <AnimatePresence>
            {impacts.map((im) => (
              <motion.div key={im.id} className="absolute" style={{ left: im.x + '%', top: im.y + '%' }}
                initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.45 }}
                onAnimationComplete={() => setImpacts((x) => x.filter((y) => y.id !== im.id))}>
                <motion.div className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{ border: `2px solid ${im.color}`, boxShadow: `0 0 24px ${im.color}` }}
                  initial={{ width: 10, height: 10 }} animate={{ width: 130, height: 130 }} transition={{ duration: 0.45, ease: 'easeOut' }} />
                <motion.div className="absolute h-[3px] -translate-y-1/2 origin-left"
                  style={{ background: `linear-gradient(90deg, transparent, #fff, ${im.color}, transparent)`, rotate: '-28deg', left: -80 }}
                  initial={{ width: 0 }} animate={{ width: 160 }} transition={{ duration: 0.18, ease: 'easeOut' }} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* floaters */}
        <div className="absolute inset-0 z-40 pointer-events-none">
          <AnimatePresence>
            {floats.map((f) => (
              <motion.div key={f.id} className="absolute font-display tabular-nums whitespace-nowrap"
                style={{
                  left: f.x + f.dx + '%', top: f.y + '%', translateX: '-50%',
                  fontSize: f.kind === 'tag' ? 12 : f.big ? 44 : 32,
                  letterSpacing: f.kind === 'tag' ? '0.2em' : '0.02em',
                  color: f.kind === 'heal' ? '#6ee7b7' : f.kind === 'crit' ? '#fbbf24' : f.kind === 'tag' ? '#e8ecf4' : f.kind === 'dot' ? '#fb923c' : '#ffffff',
                  textShadow: f.kind === 'tag' ? '0 2px 10px rgba(0,0,0,0.9)' : '0 0 18px rgba(251,113,133,0.8), 0 3px 10px rgba(0,0,0,0.95)'
                }}
                initial={{ opacity: 0, y: 10, scale: 0.6 }} animate={{ opacity: 1, y: -34, scale: 1 }} exit={{ opacity: 0, y: -56 }}
                transition={{ duration: 0.55, ease: EASE }}>
                {f.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* action banner */}
        <AnimatePresence>
          {banner && (
            <motion.div key={banner.id} className={'absolute z-30 inset-x-0 flex justify-center pointer-events-none ' + (banner.line ? 'top-[44%]' : 'top-[54%]')}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE }}
              onAnimationComplete={() => later(() => setBanner((b) => (b && b.id === banner.id ? null : b)), banner.line ? 2400 : banner.warn ? 1000 : 600)}>
              <div className={'px-5 py-2 text-center ' + (banner.line ? 'max-w-xl font-body text-[15px] leading-relaxed bg-ink/80 backdrop-blur rounded-2xl px-6 py-4' : 'font-display text-sm sm:text-base tracking-[0.3em] cr-banner')}
                style={{ color: banner.color, '--c': banner.color }}>
                {banner.text}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ===== party ===== */}
        <div className="absolute inset-x-0 bottom-0 z-20 p-3 sm:p-5 lg:pr-[22rem]">
          <div className="grid grid-cols-3 gap-2 sm:gap-4 max-w-3xl mx-auto lg:mx-0">
            {s.party.map((h) => {
              const isActive = s.active === h.uid && myTurn;
              const isTarget = mode === 'target' && pending && ['ally', 'fallen'].includes(pending.targetType) && targets[tIdx] === h.uid;
              const targetable = mode === 'target' && pending && targets.includes(h.uid);
              const dead = !alive(h);
              return (
                <motion.button key={h.uid} ref={(el) => { nodes.current[h.uid] = el; }}
                  disabled={!targetable}
                  onClick={() => targetable && confirmTarget(h.uid)}
                  onMouseEnter={() => targetable && setTIdx(targets.indexOf(h.uid))}
                  animate={acting === h.uid ? { y: -44, scale: 1.06 } : isActive ? { y: -12 } : { y: 0, scale: 1 }}
                  transition={{ type: 'spring', duration: 0.38, bounce: 0.25 }}
                  className={'relative text-left rounded-2xl overflow-hidden bg-[#080a16] ' + (targetable ? 'cursor-pointer' : 'cursor-default')}
                  style={{ boxShadow: isActive || isTarget ? `0 0 0 2px ${h.color}, 0 20px 50px -14px ${h.color}` : '0 0 0 1px rgba(255,255,255,0.1)' }}>
                  <div className="relative h-24 sm:h-36">
                    <motion.div key={flash[h.uid] || 0} className="absolute inset-0"
                      initial={flash[h.uid] ? { filter: 'brightness(2.4) saturate(0)', x: 5 } : false} animate={{ filter: dead ? 'grayscale(1) brightness(0.4)' : 'brightness(1) saturate(1)', x: 0 }}
                      transition={{ duration: 0.35 }}>
                      <Portrait unit={h} />
                    </motion.div>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080a16] via-[#080a16]/20 to-transparent" />
                    <div className="absolute top-2 left-2 font-mono text-[8px] sm:text-[9px] tracking-[0.2em] px-1.5 py-0.5 rounded bg-ink/70" style={{ color: h.color }}>LV {h.lv}</div>
                    {/* ART gauge ring */}
                    <div className="absolute top-2 right-2 w-8 h-8 sm:w-9 sm:h-9 rounded-full grid place-items-center"
                      style={{ background: `conic-gradient(${h.color} ${h.gauge * 3.6}deg, rgba(255,255,255,0.12) 0deg)` }}>
                      <span className={'w-[26px] h-[26px] sm:w-[30px] sm:h-[30px] rounded-full bg-ink/90 grid place-items-center font-mono text-[7px] sm:text-[8px] tracking-[0.05em] ' + (h.gauge >= 100 ? 'nm-fx-artready' : '')}
                        style={{ color: h.gauge >= 100 ? h.color : 'rgba(232,236,244,0.6)' }}>ART</span>
                    </div>
                    {dead && <div className="absolute inset-0 grid place-items-center font-display text-[10px] tracking-[0.3em] text-nova">K.O.</div>}
                    {!dead && s.foes.some((f) => alive(f) && f.lockUid === h.uid) && (
                      <div className="absolute inset-0 grid place-items-center pointer-events-none cr-lockpulse">
                        <span className="font-display text-[10px] tracking-[0.3em] px-2.5 py-1 bg-[#fb7185] text-ink">◎ {t.lock}</span>
                      </div>
                    )}
                    <div className="absolute bottom-1.5 inset-x-2"><StatusChips unit={h} lang={lang} /></div>
                  </div>
                  <div className="px-2.5 sm:px-3.5 pb-2.5 sm:pb-3 -mt-1 relative">
                    <div className="font-display text-[10px] sm:text-xs tracking-[0.1em] truncate mb-1.5">{tx(h.name, lang)}</div>
                    <div className="flex items-center justify-between font-mono text-[8px] sm:text-[9px] tracking-[0.1em] text-chrome/60 tabular-nums mb-0.5"><span>HP</span><span>{h.hp}/{h.maxHp}</span></div>
                    <Bar value={h.hp} max={h.maxHp} color={h.hp / h.maxHp < 0.3 ? '#fb7185' : '#6ee7b7'} />
                    <div className="flex items-center justify-between font-mono text-[8px] sm:text-[9px] tracking-[0.1em] text-chrome/60 tabular-nums mt-1.5 mb-0.5"><span>EN</span><span>{h.en}/{h.maxEn}</span></div>
                    <Bar value={h.en} max={h.maxEn} color="#7dd3fc" h="h-1" />
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* ===== command panel (desktop: docked right) ===== */}
        <div className="hidden lg:block absolute right-5 bottom-5 z-30 w-[20rem]">
          <CommandPanel {...{ t, lang, actor, myTurn, mode, cursor, setCursor, mainCmds, skills, items, art, s, pickMain, pickSkill, pickItem, back, pending, targets, tIdx }} />
        </div>

        {/* result */}
        <AnimatePresence>
          {result && (
            <motion.div className="absolute inset-0 z-50 grid place-items-center bg-ink/70 backdrop-blur-sm"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
              <motion.div className="text-center px-6" initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15, duration: 0.5, ease: EASE }}>
                <div className="h-px w-[60vw] max-w-md mx-auto mb-6" style={{ background: `linear-gradient(90deg, transparent, ${result === 'win' ? '#fbbf24' : '#fb7185'}, transparent)` }} />
                <div className="font-display text-3xl sm:text-5xl tracking-[0.3em] mb-6 nm-fx-textglow" style={{ color: result === 'win' ? '#fbbf24' : '#fb7185' }}>
                  {result === 'win' ? t.victory : t.defeat}
                </div>
                {result === 'win' ? (
                  <>
                    <div className="font-mono text-[11px] tracking-[0.3em] text-chrome/70 mb-8">{t.lvup} · LV {level} → LV {level + 1}</div>
                    <button autoFocus onClick={() => onWin(sRef.current.bag)} className="nm-press font-display text-xs tracking-[0.3em] px-10 py-4 rounded-xl bg-gradient-to-r from-ice to-nova text-ink">{t.cont} ▸</button>
                  </>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <button autoFocus onClick={onLose} className="nm-press font-display text-xs tracking-[0.25em] px-8 py-4 rounded-xl bg-gradient-to-r from-ice to-nova text-ink">{t.retry}</button>
                    <button onClick={onQuit} className="nm-press font-mono text-[11px] tracking-[0.25em] px-8 py-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] transition-colors">{t.quit}</button>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* command panel (mobile: below the stage) */}
      <div className="lg:hidden mt-3">
        <CommandPanel {...{ t, lang, actor, myTurn, mode, cursor, setCursor, mainCmds, skills, items, art, s, pickMain, pickSkill, pickItem, back, pending, targets, tIdx }} />
      </div>

      <FxLayer burst={burst} onDone={clearBurst} />
    </div>
  );
}

// ---------------------------------------------------------------------------
function CommandPanel({ t, lang, actor, myTurn, mode, cursor, setCursor, mainCmds, skills, items, art, s, pickMain, pickSkill, pickItem, back, pending, targets, tIdx }) {
  const panel = 'rounded-2xl bg-[#070915]/90 backdrop-blur-xl p-3';
  const shadow = { boxShadow: '0 0 0 1px rgba(255,255,255,0.1), 0 30px 70px -30px rgba(0,0,0,0.9)' };
  if (!myTurn || !actor) {
    return (
      <div className={panel + ' h-[64px] flex items-center justify-center'} style={shadow}>
        <span className="font-mono text-[10px] tracking-[0.35em] text-chrome/40 animate-pulse">· · ·</span>
      </div>
    );
  }
  const kit = KITS[actor.element];
  const Row = ({ i, onClick, disabled, children, accent }) => (
    <button key={i} onClick={onClick} disabled={disabled} onMouseEnter={() => setCursor(i)}
      className={'w-full text-left flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-colors disabled:opacity-35 ' + (cursor === i && !disabled ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]')}>
      <span className="w-3 text-[10px]" style={{ color: accent || actor.color }}>{cursor === i ? '▶' : ''}</span>
      {children}
    </button>
  );
  let body;
  if (mode === 'menu') {
    body = (
      <div className="grid grid-cols-2 lg:grid-cols-1 gap-0.5">
        {mainCmds.map((c, i) => (
          Row({ i, onClick: () => c.on && pickMain(c.id), disabled: !c.on, accent: c.art ? art.color : undefined, children: (<>
            <span className={'font-display text-[12px] tracking-[0.25em] ' + (c.art && c.on ? 'nm-fx-textglow' : '')} style={c.art && c.on ? { color: art.color } : undefined}>{c.label}</span>
            {c.art && <span className="ml-auto font-mono text-[9px] tracking-[0.1em] text-chrome/50 truncate">{c.on ? art.codename : `${actor.gauge}%`}</span>}
            {c.id === 'items' && <span className="ml-auto font-mono text-[9px] text-chrome/40 tabular-nums">{items.reduce((a, k) => a + s.bag[k], 0)}</span>}
          </>) })
        ))}
      </div>
    );
  } else if (mode === 'skills') {
    const sk = skills[cursor];
    body = (
      <>
        {skills.map((k, i) => (
          Row({ i, onClick: () => pickSkill(k), disabled: k.cost > actor.en, children: (<>
            <span className="text-[13px]">{tx(k.name, lang)}</span>
            <span className="ml-auto font-mono text-[9px] text-ice tabular-nums">{k.cost} EN</span>
          </>) })
        ))}
        {sk && <p className="px-3.5 pt-2 pb-1 text-[12px] text-chrome/55 leading-snug min-h-[2.6em]">{tx(sk.desc, lang)}</p>}
      </>
    );
  } else if (mode === 'items') {
    const it = items[cursor] && ITEMS[items[cursor]];
    body = items.length ? (
      <>
        {items.map((k, i) => (
          Row({ i, onClick: () => pickItem(k), disabled: ITEMS[k].target === 'fallen' && !s.party.some((h) => !alive(h)), children: (<>
            <span className="text-[13px]">{tx(ITEMS[k].name, lang)}</span>
            <span className="ml-auto font-mono text-[10px] text-chrome/60 tabular-nums">×{s.bag[k]}</span>
          </>) })
        ))}
        {it && <p className="px-3.5 pt-2 pb-1 text-[12px] text-chrome/55 leading-snug">{tx(it.desc, lang)}</p>}
      </>
    ) : <p className="px-3.5 py-3 text-[12px] text-chrome/50">{t.none}</p>;
  } else {
    const tt = pending && pending.targetType;
    const u = targets[tIdx] && unitOf(s, targets[tIdx]);
    body = (
      <div className="px-3.5 py-2">
        <div className="font-mono text-[10px] tracking-[0.3em] text-ice mb-1">{tt === 'enemy' ? t.target : tt === 'fallen' ? t.fallen : t.ally}</div>
        <div className="text-[13px] text-chrome/80 truncate">{u ? tx(u.name, lang) : ''}</div>
        <div className="font-mono text-[9px] text-chrome/40 mt-1">← → · Enter</div>
      </div>
    );
  }
  return (
    <div className={panel} style={shadow}>
      <div className="flex items-center gap-2.5 px-2 pb-2 mb-1 border-b border-white/[0.07]">
        <span className="w-2 h-2 rounded-full" style={{ background: actor.color, boxShadow: `0 0 10px ${actor.color}` }} />
        <span className="font-display text-[11px] tracking-[0.12em] truncate">{tx(actor.name, lang)}</span>
        <span className="ml-auto font-mono text-[9px] tracking-[0.15em] text-chrome/45">{tx(kit.role, lang)}</span>
        {mode !== 'menu' && (
          <button onClick={back} className="nm-press font-mono text-[9px] tracking-[0.2em] text-chrome/60 hover:text-chrome px-2 py-1 rounded-md bg-white/[0.05]">{t.back}</button>
        )}
      </div>
      {body}
      <div className="hidden lg:block px-3.5 pt-2 font-mono text-[8.5px] tracking-[0.2em] text-chrome/30">{t.keys}</div>
    </div>
  );
}
