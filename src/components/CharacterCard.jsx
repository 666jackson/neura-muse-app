import React from 'react';
import { motion, useMotionValue, useSpring, useTransform, useMotionTemplate, useReducedMotion } from 'framer-motion';

// Archive card. The tilt and the holo spotlight follow the pointer (fine
// pointers only), springing back to rest when it leaves.
export default function CharacterCard({ character, active, onSelect }) {
  const vidRef = React.useRef(null);
  const hasVideo = !!character.video_url;
  const color = character.color_theme || '#7dd3fc';
  const reduce = useReducedMotion();

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const spring = { stiffness: 220, damping: 24, mass: 0.6 };
  const rx = useSpring(useTransform(py, [0, 1], [5, -5]), spring);
  const ry = useSpring(useTransform(px, [0, 1], [-6, 6]), spring);
  const gx = useTransform(px, (v) => `${v * 100}%`);
  const gy = useTransform(py, (v) => `${v * 100}%`);
  const glow = useMotionTemplate`radial-gradient(420px circle at ${gx} ${gy}, ${color}33, transparent 45%)`;

  const onMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const onEnter = () => { if (vidRef.current) { vidRef.current.currentTime = 0; vidRef.current.play().catch(() => {}); } };
  const onLeave = () => { px.set(0.5); py.set(0.5); if (vidRef.current) vidRef.current.pause(); };

  return (
    <div style={{ perspective: 900 }}>
      <motion.button onClick={onSelect}
        onPointerMove={onMove} onMouseEnter={onEnter} onMouseLeave={onLeave}
        style={reduce ? undefined : { rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        whileHover={reduce ? undefined : { y: -6 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', duration: 0.4, bounce: 0 }}
        aria-pressed={!!active}
        className="group relative block w-full aspect-[0.72] rounded-2xl overflow-hidden text-left bg-white/[0.03]">
        <img src={character.cover_image_url} alt={character.name} loading="lazy" decoding="async"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
        {hasVideo && (
          <video ref={vidRef} src={character.video_url} muted loop playsInline preload="none"
            className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-ink/95 pointer-events-none" />
        {/* pointer spotlight */}
        <motion.div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300 mix-blend-screen"
          style={{ background: glow }} />
        {/* hairline + selected ring */}
        <div className="absolute inset-0 rounded-2xl pointer-events-none transition-shadow duration-300"
          style={{ boxShadow: active ? `inset 0 0 0 1.5px ${color}, 0 0 40px ${color}44` : 'inset 0 0 0 1px rgba(255,255,255,0.1)' }} />
        {hasVideo && (
          <div className="absolute top-2.5 right-2.5 font-mono text-[8px] tracking-[0.2em] px-2 py-1 rounded-full bg-ink/70 backdrop-blur border border-ice/40 text-ice pointer-events-none">▶ REEL</div>
        )}
        <div className="absolute bottom-4 left-4 right-4 pointer-events-none" style={{ transform: 'translateZ(30px)' }}>
          <div className="font-mono text-[9px] tracking-[0.25em] mb-1.5" style={{ color }}>{character.rarity_level}</div>
          <div className="font-display text-sm tracking-[0.15em] mb-1 truncate">{character.name}</div>
          <div className="font-mono text-[9px] text-chrome/50 truncate">{character.armor_type}</div>
        </div>
      </motion.button>
    </div>
  );
}
