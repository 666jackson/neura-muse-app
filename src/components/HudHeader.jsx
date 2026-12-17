import React from 'react';
import { motion, AnimatePresence, useScroll, useSpring, useTransform } from 'framer-motion';
import { Link } from 'react-router-dom';
import { MENU, L } from '../lib/nav.js';
import { NEXT_LANG_LABEL } from '../i18n.js';

// A cockpit-style heads-up bar: chamfered frames, a live telemetry readout,
// a tick rail that doubles as the reading progress, and a scan highlight that
// follows the pointer and rests on the section you are reading.

const EASE = [0.22, 1, 0.36, 1];
const CHAMFER = 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)';
const CHAMFER_SM = 'polygon(7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%, 0 7px)';

function useClock() {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  return now.toLocaleTimeString('en-GB', { hour12: false });
}

// Which page section is in view (for the resting position of the scan bar).
function useActiveSection(ids) {
  const [active, setActive] = React.useState(null);
  React.useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean);
    els.forEach((el) => io.observe(el));
    const top = () => { if (window.scrollY < 200) setActive(null); };
    window.addEventListener('scroll', top, { passive: true });
    return () => { io.disconnect(); window.removeEventListener('scroll', top); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join('|')]);
  return active;
}

function Corners({ color = 'currentColor', size = 6, show = true }) {
  const b = `1.5px solid ${color}`;
  const base = { position: 'absolute', width: size, height: size, transition: 'opacity 160ms ease', opacity: show ? 1 : 0 };
  return (
    <>
      <span style={{ ...base, left: 0, top: 0, borderLeft: b, borderTop: b }} />
      <span style={{ ...base, right: 0, top: 0, borderRight: b, borderTop: b }} />
      <span style={{ ...base, left: 0, bottom: 0, borderLeft: b, borderBottom: b }} />
      <span style={{ ...base, right: 0, bottom: 0, borderRight: b, borderBottom: b }} />
    </>
  );
}

function Chevron({ open }) {
  return (
    <svg width="8" height="8" viewBox="0 0 10 10" aria-hidden className="transition-transform duration-200" style={{ transform: open ? 'rotate(180deg)' : 'none' }}>
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PortraitFan({ characters }) {
  const faces = (characters || []).filter((c) => c.cover_image_url).slice(0, 4);
  return (
    <div className="absolute inset-0 flex">
      {faces.map((c) => (
        <div key={c.id} className="relative flex-1 overflow-hidden">
          <img src={c.cover_image_url} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover object-top" />
        </div>
      ))}
    </div>
  );
}

// ---- the dropdown panels ---------------------------------------------------
function Panel({ group, lang, characters, onClose }) {
  const featured = group.items.find((i) => i.featured);
  const rest = group.items.filter((i) => !i.featured);
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, clipPath: 'inset(0 0 100% 0)' }}
      animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }}
      exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
      transition={{ duration: 0.32, ease: EASE }}
      className="absolute left-1/2 -translate-x-1/2 top-full pt-4 z-50">
      <div className="relative bg-[#060814]/95 backdrop-blur-xl text-chrome" style={{ clipPath: CHAMFER, width: featured ? 600 : 460 }}>
        <div className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 0 1px rgba(125,211,252,0.22)', clipPath: CHAMFER }} />
        <div className="flex items-center justify-between px-5 pt-4 pb-3 font-mono text-[9px] tracking-[0.3em] text-ice/70 border-b border-ice/10">
          <span>// {L(group.label, lang)} — {String(group.items.length).padStart(2, '0')} MODULES</span>
          <span className="text-chrome/35 normal-case tracking-normal font-body text-[11px]">{L(group.blurb, lang)}</span>
        </div>
        <div className={featured ? 'grid grid-cols-[1.1fr_1fr] gap-2 p-2' : 'grid grid-cols-2 gap-1 p-2'}>
          {featured && (
            <Link to={featured.path} onClick={onClose} className="group relative row-span-4 min-h-[250px] overflow-hidden flex flex-col justify-end p-4" style={{ clipPath: CHAMFER_SM }}>
              <PortraitFan characters={characters} />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-ink/10" />
              <div className="absolute inset-0 nm-scanlines opacity-40" />
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" style={{ background: 'linear-gradient(115deg, transparent 30%, rgba(125,211,252,0.18) 50%, transparent 70%)' }} />
              <div className="relative">
                <span className="inline-block mb-2 font-mono text-[8px] tracking-[0.25em] px-2 py-0.5 bg-nova text-ink" style={{ clipPath: CHAMFER_SM }}>{featured.badge}</span>
                <div className="font-display text-[16px] tracking-[0.14em] mb-1.5">{L(featured.label, lang)}</div>
                <p className="font-body text-[12px] font-light normal-case tracking-normal text-chrome/70 leading-snug">{L(featured.desc, lang)}</p>
                <div className="mt-3 font-mono text-[9px] tracking-[0.3em] text-ice flex items-center gap-2">ENTER <span className="transition-transform duration-200 group-hover:translate-x-1">▸</span></div>
              </div>
            </Link>
          )}
          {rest.map((it, i) => (
            <Link key={it.path} to={it.path} onClick={onClose}
              className="group relative block px-4 py-3 hover:bg-ice/[0.06] transition-colors">
              <span className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none"><Corners color="rgba(125,211,252,0.7)" size={6} /></span>
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-[9px] text-ice/50 tabular-nums">{String(i + (featured ? 2 : 1)).padStart(2, '0')}</span>
                <span className="font-mono text-[10.5px] tracking-[0.2em] text-chrome group-hover:text-ice transition-colors">{L(it.label, lang)}</span>
                {it.badge && <span className="font-mono text-[8px] px-1 bg-nova/20 text-nova">{it.badge}</span>}
              </div>
              <div className="font-body text-[11.5px] font-light normal-case tracking-normal text-chrome/45 leading-snug mt-1 pl-[26px]">{L(it.desc, lang)}</div>
            </Link>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

// ---- header ----------------------------------------------------------------
export default function HudHeader({ lang, t, sections, characters, onToggleLang, onOpenMenu, menuOpen }) {
  const clock = useClock();
  const [scrolled, setScrolled] = React.useState(false);
  const [hover, setHover] = React.useState(null);
  const [open, setOpen] = React.useState(null);
  const closeT = React.useRef(null);
  const active = useActiveSection(sections.map((s) => s.href.slice(1)));
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 180, damping: 30, restDelta: 0.001 });
  const pct = useTransform(progress, (v) => String(Math.round(v * 100)).padStart(3, '0'));

  React.useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setScrolled(window.scrollY > 24)); };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  React.useEffect(() => {
    if (!open) return;
    const k = (e) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);

  const openedAt = React.useRef(0);
  const enterGroup = (id) => { clearTimeout(closeT.current); if (open !== id) openedAt.current = Date.now(); setOpen(id); setHover(id); };
  // A mouse user's hover already opened the panel, so a click that lands right
  // after must not toggle it shut again; later clicks still toggle.
  const clickGroup = (id) => { if (open === id && Date.now() - openedAt.current < 600) return; setOpen(open === id ? null : id); };
  const leaveGroup = () => { closeT.current = setTimeout(() => setOpen(null), 160); };
  const units = (characters || []).length;
  const items = [
    ...sections.map((s, i) => ({ key: s.href, kind: 'link', href: s.href, label: s.label, n: i + 1 })),
    ...MENU.map((g, i) => ({ key: g.id, kind: 'group', group: g, label: L(g.label, lang), n: sections.length + i + 1 }))
  ];
  const rest = hover || (open) || (active ? '#' + active : null);

  return (
    <header className={'fixed top-0 inset-x-0 z-50 transition-[background-color,padding] duration-300 ' +
      (scrolled ? 'bg-[#04050d]/85 backdrop-blur-xl pt-2' : 'bg-gradient-to-b from-[#04050d]/90 via-[#04050d]/50 to-transparent pt-3')}>
      <div className="flex items-center gap-3 lg:gap-6 px-4 lg:px-7 pb-2.5">
        {/* ---- logo block ---- */}
        <a href="#top" className="group relative flex items-center gap-3 shrink-0">
          <span className="relative grid place-items-center w-9 h-9 bg-ice/10" style={{ clipPath: CHAMFER_SM }}>
            <span className="absolute inset-0" style={{ boxShadow: 'inset 0 0 0 1px rgba(125,211,252,0.6)', clipPath: CHAMFER_SM }} />
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M2 14V2l12 12V2" fill="none" stroke="#7dd3fc" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          </span>
          <span className="leading-none">
            <span className="block font-display text-[13px] tracking-[0.32em]">NEURA MUSE</span>
            <span className="hidden sm:flex items-center gap-1.5 mt-1.5 font-mono text-[8.5px] tracking-[0.25em] text-chrome/45 tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-[#6ee7b7] shadow-[0_0_6px_#6ee7b7] nm-hud-blink" />
              SECTOR 07 · {clock}
            </span>
          </span>
        </a>

        {/* ---- nav ---- */}
        <nav className="hidden lg:flex items-center mx-auto" onMouseLeave={() => setHover(null)}>
          {items.map((it) => {
            const id = it.kind === 'link' ? it.href : it.group.id;
            const on = rest === id;
            const isOpen = open === id;
            const inner = (
              <>
                <span className="font-mono text-[8.5px] text-ice/45 tabular-nums mr-2">{String(it.n).padStart(2, '0')}</span>
                <span className={'font-mono text-[10.5px] tracking-[0.22em] transition-colors duration-150 ' + (on ? 'text-chrome' : 'text-chrome/55')}>{it.label}</span>
                {it.kind === 'group' && it.group.id === 'games' && <span className="ml-1.5 w-1 h-1 rounded-full bg-nova shadow-[0_0_6px_#f9a8d4]" />}
                {it.kind === 'group' && <span className="ml-1.5 text-chrome/45"><Chevron open={isOpen} /></span>}
                {on && (
                  <motion.span layoutId="hud-scan" className="absolute inset-0 -z-0 pointer-events-none" transition={{ type: 'spring', duration: 0.4, bounce: 0 }}>
                    <span className="absolute inset-0 bg-ice/[0.07]" />
                    <Corners color="#7dd3fc" size={7} />
                    <span className="absolute left-2 right-2 -bottom-[7px] h-[2px] bg-ice shadow-[0_0_10px_#7dd3fc]" />
                  </motion.span>
                )}
              </>
            );
            return it.kind === 'link' ? (
              <a key={it.key} href={it.href} onMouseEnter={() => setHover(id)} onFocus={() => setHover(id)} onBlur={() => setHover(null)}
                className="relative flex items-center h-10 px-4">{inner}</a>
            ) : (
              <div key={it.key} className="relative" onMouseEnter={() => enterGroup(id)} onMouseLeave={leaveGroup}>
                <button aria-expanded={isOpen} aria-haspopup="true" onClick={() => clickGroup(id)} onFocus={() => setHover(id)}
                  className="relative flex items-center h-10 px-4">{inner}</button>
                <AnimatePresence>{isOpen && <Panel group={it.group} lang={lang} characters={characters} onClose={() => setOpen(null)} />}</AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* ---- right cluster ---- */}
        <div className="ml-auto lg:ml-0 flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex flex-col items-end mr-2 font-mono text-[8.5px] tracking-[0.22em] text-chrome/40 leading-[1.6] tabular-nums">
            <span>UNITS <span className="text-chrome/80">{String(units).padStart(3, '0')}</span></span>
            <span>SCAN <motion.span className="text-ice">{pct}</motion.span>%</span>
          </div>
          <button onClick={onToggleLang} className="nm-press relative h-9 px-3.5 font-mono text-[10px] tracking-[0.2em] text-chrome/80 hover:text-ice bg-white/[0.03] transition-colors" style={{ clipPath: CHAMFER_SM }}>
            <span className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18)', clipPath: CHAMFER_SM }} />
            {NEXT_LANG_LABEL[lang]}
          </button>
          <Link to="/chronicle" className="nm-press group relative hidden sm:flex items-center gap-2 h-9 pl-4 pr-5 overflow-hidden font-mono text-[10px] tracking-[0.25em] text-ink bg-gradient-to-r from-ice to-nova" style={{ clipPath: CHAMFER_SM }}>
            <span className="absolute inset-y-0 -left-1/2 w-1/3 bg-white/50 skew-x-[-20deg] translate-x-[-120%] group-hover:translate-x-[520%] transition-transform duration-700 ease-out" />
            <span className="relative">▶ {t.hudPlay}</span>
          </Link>
          <a href="/admin/login" className="hidden lg:block font-mono text-[9px] tracking-[0.25em] text-chrome/30 hover:text-nova transition-colors px-1.5">ADMIN</a>
          <button onClick={onOpenMenu} aria-label="Open menu" aria-expanded={menuOpen}
            className="nm-press lg:hidden relative h-10 px-3.5 flex items-center gap-2 font-mono text-[10px] tracking-[0.25em] text-chrome/85 bg-white/[0.03]" style={{ clipPath: CHAMFER_SM }}>
            <span className="absolute inset-0 pointer-events-none" style={{ boxShadow: 'inset 0 0 0 1px rgba(125,211,252,0.4)', clipPath: CHAMFER_SM }} />
            MENU
            <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden><path d="M1 1h12M1 5h12M6 9h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>

      {/* ---- tick rail + reading progress ---- */}
      <div className="relative h-[7px]">
        <div className="absolute inset-x-0 top-0 h-px bg-white/[0.08]" />
        <div className="absolute inset-x-0 top-0 h-[5px] opacity-50" style={{ backgroundImage: 'repeating-linear-gradient(90deg, rgba(232,236,244,0.35) 0 1px, transparent 1px 24px)' }} />
        <div className="absolute inset-x-0 top-0 h-[7px] opacity-70" style={{ backgroundImage: 'repeating-linear-gradient(90deg, rgba(125,211,252,0.6) 0 1px, transparent 1px 120px)' }} />
        <motion.div className="absolute left-0 right-0 top-0 h-[2px] origin-left bg-gradient-to-r from-ice to-nova shadow-[0_0_10px_rgba(125,211,252,0.8)]" style={{ scaleX: progress }} />
      </div>
    </header>
  );
}
