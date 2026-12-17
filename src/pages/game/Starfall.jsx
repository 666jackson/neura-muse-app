import React from 'react';
import { motion, AnimatePresence, useReducedMotion, animate } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useMusePool } from '../../components/oracle/parts.jsx';
import { ArenaShell, FxLayer, elLabel } from '../../components/game/parts.jsx';
import { posterStyle } from '../../components/oracle/parts.jsx';
import {
  W, H, HP_MAX, ART_MAX, ART_EFFECT, buildRoster, createGame, step, render, canFireArt, bossOf, readBest, saveBest
} from '../../lib/starfall.js';
import { ELEMENT_RING } from '../../lib/arts.js';

// ---- page-local copy -------------------------------------------------------
const SF = {
  en: {
    eyebrow: 'MUSE SORTIE · ARCADE', title: 'STARFALL', sub: 'Pick a muse. Fly her through the falling stars. Her signature art clears the sky.',
    pilot: 'SELECT PILOT', weapon: 'WEAPON', art: 'SIGNATURE ART', power: 'POWER', rate: 'RATE', speed: 'SPEED',
    best: 'BEST', launch: 'LAUNCH', strong: 'STRONG VS', roster: 'ROSTER',
    ctrlMove: 'Move', ctrlMoveK: 'Mouse · drag · WASD / ←↑↓→', ctrlArt: 'Signature art', ctrlArtK: 'Space · tap the ART dial',
    ctrlPause: 'Pause', ctrlPauseK: 'P · Esc',
    tip: 'Only the white core at the centre of your pod can be hit. Element advantage deals ×1.5.',
    wave: 'WAVE', boss: 'WARNING — BOSS SIGNAL', ready: 'READY', go: 'GO',
    paused: 'PAUSED', resume: 'RESUME', restart: 'RESTART', change: 'CHANGE PILOT',
    artReady: 'ART READY', combo: 'COMBO',
    report: 'MISSION REPORT', score: 'SCORE', newBest: 'NEW BEST', kills: 'DOWNED', maxCombo: 'MAX COMBO', reached: 'WAVE REACHED', acc: 'ACCURACY',
    retry: 'FLY AGAIN', toArena: 'GO TO ARENA', bossDown: 'BOSS DESTROYED'
  },
  zh: {
    eyebrow: '繆斯出擊 · 街機', title: '星墜突擊', sub: '選一位繆斯，駕駛她穿越墜落的星雨。她的招牌必殺技會清空整片天空。',
    pilot: '選擇駕駛員', weapon: '武裝', art: '招牌必殺技', power: '火力', rate: '射速', speed: '機動',
    best: '最高分', launch: '出擊', strong: '克制', roster: '出擊名單',
    ctrlMove: '移動', ctrlMoveK: '滑鼠 · 拖曳 · WASD / 方向鍵', ctrlArt: '必殺技', ctrlArtK: '空白鍵 · 點擊 ART 圓盤',
    ctrlPause: '暫停', ctrlPauseK: 'P · Esc',
    tip: '只有機體中央的白色核心會被擊中。屬性相剋時傷害 ×1.5。',
    wave: '第', boss: '警告 — 偵測到首領訊號', ready: '準備', go: '出擊',
    paused: '已暫停', resume: '繼續', restart: '重新開始', change: '更換駕駛員',
    artReady: '必殺就緒', combo: '連擊',
    report: '任務報告', score: '分數', newBest: '新紀錄', kills: '擊墜', maxCombo: '最高連擊', reached: '抵達波次', acc: '命中率',
    retry: '再飛一次', toArena: '前往競技場', bossDown: '首領已擊破'
  },
  ja: {
    eyebrow: 'ミューズ出撃 · アーケード', title: 'スターフォール', sub: 'ミューズを選び、降り注ぐ星の中を飛べ。必殺技が空を一掃する。',
    pilot: 'パイロット選択', weapon: '武装', art: '必殺技', power: '火力', rate: '連射', speed: '機動',
    best: 'ベスト', launch: '出撃', strong: '有利', roster: 'ロスター',
    ctrlMove: '移動', ctrlMoveK: 'マウス · ドラッグ · WASD / 矢印', ctrlArt: '必殺技', ctrlArtK: 'スペース · ART をタップ',
    ctrlPause: 'ポーズ', ctrlPauseK: 'P · Esc',
    tip: '被弾判定は機体中央の白いコアだけ。属性有利でダメージ ×1.5。',
    wave: 'WAVE', boss: '警告 — ボス反応', ready: 'READY', go: 'GO',
    paused: 'ポーズ中', resume: '再開', restart: 'リスタート', change: 'パイロット変更',
    artReady: '必殺技 準備完了', combo: 'コンボ',
    report: 'ミッションレポート', score: 'スコア', newBest: '自己ベスト', kills: '撃墜', maxCombo: '最大コンボ', reached: '到達ウェーブ', acc: '命中率',
    retry: 'もう一度', toArena: 'アリーナへ', bossDown: 'ボス撃破'
  }
};

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const waveLabel = (s, lang, n) => (lang === 'zh' ? `${s.wave} ${n} 波` : `${s.wave} ${String(n).padStart(2, '0')}`);

export default function Starfall() {
  return (
    <ArenaShell area="/starfall" hero={false}>
      {({ lang }) => <StarfallGame lang={lang} />}
    </ArenaShell>
  );
}

function StarfallGame({ lang }) {
  const s = SF[lang] || SF.en;
  const pool = useMusePool();
  const roster = React.useMemo(() => buildRoster(pool), [pool]);
  const [idx, setIdx] = React.useState(0);
  const [phase, setPhase] = React.useState('select');   // select | play | over
  const [runId, setRunId] = React.useState(0);
  const [result, setResult] = React.useState(null);
  const [best, setBest] = React.useState(() => readBest());
  const pilot = roster[idx % roster.length];

  const launch = () => { setRunId((r) => r + 1); setPhase('play'); };
  const onOver = (stats) => {
    const isBest = saveBest(pilot.key, stats.score);
    setBest(readBest());
    setResult({ ...stats, isBest });
    setPhase('over');
  };

  // Phase switches only animate IN. A mode="wait" exit here can stall forever
  // behind the nested portrait AnimatePresence / layoutId, leaving a blank stage.
  if (phase === 'play') {
    return (
      <motion.div key={'run-' + runId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
        <Run s={s} lang={lang} pilot={pilot} best={best[pilot.key] || 0}
          onOver={onOver} onRestart={launch} onChange={() => setPhase('select')} />
      </motion.div>
    );
  }
  if (phase === 'over' && result) {
    return (
      <motion.div key="over" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
        <Report s={s} lang={lang} pilot={pilot} result={result} best={best[pilot.key] || 0}
          onRetry={launch} onChange={() => setPhase('select')} />
      </motion.div>
    );
  }
  return (
    <motion.div key="select" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
      <Select s={s} lang={lang} roster={roster} idx={idx % roster.length} setIdx={setIdx} best={best} onLaunch={launch} />
    </motion.div>
  );
}

// ---- pilot portrait --------------------------------------------------------
function Portrait({ pilot, className = '' }) {
  return (
    <div className={'absolute inset-0 ' + className}>
      {pilot.image
        ? <img src={pilot.image} alt="" className="absolute inset-0 w-full h-full object-cover object-top" draggable={false} />
        : <div className="absolute inset-0" style={posterStyle(pilot.color)} />}
    </div>
  );
}

function StatBar({ label, value, color }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-14 font-mono text-[9px] tracking-[0.25em] text-chrome/45">{label}</div>
      <div className="flex-1 flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-1.5 flex-1 rounded-full overflow-hidden bg-white/[0.07]">
            <motion.div className="h-full rounded-full origin-left" style={{ background: color }}
              initial={false} animate={{ scaleX: i <= value ? 1 : 0 }}
              transition={{ type: 'spring', duration: 0.4, bounce: 0, delay: i * 0.03 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- select screen ---------------------------------------------------------
function Select({ s, lang, roster, idx, setIdx, best, onLaunch }) {
  const pilot = roster[idx];
  const name = pilot.name[lang] || pilot.name.en;
  const art = pilot.art;
  const reduce = useReducedMotion();

  React.useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); setIdx((i) => (i + 1) % roster.length); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setIdx((i) => (i - 1 + roster.length) % roster.length); }
      else if (e.key === 'Enter') { e.preventDefault(); onLaunch(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [roster.length, setIdx, onLaunch]);

  return (
    <div className="max-w-6xl mx-auto pt-4 pb-16">
      {/* heading */}
      <div className="mb-8 px-1">
        <div className="font-mono text-[10px] tracking-[0.4em] text-nova mb-3">{s.eyebrow}</div>
        <h1 className="font-display text-3xl lg:text-5xl tracking-[0.16em] mb-3">{s.title}</h1>
        <p className="text-chrome/60 font-light max-w-xl text-sm leading-relaxed">{s.sub}</p>
      </div>

      <div className="grid lg:grid-cols-[1.05fr_1fr] gap-6 lg:gap-10 items-start">
        {/* featured pilot */}
        <div className="relative aspect-[4/5] sm:aspect-square lg:aspect-auto lg:h-[min(640px,calc(100dvh-15rem))] lg:min-h-[460px] rounded-3xl overflow-hidden bg-white/[0.02]"
          style={{ boxShadow: `0 0 0 1px rgba(255,255,255,0.08), 0 40px 120px -40px ${pilot.color}66` }}>
          <AnimatePresence initial={false}>
            <motion.div key={pilot.key} className="absolute inset-0"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.04, filter: 'blur(6px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
              <Portrait pilot={pilot} />
            </motion.div>
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent pointer-events-none" />
          <div className="absolute inset-0 nm-scanlines opacity-40 pointer-events-none" />
          <div className="absolute top-4 left-4 flex items-center gap-2">
            <span className="font-mono text-[9px] tracking-[0.3em] px-2.5 py-1 rounded-full bg-ink/70 backdrop-blur" style={{ color: pilot.color, boxShadow: `inset 0 0 0 1px ${pilot.color}66` }}>
              ◆ {elLabel(pilot.element, lang)}
            </span>
            <span className="font-mono text-[9px] tracking-[0.25em] px-2.5 py-1 rounded-full bg-ink/70 backdrop-blur text-chrome/60">
              {s.strong} {elLabel(ELEMENT_RING[pilot.element], lang)}
            </span>
          </div>
          <div className="absolute bottom-0 inset-x-0 p-6 lg:p-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={pilot.key}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
                <div className="font-mono text-[10px] tracking-[0.35em] mb-2" style={{ color: pilot.color }}>{pilot.codename}</div>
                <div className="font-display text-2xl lg:text-3xl tracking-[0.12em] mb-1 truncate">{name}</div>
                <div className="font-mono text-[10px] tracking-[0.25em] text-chrome/50 tabular-nums">
                  {s.best} · {fmt(best[pilot.key] || 0)}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* loadout + roster */}
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl bg-white/[0.03] p-6" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.07)' }}>
            <div className="grid sm:grid-cols-2 gap-6">
              <div>
                <div className="font-mono text-[9px] tracking-[0.3em] text-chrome/40 mb-2">{s.weapon}</div>
                <div className="font-display text-sm tracking-[0.12em] mb-4">{pilot.weapon.name[lang] || pilot.weapon.name.en}</div>
                <div className="flex flex-col gap-2.5">
                  <StatBar label={s.power} value={pilot.weapon.stats.power} color={pilot.color} />
                  <StatBar label={s.rate} value={pilot.weapon.stats.rate} color={pilot.color} />
                  <StatBar label={s.speed} value={pilot.weapon.stats.speed} color={pilot.color} />
                </div>
              </div>
              <div>
                <div className="font-mono text-[9px] tracking-[0.3em] text-chrome/40 mb-2">{s.art}</div>
                <div className="font-display text-sm tracking-[0.12em] mb-2" style={{ color: art.color }}>{art.codename}</div>
                <p className="text-[13px] font-light leading-relaxed text-chrome/65">{art.name[lang] || art.name.en} — {(ART_EFFECT[art.fx] || art.desc)[lang] || (ART_EFFECT[art.fx] || art.desc).en}</p>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-3 px-1">
              <div className="font-mono text-[9px] tracking-[0.3em] text-chrome/40">{s.roster}</div>
              <div className="font-mono text-[9px] tracking-[0.2em] text-chrome/35 tabular-nums">{String(idx + 1).padStart(2, '0')} / {String(roster.length).padStart(2, '0')}</div>
            </div>
            <div role="radiogroup" aria-label={s.pilot} className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
              {roster.map((p, i) => {
                const on = i === idx;
                return (
                  <button key={p.key} role="radio" aria-checked={on} aria-label={p.name[lang] || p.name.en}
                    onClick={() => setIdx(i)}
                    className="nm-press group relative aspect-square rounded-xl overflow-hidden bg-white/[0.03]">
                    <Portrait pilot={p} className={'transition-[opacity,filter] duration-200 ' + (on ? 'opacity-100' : 'opacity-55 grayscale-[0.5] group-hover:opacity-90 group-hover:grayscale-0')} />
                    <div className="absolute inset-0 rounded-xl pointer-events-none" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)' }} />
                    {on && (
                      <motion.div layoutId="sf-pick" className="absolute inset-0 rounded-xl pointer-events-none"
                        style={{ boxShadow: `inset 0 0 0 2px ${p.color}, 0 0 24px ${p.color}55` }}
                        transition={{ type: 'spring', duration: 0.35, bounce: 0 }} />
                    )}
                    <span className="absolute bottom-1 left-1.5 w-1.5 h-1.5 rounded-full" style={{ background: p.color }} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button onClick={onLaunch}
              className="nm-press flex-1 font-display text-sm tracking-[0.3em] px-8 py-4 rounded-xl text-ink"
              style={{ background: `linear-gradient(90deg, ${pilot.color}, #f9a8d4)`, boxShadow: `0 10px 40px -10px ${pilot.color}aa` }}>
              {s.launch} ▸
            </button>
          </div>

          <dl className="grid grid-cols-3 gap-3 text-[11px]">
            {[[s.ctrlMove, s.ctrlMoveK], [s.ctrlArt, s.ctrlArtK], [s.ctrlPause, s.ctrlPauseK]].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white/[0.02] px-3 py-2.5" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)' }}>
                <dt className="font-mono text-[9px] tracking-[0.25em] uppercase text-chrome/40 mb-1">{k}</dt>
                <dd className="text-chrome/70 leading-snug">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[12px] text-chrome/45 font-light px-1">{s.tip}</p>
        </div>
      </div>
    </div>
  );
}

// ---- the run ---------------------------------------------------------------
function Run({ s, lang, pilot, best, onOver, onRestart, onChange }) {
  const reduce = useReducedMotion();
  const canvasRef = React.useRef(null);
  const stageRef = React.useRef(null);
  const game = React.useRef(null);
  const imgRef = React.useRef(null);
  const input = React.useRef({ keys: { x: 0, y: 0 }, target: null, art: false });
  const keysDown = React.useRef(new Set());
  const drag = React.useRef(null);
  const pausedRef = React.useRef(false);
  const liveRef = React.useRef(false);

  const [hud, setHud] = React.useState({ score: 0, hp: HP_MAX, art: 0, wave: 0, combo: 0, level: 1, boss: null });
  const [count, setCount] = React.useState(reduce ? 0 : 3);
  const [paused, setPaused] = React.useState(false);
  const [banner, setBanner] = React.useState(null);
  const [burst, setBurst] = React.useState(null);
  const [hurtKey, setHurtKey] = React.useState(0);

  const shakeRef = React.useRef(null);
  const clearBurst = React.useCallback(() => setBurst(null), []);

  if (!game.current) game.current = createGame(pilot, { reduced: !!reduce });

  // a short horizontal jolt of the whole stage when the pod takes a hit
  React.useEffect(() => {
    if (!hurtKey || reduce || !shakeRef.current) return;
    const c = animate(shakeRef.current, { x: [0, -6, 5, -3, 0] }, { duration: 0.3 });
    return () => c.stop();
  }, [hurtKey, reduce]);

  React.useEffect(() => {
    if (!pilot.image) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = pilot.image;
    imgRef.current = img;
  }, [pilot.image]);

  const setPause = React.useCallback((v) => {
    if (!liveRef.current || game.current.over) return;
    pausedRef.current = v;
    setPaused(v);
  }, []);

  // countdown → live
  React.useEffect(() => {
    if (count <= 0) { liveRef.current = true; return; }
    const id = setTimeout(() => setCount((c) => c - 1), 650);
    return () => clearTimeout(id);
  }, [count]);

  // main loop
  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    let raf = 0;
    let last = performance.now();
    let hudT = 0;
    let overT = null;
    const timers = [];

    const handle = (events) => {
      events.forEach((e) => {
        if (e.type === 'wave') {
          setBanner({ id: 'w' + e.n, text: waveLabel(s, lang, e.n), sub: e.boss ? s.boss : null, warn: e.boss });
          timers.push(setTimeout(() => setBanner((b) => (b && b.id === 'w' + e.n ? null : b)), e.boss ? 2400 : 1500));
        } else if (e.type === 'hurt') {
          setHurtKey((k) => k + 1);
        } else if (e.type === 'art') {
          setBurst({ id: 'a' + performance.now(), fx: pilot.art.fx, color: pilot.art.color, title: pilot.art.codename, subtitle: pilot.name[lang] || pilot.name.en });
        } else if (e.type === 'bossDown') {
          setBanner({ id: 'bd' + performance.now(), text: s.bossDown, sub: null });
          timers.push(setTimeout(() => setBanner(null), 1600));
        } else if (e.type === 'over') {
          overT = performance.now();
        }
      });
    };

    const frame = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      const g = game.current;
      if (liveRef.current && !pausedRef.current) {
        const ks = keysDown.current;
        const kx = (ks.has('right') ? 1 : 0) - (ks.has('left') ? 1 : 0);
        const ky = (ks.has('down') ? 1 : 0) - (ks.has('up') ? 1 : 0);
        const inp = input.current;
        if (kx || ky) inp.target = null;
        const n = Math.hypot(kx, ky) || 1;
        inp.keys = { x: kx / n, y: ky / n };
        g.events = [];
        step(g, dt, inp);
        inp.art = false;
        if (g.events.length) handle(g.events);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(ctx, g, imgRef.current);

      hudT += dt;
      if (hudT > 0.08) {
        hudT = 0;
        const b = bossOf(g);
        setHud({ score: g.score, hp: g.player.hp, art: g.art, wave: g.wave, combo: g.combo, level: g.player.level, boss: b ? b.hp / b.max : null, bossColor: b && b.color });
      }
      if (overT && now - overT > 1500) {
        onOver({ score: g.score, kills: g.kills, maxCombo: g.maxCombo, wave: g.wave, acc: g.shots ? g.hits / g.shots : 0 });
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keyboard
  React.useEffect(() => {
    const map = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
    const down = (e) => {
      if (map[e.key]) { e.preventDefault(); keysDown.current.add(map[e.key]); return; }
      if (e.key === ' ' || e.key === 'k' || e.key === 'K' || e.key === 'e' || e.key === 'E') { e.preventDefault(); if (!pausedRef.current) input.current.art = true; return; }
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); setPause(!pausedRef.current); }
    };
    const up = (e) => { if (map[e.key]) keysDown.current.delete(map[e.key]); };
    const blur = () => { keysDown.current.clear(); setPause(true); };
    const vis = () => { if (document.hidden) blur(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [setPause]);

  // pointer: mouse follows the cursor; touch/pen drags relative to the pod so
  // the finger never covers the ship.
  const toWorld = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const onPointerDown = (e) => {
    const pt = toWorld(e);
    if (e.pointerType !== 'mouse') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = game.current.player;
      drag.current = { sx: pt.x, sy: pt.y, px: p.x, py: p.y };
    }
  };
  const onPointerMove = (e) => {
    const pt = toWorld(e);
    if (e.pointerType === 'mouse') { input.current.target = { x: pt.x, y: pt.y - 10 }; return; }
    if (!drag.current) return;
    const d = drag.current;
    input.current.target = { x: d.px + (pt.x - d.sx) * 1.25, y: d.py + (pt.y - d.sy) * 1.25 };
  };
  const onPointerUp = () => { drag.current = null; input.current.target = null; };

  const artPct = hud.art / ART_MAX;
  const artOn = hud.art >= ART_MAX;

  return (
    <div className="flex flex-col items-center">
      <div ref={stageRef} className="relative select-none rounded-[22px] overflow-hidden"
        style={{
          width: 'min(100%, calc((100dvh - 8rem) * 0.6))', aspectRatio: `${W} / ${H}`,
          boxShadow: `0 0 0 1px rgba(255,255,255,0.08), 0 40px 120px -50px ${pilot.color}88`
        }}>
        <div ref={shakeRef} className="absolute inset-0">
          <canvas ref={canvasRef}
            className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse') input.current.target = null; }} />
        </div>

        {/* hurt vignette */}
        <AnimatePresence>
          {hurtKey > 0 && (
            <motion.div key={hurtKey} className="pointer-events-none absolute inset-0"
              style={{ boxShadow: 'inset 0 0 120px 20px rgba(251,113,133,0.55)' }}
              initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }} />
          )}
        </AnimatePresence>

        {/* ---- HUD ---- */}
        <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 flex items-start justify-between gap-3">
          <div>
            <div className="flex gap-1 mb-1.5" aria-label={`HP ${hud.hp}/${HP_MAX}`}>
              {Array.from({ length: HP_MAX }).map((_, i) => (
                <span key={i} className="h-2 w-5 sm:w-6 rounded-sm transition-[background-color,box-shadow] duration-200"
                  style={{ background: i < hud.hp ? pilot.color : 'rgba(255,255,255,0.1)', boxShadow: i < hud.hp ? `0 0 10px ${pilot.color}88` : 'none' }} />
              ))}
            </div>
            <div className="font-mono text-[9px] tracking-[0.25em] text-chrome/55 tabular-nums">LV {hud.level} · {waveLabel(s, lang, Math.max(1, hud.wave))}</div>
          </div>
          <div className="text-right">
            <div className="font-display text-base sm:text-lg tracking-[0.08em] tabular-nums" style={{ textShadow: '0 2px 12px rgba(4,5,13,0.9)' }}>{fmt(hud.score)}</div>
            <div className="h-4 font-mono text-[9px] tracking-[0.25em] tabular-nums" style={{ color: pilot.color }}>
              {hud.combo > 2 ? `${s.combo} ×${hud.combo}` : ''}
            </div>
          </div>
        </div>

        {/* pause button (own hit area) */}
        {liveRef.current && !paused && (
          <button onClick={() => setPause(true)} aria-label={s.paused}
            className="nm-press absolute top-12 right-2 sm:top-14 sm:right-3 w-10 h-10 rounded-full flex items-center justify-center text-chrome/60 hover:text-chrome bg-ink/40 backdrop-blur transition-colors">
            <svg width="12" height="14" viewBox="0 0 12 14" fill="currentColor" aria-hidden><rect x="1" y="1" width="3.5" height="12" rx="1" /><rect x="7.5" y="1" width="3.5" height="12" rx="1" /></svg>
          </button>
        )}

        {/* boss bar */}
        <AnimatePresence>
          {hud.boss !== null && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[3.25rem] w-[62%]">
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full origin-left transition-transform duration-150 ease-out"
                  style={{ transform: `scaleX(${Math.max(0, hud.boss)})`, background: hud.bossColor || '#fb7185' }} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* art dial */}
        <button
          onClick={() => { if (canFireArt(game.current) && !pausedRef.current) input.current.art = true; }}
          disabled={!artOn}
          aria-label={artOn ? s.artReady : s.art}
          className="nm-press absolute bottom-4 right-4 w-[68px] h-[68px] rounded-full flex items-center justify-center disabled:cursor-default"
          style={{ background: `conic-gradient(${pilot.color} ${artPct * 360}deg, rgba(255,255,255,0.08) 0deg)` }}>
          <span className={'w-[58px] h-[58px] rounded-full bg-ink/90 flex flex-col items-center justify-center ' + (artOn ? 'nm-fx-artready' : '')}
            style={{ color: artOn ? pilot.color : 'rgba(232,236,244,0.45)' }}>
            <span className="font-display text-[11px] tracking-[0.15em]">ART</span>
            <span className="font-mono text-[8px] tracking-[0.1em] tabular-nums">{artOn ? 'READY' : Math.floor(artPct * 100) + '%'}</span>
          </span>
        </button>

        {/* wave / boss banner */}
        <AnimatePresence>
          {banner && (
            <motion.div key={banner.id} className="pointer-events-none absolute inset-x-0 top-[30%] flex flex-col items-center"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
              <motion.div className="h-px w-3/4 mb-3"
                style={{ background: `linear-gradient(90deg, transparent, ${banner.warn ? '#fb7185' : pilot.color}, transparent)` }}
                initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} />
              <motion.div className="font-display text-2xl sm:text-3xl tracking-[0.3em] text-center px-4"
                initial={{ y: 10, filter: 'blur(4px)' }} animate={{ y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                style={{ color: banner.warn ? '#fb7185' : '#e8ecf4' }}>{banner.text}</motion.div>
              {banner.sub && <div className="mt-2 font-mono text-[10px] tracking-[0.35em] text-[#fb7185] nm-ur-pulse">{banner.sub}</div>}
            </motion.div>
          )}
        </AnimatePresence>

        {/* countdown */}
        <AnimatePresence>
          {count > 0 && (
            <motion.div key={count} className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
              initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
              <div className="font-mono text-[10px] tracking-[0.5em] text-chrome/60 mb-3">{s.ready}</div>
              <div className="font-display text-6xl tabular-nums" style={{ color: pilot.color }}>{count}</div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* pause sheet */}
        <AnimatePresence>
          {paused && (
            <motion.div className="absolute inset-0 z-10 flex items-center justify-center bg-ink/75 backdrop-blur-md"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <motion.div className="w-[78%] max-w-[300px] flex flex-col gap-2.5"
                initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 6, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
                <div className="font-display text-xl tracking-[0.3em] text-center mb-3">{s.paused}</div>
                <button autoFocus onClick={() => setPause(false)} className="nm-press font-display text-xs tracking-[0.25em] py-3.5 rounded-xl text-ink" style={{ background: pilot.color }}>{s.resume}</button>
                <button onClick={onRestart} className="nm-press font-mono text-[11px] tracking-[0.25em] py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] transition-colors">{s.restart}</button>
                <button onClick={onChange} className="nm-press font-mono text-[11px] tracking-[0.25em] py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] transition-colors">{s.change}</button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-3 font-mono text-[9px] tracking-[0.25em] text-chrome/35 text-center hidden sm:block">
        {s.ctrlMoveK} · {s.ctrlArtK} · {s.ctrlPauseK} — {s.best} {fmt(best)}
      </div>

      <FxLayer burst={burst} onDone={clearBurst} />
    </div>
  );
}

// ---- results ---------------------------------------------------------------
function CountUp({ to }) {
  const ref = React.useRef(null);
  const reduce = useReducedMotion();
  React.useEffect(() => {
    if (reduce) { if (ref.current) ref.current.textContent = fmt(to); return; }
    const c = animate(0, to, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => { if (ref.current) ref.current.textContent = fmt(v); } });
    return () => c.stop();
  }, [to, reduce]);
  return <span ref={ref} className="tabular-nums">0</span>;
}

function Report({ s, lang, pilot, result, best, onRetry, onChange }) {
  React.useEffect(() => {
    const onKey = (e) => { if (e.key === 'Enter') { e.preventDefault(); onRetry(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRetry]);

  const stats = [
    [s.reached, String(result.wave).padStart(2, '0')],
    [s.kills, fmt(result.kills)],
    [s.maxCombo, '×' + result.maxCombo],
    [s.acc, Math.round(result.acc * 100) + '%']
  ];
  const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } };

  return (
    <div className="min-h-[calc(100dvh-8rem)] flex items-center justify-center py-8">
      <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08 } } }}
        className="relative w-full max-w-lg rounded-3xl overflow-hidden bg-white/[0.03] p-7 sm:p-9"
        style={{ boxShadow: `0 0 0 1px rgba(255,255,255,0.08), 0 40px 140px -50px ${pilot.color}99` }}>
        <div className="absolute inset-0 opacity-25 pointer-events-none"><Portrait pilot={pilot} /></div>
        <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/90 to-ink pointer-events-none" />
        <div className="relative">
          <motion.div variants={item} className="font-mono text-[10px] tracking-[0.4em] mb-2" style={{ color: pilot.color }}>{s.report}</motion.div>
          <motion.div variants={item} className="font-display text-lg tracking-[0.15em] text-chrome/80 mb-6">{pilot.name[lang] || pilot.name.en}</motion.div>
          <motion.div variants={item} className="mb-1 font-mono text-[9px] tracking-[0.3em] text-chrome/40">{s.score}</motion.div>
          <motion.div variants={item} className="flex items-baseline gap-3 mb-7 flex-wrap">
            <span className="font-display text-4xl sm:text-5xl tracking-[0.04em]"><CountUp to={result.score} /></span>
            {result.isBest
              ? <span className="font-mono text-[9px] tracking-[0.3em] px-2.5 py-1 rounded-full text-ink nm-gold-frame border" style={{ background: '#fbbf24' }}>{s.newBest}</span>
              : <span className="font-mono text-[10px] tracking-[0.2em] text-chrome/40 tabular-nums">{s.best} {fmt(best)}</span>}
          </motion.div>
          <motion.dl variants={item} className="grid grid-cols-2 gap-2.5 mb-8">
            {stats.map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white/[0.04] px-4 py-3">
                <dt className="font-mono text-[9px] tracking-[0.25em] text-chrome/40 mb-1">{k}</dt>
                <dd className="font-display text-base tabular-nums">{v}</dd>
              </div>
            ))}
          </motion.dl>
          <motion.div variants={item} className="flex flex-col sm:flex-row gap-2.5">
            <button autoFocus onClick={onRetry} className="nm-press flex-1 font-display text-xs tracking-[0.25em] py-4 rounded-xl text-ink"
              style={{ background: `linear-gradient(90deg, ${pilot.color}, #f9a8d4)` }}>{s.retry}</button>
            <button onClick={onChange} className="nm-press flex-1 font-mono text-[11px] tracking-[0.25em] py-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] transition-colors">{s.change}</button>
          </motion.div>
          <motion.div variants={item} className="mt-4 text-center">
            <Link to="/battle" className="font-mono text-[10px] tracking-[0.3em] text-chrome/45 hover:text-ice transition-colors">{s.toArena} →</Link>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
