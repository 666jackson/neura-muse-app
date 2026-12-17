import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { MENU, L } from '../lib/nav.js';
import { T } from '../i18n.js';

const EASE = [0.22, 1, 0.36, 1];

// Homepage landing for the GAMES menu: one large featured cabinet (Starfall,
// fronted by the real roster) plus the other games as compact tiles.
export default function GamesShowcase({ lang, characters }) {
  const t = T[lang] || T.en;
  const games = MENU.find((g) => g.id === 'games').items;
  const featured = games.find((g) => g.featured);
  const rest = games.filter((g) => !g.featured);
  const faces = (characters || []).filter((c) => c.cover_image_url).slice(0, 5);

  return (
    <section id="games" className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-20 py-24">
      <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.7, ease: EASE }} className="mb-10">
        <div className="font-mono text-[10px] tracking-[0.4em] text-nova mb-3">{t.gamesEyebrow}</div>
        <h2 className="font-display tracking-[0.25em] text-2xl mb-3">{t.gamesTitle}</h2>
        <p className="font-light text-chrome/60 max-w-xl">{t.gamesNote}</p>
      </motion.div>

      <div className="grid lg:grid-cols-[1.6fr_1fr] gap-4 sm:gap-5">
        {/* featured cabinet */}
        <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease: EASE }}>
          <Link to={featured.path}
            className="group relative block min-h-[360px] sm:min-h-[420px] rounded-3xl overflow-hidden bg-[#070915]"
            style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.08), 0 40px 120px -50px rgba(249,168,212,0.5)' }}>
            {/* roster strip */}
            <div className="absolute inset-0 flex">
              {(faces.length ? faces : [null, null, null]).map((c, i) => (
                <div key={c ? c.id : i} className="relative flex-1 overflow-hidden">
                  {c ? (
                    <img src={c.cover_image_url} alt="" loading="lazy" decoding="async"
                      className="absolute inset-0 w-full h-full object-cover object-top scale-105 transition-transform duration-700 ease-out group-hover:scale-110"
                      style={{ transitionDelay: `${i * 40}ms` }} />
                  ) : (
                    <div className="absolute inset-0" style={{ background: `radial-gradient(120% 80% at 50% 20%, ${['#7dd3fc', '#f9a8d4', '#a78bfa'][i]}44, transparent 60%)` }} />
                  )}
                  <div className="absolute inset-y-0 right-0 w-px bg-ink/60" />
                </div>
              ))}
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/10" />
            <div className="absolute inset-0 nm-scanlines opacity-30" />
            {/* falling-star streaks */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
              {[12, 34, 58, 77, 90].map((x, i) => (
                <span key={x} className="nm-starfall absolute top-0 w-px h-24 bg-gradient-to-b from-transparent to-white/70"
                  style={{ left: x + '%', animationDelay: `${i * 0.9}s`, animationDuration: `${3.2 + (i % 3) * 0.7}s` }} />
              ))}
            </div>

            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 lg:p-10">
              <div className="flex items-center gap-2 mb-4">
                <span className="font-mono text-[9px] tracking-[0.25em] px-2.5 py-1 rounded-full bg-nova text-ink">{featured.badge}</span>
                <span className="font-mono text-[9px] tracking-[0.3em] text-chrome/55">{t.featured}</span>
              </div>
              <div className="font-display text-3xl sm:text-4xl tracking-[0.18em] mb-3">{L(featured.label, lang)}</div>
              <p className="font-light text-chrome/70 max-w-md mb-6 text-sm sm:text-base">{L(featured.desc, lang)}</p>
              <span className="nm-press inline-flex items-center gap-3 font-display text-xs tracking-[0.25em] px-6 py-3.5 rounded-xl bg-gradient-to-r from-ice to-nova text-ink">
                {t.play}
                <span className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden>▸</span>
              </span>
            </div>
          </Link>
        </motion.div>

        {/* other games */}
        <div className="grid gap-4 sm:gap-5">
          {rest.map((g, i) => (
            <motion.div key={g.path} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.7, ease: EASE, delay: 0.08 * (i + 1) }}>
              <Link to={g.path}
                className="group relative flex h-full min-h-[160px] flex-col justify-end rounded-3xl overflow-hidden p-6 bg-white/[0.025] hover:bg-white/[0.045] transition-colors"
                style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.07)' }}>
                <div className="absolute inset-0 nm-grid opacity-40 pointer-events-none" />
                <div className="relative">
                  <div className="font-display text-lg tracking-[0.18em] mb-2">{L(g.label, lang)}</div>
                  <p className="text-[13px] font-light text-chrome/55 mb-4">{L(g.desc, lang)}</p>
                  <span className="font-mono text-[10px] tracking-[0.3em] text-ice inline-flex items-center gap-2">
                    {t.play}<span className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden>→</span>
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
