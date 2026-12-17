import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { MENU, L } from '../lib/nav.js';

const EASE = [0.22, 1, 0.36, 1];

// Lock page scroll while an overlay is open (restores the previous value).
export function useScrollLock(on) {
  React.useEffect(() => {
    if (!on) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [on]);
}

// Close something on Escape.
export function useEscape(on, fn) {
  React.useEffect(() => {
    if (!on) return;
    const h = (e) => { if (e.key === 'Escape') fn(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [on, fn]);
}

function Chevron({ open }) {
  return (
    <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden
      className="transition-transform duration-200" style={{ transform: open ? 'rotate(180deg)' : 'none' }}>
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// A stack of real character portraits, fanned — the featured game's cover.
function PortraitFan({ characters }) {
  const faces = (characters || []).filter((c) => c.cover_image_url).slice(0, 3);
  if (!faces.length) return <div className="absolute inset-0" style={{ background: 'radial-gradient(90% 80% at 30% 20%, #7dd3fc44, transparent 60%), radial-gradient(90% 80% at 80% 90%, #f9a8d433, transparent 55%), #070915' }} />;
  return (
    <div className="absolute inset-0">
      {faces.map((c, i) => (
        <img key={c.id} src={c.cover_image_url} alt="" loading="lazy" decoding="async"
          className="absolute top-0 h-full w-1/2 object-cover object-top"
          style={{ left: `${i * 25}%`, zIndex: i, maskImage: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent)' }} />
      ))}
    </div>
  );
}

// ---- desktop dropdown ------------------------------------------------------
function Dropdown({ group, lang, characters, open, setOpen }) {
  const closeT = React.useRef(null);
  const enter = () => { clearTimeout(closeT.current); setOpen(group.id); };
  const leave = () => { closeT.current = setTimeout(() => setOpen((o) => (o === group.id ? null : o)), 140); };
  const isOpen = open === group.id;
  const featured = group.items.find((i) => i.featured);
  const rest = group.items.filter((i) => !i.featured);

  return (
    <div className="relative" onMouseEnter={enter} onMouseLeave={leave}>
      <button
        aria-expanded={isOpen} aria-haspopup="true"
        onClick={() => setOpen(isOpen ? null : group.id)}
        className={'flex items-center gap-1.5 h-9 px-3 rounded-full transition-colors ' + (isOpen ? 'text-chrome bg-white/[0.06]' : 'hover:text-chrome')}>
        {L(group.label, lang)}
        {group.id === 'games' && <span className="w-1.5 h-1.5 rounded-full bg-nova" aria-hidden />}
        <Chevron open={isOpen} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.99, transition: { duration: 0.12 } }}
            transition={{ duration: 0.2, ease: EASE }}
            style={{ transformOrigin: 'top center' }}
            className="absolute left-1/2 -translate-x-1/2 top-full pt-3">
            <div className={'rounded-2xl bg-[#080a16]/95 backdrop-blur-xl p-2 ' + (featured ? 'w-[560px] grid grid-cols-[1.1fr_1fr] gap-2' : 'w-[420px] grid grid-cols-2 gap-1')}
              style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.08), 0 30px 80px -20px rgba(0,0,0,0.8)' }}>
              {featured && (
                <Link to={featured.path} onClick={() => setOpen(null)}
                  className="nm-press group relative row-span-3 min-h-[220px] rounded-xl overflow-hidden flex flex-col justify-end p-4">
                  <PortraitFan characters={characters} />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
                  <div className="absolute inset-0 rounded-xl pointer-events-none" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)' }} />
                  <div className="relative">
                    <span className="inline-block mb-2 font-mono text-[8px] tracking-[0.25em] px-2 py-0.5 rounded-full bg-nova text-ink">{featured.badge}</span>
                    <div className="font-display text-[15px] tracking-[0.18em] text-chrome mb-1">{L(featured.label, lang)}</div>
                    <p className="font-body text-[12px] font-light normal-case tracking-normal text-chrome/65 leading-snug">{L(featured.desc, lang)}</p>
                    <div className="mt-3 font-mono text-[9px] tracking-[0.3em] text-ice transition-transform duration-200 group-hover:translate-x-1">PLAY ▸</div>
                  </div>
                </Link>
              )}
              {rest.map((it) => (
                <Link key={it.path} to={it.path} onClick={() => setOpen(null)}
                  className="block rounded-xl px-3.5 py-3 hover:bg-white/[0.05] transition-colors">
                  <div className="text-[10px] tracking-[0.22em] text-chrome mb-1">{L(it.label, lang)}</div>
                  <div className="font-body text-[11.5px] font-light normal-case tracking-normal text-chrome/50 leading-snug">{L(it.desc, lang)}</div>
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function DesktopMenu({ lang, characters }) {
  const [open, setOpen] = React.useState(null);
  const close = React.useCallback(() => setOpen(null), []);
  useEscape(!!open, close);
  return (
    <div className="flex items-center gap-1">
      {MENU.map((g) => <Dropdown key={g.id} group={g} lang={lang} characters={characters} open={open} setOpen={setOpen} />)}
    </div>
  );
}

// ---- mobile drawer ---------------------------------------------------------
export function MobileMenu({ lang, sections, onClose, open }) {
  useScrollLock(open);
  useEscape(open, onClose);
  const list = { hidden: {}, show: { transition: { staggerChildren: 0.04, delayChildren: 0.08 } } };
  const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } } };

  return (
    <AnimatePresence>
      {open && (
        <motion.div role="dialog" aria-modal="true" aria-label="Menu"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.18 } }}
          className="fixed inset-0 z-[120] bg-ink/95 backdrop-blur-2xl overflow-y-auto">
          <div className="flex items-center justify-between px-5 py-4">
            <div className="font-display tracking-[0.3em] text-sm">NEURA MUSE</div>
            <button onClick={onClose} aria-label="Close menu"
              className="nm-press w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-chrome/70 hover:text-chrome">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </button>
          </div>
          <motion.nav initial="hidden" animate="show" variants={list} className="px-5 pb-16">
            <motion.div variants={item} className="grid grid-cols-3 gap-2 mb-8">
              {sections.map((sct) => (
                <a key={sct.href} href={sct.href} onClick={onClose}
                  className="nm-press text-center font-mono text-[10px] tracking-[0.2em] py-3 rounded-xl bg-white/[0.05]">{sct.label}</a>
              ))}
            </motion.div>
            {MENU.map((g) => (
              <div key={g.id} className="mb-8">
                <motion.div variants={item} className="flex items-baseline justify-between mb-3">
                  <div className="font-mono text-[10px] tracking-[0.35em] text-nova">{L(g.label, lang)}</div>
                  <div className="text-[11px] text-chrome/40 font-light">{L(g.blurb, lang)}</div>
                </motion.div>
                {g.items.map((it) => (
                  <motion.div key={it.path} variants={item}>
                    <Link to={it.path} onClick={onClose}
                      className="flex items-center justify-between gap-4 py-4 border-b border-white/[0.07] active:bg-white/[0.03]">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-display text-[15px] tracking-[0.14em]">
                          {L(it.label, lang)}
                          {it.badge && <span className="font-mono text-[8px] tracking-[0.2em] px-1.5 py-0.5 rounded-full bg-nova text-ink">{it.badge}</span>}
                        </div>
                        <div className="text-[12px] text-chrome/45 font-light mt-1 truncate">{L(it.desc, lang)}</div>
                      </div>
                      <span className="text-chrome/30" aria-hidden>→</span>
                    </Link>
                  </motion.div>
                ))}
              </div>
            ))}
          </motion.nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
