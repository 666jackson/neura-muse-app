import React from 'react';
import { motion, AnimatePresence, useReducedMotion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import CharacterCard from './CharacterCard.jsx';

// 人物誌 — a magazine-style character file. One muse is open as a full
// spread (portrait + spec sheet), the rest wait in a numbered film strip.
// A grid view keeps the old at-a-glance wall.

const EASE = [0.22, 1, 0.36, 1];
const CHAMFER = 'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)';

const DUI = {
  en: { eyebrow: 'CHARACTER DOSSIER', title: 'DOSSIER', units: 'UNITS', all: 'ALL', file: 'FILE', armor: 'ARMOR', weapon: 'WEAPON SYSTEM', core: 'ENERGY CORE', rarity: 'RARITY', reel: 'WATCH MOTION REEL', open: 'OPEN FILE', play: 'DEPLOY IN CHRONICLE', spread: 'SPREAD', grid: 'GRID', prev: 'Previous', next: 'Next', noDesc: 'No field notes yet.' },
  zh: { eyebrow: '角色檔案', title: '人物誌', units: '位', all: '全部', file: '檔案', armor: '裝甲', weapon: '武裝系統', core: '能量核心', rarity: '稀有度', reel: '觀看動態影片', open: '開啟檔案', play: '在戰記中出擊', spread: '跨頁', grid: '網格', prev: '上一位', next: '下一位', noDesc: '尚無紀錄。' },
  ja: { eyebrow: 'キャラクター・ドシエ', title: '人物誌', units: '体', all: 'すべて', file: 'ファイル', armor: 'アーマー', weapon: '武装', core: 'コア', rarity: 'レア度', reel: 'モーションリールを見る', open: 'ファイルを開く', play: 'クロニクルで出撃', spread: '見開き', grid: 'グリッド', prev: '前へ', next: '次へ', noDesc: '記録なし。' }
};

const tier = (r) => ((r || '').trim().split(/[\s—-]+/)[0] || '—').toUpperCase();
const TIER_COLOR = { UR: '#f9a8d4', SSR: '#fbbf24', SR: '#7dd3fc', R: '#94a3b8' };

export default function Dossier({ characters, lang, onOpen }) {
  const d = DUI[lang] || DUI.en;
  const reduce = useReducedMotion();
  const [filter, setFilter] = React.useState('ALL');
  const [view, setView] = React.useState('spread');
  const [idx, setIdx] = React.useState(0);
  const [dir, setDir] = React.useState(1);
  const stripRef = React.useRef(null);

  const tiers = React.useMemo(() => {
    const order = ['UR', 'SSR', 'SR', 'R'];
    const set = Array.from(new Set(characters.map((c) => tier(c.rarity_level))));
    return set.sort((a, b) => (order.indexOf(a) + 1 || 9) - (order.indexOf(b) + 1 || 9));
  }, [characters]);
  const list = React.useMemo(() => (filter === 'ALL' ? characters : characters.filter((c) => tier(c.rarity_level) === filter)), [characters, filter]);
  const cur = list[Math.min(idx, list.length - 1)];
  const number = cur ? characters.indexOf(cur) + 1 : 0;

  React.useEffect(() => { setIdx(0); }, [filter]);
  const go = (n) => { if (!list.length) return; setDir(n > idx ? 1 : -1); setIdx((n + list.length) % list.length); };

  // keep the active thumb in view
  React.useEffect(() => {
    // horizontal only: scrollIntoView would also drag the whole page down here
    const strip = stripRef.current;
    const el = strip && strip.querySelector(`[data-i="${idx}"]`);
    if (el) strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
  }, [idx, reduce]);

  // ←/→ while the section is focused
  const onKey = (e) => {
    if (view !== 'spread') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
  };

  // pointer parallax on the portrait
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 120, damping: 20 }), sy = useSpring(my, { stiffness: 120, damping: 20 });
  const imgX = useTransform(sx, (v) => v * -14), imgY = useTransform(sy, (v) => v * -10);
  const onMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5);
  };

  if (!characters.length) return null;
  const color = (cur && cur.color_theme) || '#7dd3fc';
  const tc = cur ? TIER_COLOR[tier(cur.rarity_level)] || color : color;

  return (
    <div onKeyDown={onKey}>
      {/* ---- masthead ---- */}
      <div className="flex flex-wrap items-end justify-between gap-5 mb-8">
        <div>
          <div className="font-mono text-[10px] tracking-[0.45em] text-nova mb-3">{d.eyebrow} · VOL.07</div>
          <div className="flex items-baseline gap-5">
            <h2 className="font-display text-4xl sm:text-5xl tracking-[0.14em]">{d.title}</h2>
            <span className="font-mono text-[11px] tracking-[0.25em] text-chrome/40 tabular-nums">{String(characters.length).padStart(3, '0')} {d.units}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" className="flex gap-1 p-1 rounded-full bg-white/[0.04]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)' }}>
            {['ALL', ...tiers].map((f) => (
              <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className="relative h-8 px-3.5 font-mono text-[10px] tracking-[0.2em] rounded-full transition-colors"
                style={{ color: filter === f ? '#04050d' : TIER_COLOR[f] || 'rgba(232,236,244,0.65)' }}>
                {filter === f && <motion.span layoutId="dos-filter" className="absolute inset-0 rounded-full" style={{ background: TIER_COLOR[f] || '#e8ecf4' }} transition={{ type: 'spring', duration: 0.35, bounce: 0 }} />}
                <span className="relative">{f === 'ALL' ? d.all : f}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-1 p-1 rounded-full bg-white/[0.04]" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)' }}>
            {[['spread', d.spread], ['grid', d.grid]].map(([k, label]) => (
              <button key={k} onClick={() => setView(k)} aria-pressed={view === k}
                className="relative h-8 px-3.5 font-mono text-[10px] tracking-[0.2em] rounded-full transition-colors"
                style={{ color: view === k ? '#04050d' : 'rgba(232,236,244,0.65)' }}>
                {view === k && <motion.span layoutId="dos-view" className="absolute inset-0 rounded-full bg-chrome" transition={{ type: 'spring', duration: 0.35, bounce: 0 }} />}
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {list.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: Math.min(i, 12) * 0.03 }}>
              <CharacterCard character={c} onSelect={() => onOpen(c)} lang={lang} />
            </motion.div>
          ))}
        </div>
      ) : cur && (
        <>
          {/* ---- the spread ---- */}
          <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 lg:gap-12 items-stretch" tabIndex={0} aria-label={d.title}>
            {/* portrait */}
            <div className="relative aspect-[3/4] lg:aspect-auto lg:h-[min(560px,68vh)] overflow-hidden bg-[#070915] cursor-zoom-in"
              style={{ clipPath: CHAMFER }} onPointerMove={onMove} onPointerLeave={() => { mx.set(0); my.set(0); }} onClick={() => onOpen(cur)}>
              <AnimatePresence initial={false} custom={dir}>
                <motion.div key={cur.id} className="absolute inset-[-24px]"
                  custom={dir}
                  initial={reduce ? { opacity: 0 } : { clipPath: dir > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }}
                  animate={reduce ? { opacity: 1 } : { clipPath: 'inset(0 0 0 0%)' }}
                  exit={{ opacity: 0.999, transition: { duration: 0.7 } }}
                  transition={{ duration: 0.7, ease: EASE }}
                  style={{ x: imgX, y: imgY }}>
                  <img src={cur.cover_image_url} alt={cur.name} className="w-full h-full object-cover object-top" />
                </motion.div>
              </AnimatePresence>
              <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-ink/20 pointer-events-none" />
              <div className="absolute inset-0 nm-scanlines opacity-25 pointer-events-none" />
              <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: `inset 0 0 0 1px ${color}55`, clipPath: CHAMFER }} />
              {/* file tab */}
              <div className="absolute top-0 left-[14px] font-mono text-[9px] tracking-[0.3em] px-3 py-1.5 bg-ink/80 backdrop-blur" style={{ color }}>
                {d.file} Nº <span className="tabular-nums">{String(number).padStart(3, '0')}</span>
              </div>
              {/* rarity stamp */}
              <motion.div key={'st' + cur.id} initial={{ scale: 1.6, opacity: 0, rotate: -18 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ delay: 0.35, duration: 0.4, ease: EASE }}
                className="absolute top-8 right-6 font-display text-xl tracking-[0.2em] px-3 py-1 pointer-events-none"
                style={{ color: tc, border: `2px solid ${tc}`, textShadow: `0 0 18px ${tc}`, boxShadow: `0 0 24px ${tc}55` }}>
                {tier(cur.rarity_level)}
              </motion.div>
              {cur.video_url && (
                <div className="absolute bottom-5 left-5 font-mono text-[9px] tracking-[0.3em] px-3 py-1.5 rounded-full bg-ink/75 backdrop-blur text-ice" style={{ boxShadow: 'inset 0 0 0 1px rgba(125,211,252,0.45)' }}>▶ {d.reel}</div>
              )}
            </div>

            {/* spec sheet */}
            <div className="flex flex-col min-w-0">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={cur.id}
                  initial="h" animate="s" exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  variants={{ h: {}, s: { transition: { staggerChildren: 0.06 } } }}
                  className="flex flex-col flex-1">
                  {[
                    <div key="eb" className="font-mono text-[10px] tracking-[0.35em] mb-4 truncate" style={{ color }}>{(cur.armor_type || '').toUpperCase()}</div>,
                    <h3 key="nm" className="font-display text-3xl sm:text-5xl xl:text-6xl tracking-[0.06em] leading-[1.05] mb-6 break-words">{cur.name}</h3>,
                    <div key="ln" className="h-px w-full mb-2" style={{ background: `linear-gradient(90deg, ${color}, transparent)` }} />,
                    <dl key="dl" className="grid grid-cols-1 sm:grid-cols-2 gap-x-10">
                      {[[d.armor, cur.armor_type], [d.weapon, cur.weapon_system], [d.core, cur.energy_core], [d.rarity, cur.rarity_level]].map(([k, v], i) => (
                        <div key={k} className="flex items-baseline gap-4 py-3.5 border-b border-white/[0.08] min-w-0">
                          <span className="font-mono text-[9px] text-chrome/30 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                          <dt className="font-mono text-[9px] tracking-[0.25em] text-chrome/45 w-24 shrink-0">{k}</dt>
                          <dd className="text-[14px] text-chrome/90 truncate">{v || '—'}</dd>
                        </div>
                      ))}
                    </dl>,
                    <blockquote key="ds" className="mt-7 relative pl-6 text-[15px] sm:text-[16px] font-light leading-[1.85] text-chrome/75 max-w-[58ch]">
                      <span className="absolute left-0 top-0 bottom-0 w-[2px]" style={{ background: `linear-gradient(${color}, transparent)` }} />
                      {(cur.cinematic_description || d.noDesc).trim()}
                    </blockquote>,
                    <div key="ac" className="mt-auto pt-8 flex flex-wrap gap-3">
                      <button onClick={() => onOpen(cur)} className="nm-press font-display text-[11px] tracking-[0.25em] px-6 py-3.5 text-ink" style={{ background: color, clipPath: 'polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)' }}>
                        {cur.video_url ? '▶ ' + d.reel : d.open}
                      </button>
                      <Link to="/chronicle" className="nm-press font-mono text-[10.5px] tracking-[0.22em] px-6 py-3.5 text-chrome/85 hover:text-chrome bg-white/[0.05] hover:bg-white/[0.09] transition-colors"
                        style={{ clipPath: 'polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)' }}>⚔ {d.play}</Link>
                    </div>
                  ].map((node, i) => (
                    <motion.div key={i} variants={{ h: { opacity: 0, y: 14 }, s: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } } }}
                      className={i === 5 ? 'mt-auto' : ''}>{node}</motion.div>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* ---- film strip ---- */}
          <div className="mt-6 flex items-center gap-3">
            <button onClick={() => go(idx - 1)} aria-label={d.prev} className="nm-press shrink-0 w-11 h-11 rounded-full grid place-items-center text-chrome/70 hover:text-chrome bg-white/[0.04] hover:bg-white/[0.08] transition-colors" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)' }}>←</button>
            <div ref={stripRef} className="nm-fade-x relative flex-1 flex gap-2.5 overflow-x-auto no-scrollbar py-3 px-1">
              {list.map((c, i) => {
                const on = i === idx;
                return (
                  <button key={c.id} data-i={i} onClick={() => go(i)} aria-label={c.name} aria-current={on}
                    className="nm-press group relative shrink-0 w-[68px] sm:w-[78px] aspect-[3/4] overflow-hidden"
                    style={{ clipPath: 'polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px)' }}>
                    <img src={c.cover_image_url} alt="" loading="lazy" decoding="async"
                      className={'absolute inset-0 w-full h-full object-cover object-top transition-[filter,opacity,transform] duration-300 ' + (on ? '' : 'opacity-50 grayscale group-hover:opacity-90 group-hover:grayscale-0')} />
                    <span className="absolute bottom-1 left-1.5 font-mono text-[8px] tabular-nums text-chrome/80 drop-shadow">{String(characters.indexOf(c) + 1).padStart(2, '0')}</span>
                    {on && <motion.span layoutId="dos-thumb" className="absolute inset-0 pointer-events-none" style={{ boxShadow: `inset 0 0 0 2px ${color}` }} transition={{ type: 'spring', duration: 0.35, bounce: 0 }} />}
                  </button>
                );
              })}
            </div>
            <button onClick={() => go(idx + 1)} aria-label={d.next} className="nm-press shrink-0 w-11 h-11 rounded-full grid place-items-center text-chrome/70 hover:text-chrome bg-white/[0.04] hover:bg-white/[0.08] transition-colors" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)' }}>→</button>
          </div>
          <div className="mt-2 flex justify-between font-mono text-[9px] tracking-[0.3em] text-chrome/35 tabular-nums">
            <span>← →</span>
            <span>{String(idx + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}</span>
          </div>
        </>
      )}
    </div>
  );
}
