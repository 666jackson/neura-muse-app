import React from 'react';
import { SCENES } from '../../lib/chronicleStory.js';

// Holographic enemy frames, drawn as SVG so they stay crisp at any size and
// take the foe's element colour. Each shape is a distinct silhouette.
export function FoeSprite({ shape, color, size = 1, charging = false }) {
  const s = 140 * size;
  const glow = { filter: `drop-shadow(0 0 14px ${color}aa) drop-shadow(0 0 2px ${color})` };
  const stroke = { stroke: color, strokeWidth: 2, fill: 'rgba(8,10,24,0.88)', strokeLinejoin: 'round' };
  const thin = { stroke: color, strokeWidth: 1, fill: 'none', opacity: 0.6 };
  let body;
  switch (shape) {
    case 'drone':
      body = (
        <g>
          <ellipse cx="70" cy="48" rx="50" ry="8" {...thin} className="cr-spin-slow" style={{ transformOrigin: '70px 48px' }} />
          <path d="M70 30 L96 62 L70 96 L44 62 Z" {...stroke} />
          <path d="M70 46 L82 62 L70 78 L58 62 Z" fill={color} opacity="0.25" />
          <circle cx="70" cy="62" r="6" fill={color} />
          <path d="M44 62 H22 M96 62 H118" {...thin} />
        </g>
      );
      break;
    case 'lancer':
      body = (
        <g>
          <path d="M18 120 L120 18" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <path d="M110 12 L128 10 L126 28 Z" fill={color} />
          <path d="M70 24 L98 58 L86 118 L54 118 L42 58 Z" {...stroke} />
          <path d="M58 52 H82" stroke={color} strokeWidth="3" />
          <circle cx="70" cy="52" r="4" fill="#fff" />
          <path d="M42 58 L24 76 M98 58 L114 74" {...thin} />
        </g>
      );
      break;
    case 'warden':
      body = (
        <g>
          <path d="M70 14 L118 36 L110 96 L70 126 L30 96 L22 36 Z" {...stroke} />
          <path d="M70 34 V104 M44 62 H96" stroke={color} strokeWidth="2" opacity="0.7" />
          <circle cx="70" cy="62" r="13" {...thin} opacity="1" />
          <circle cx="70" cy="62" r="5" fill={color} />
        </g>
      );
      break;
    case 'sentinel':
      body = (
        <g>
          <path d="M14 64 L36 40 L50 56 L36 92 Z" {...stroke} />
          <path d="M126 64 L104 40 L90 56 L104 92 Z" {...stroke} />
          <path d="M70 12 L106 30 L112 78 L94 120 L46 120 L28 78 L34 30 Z" {...stroke} />
          <rect x="44" y="50" width="52" height="10" rx="3" fill={color} className="cr-visor" />
          <path d="M52 88 H88 M56 100 H84" stroke={color} strokeWidth="2" opacity="0.6" />
          <circle cx="70" cy="30" r="3" fill="#fff" />
        </g>
      );
      break;
    case 'queen':
    default:
      body = (
        <g>
          <rect x="22" y="8" width="96" height="124" rx="4" {...thin} className="cr-spin-slow" style={{ transformOrigin: '70px 70px' }} />
          <circle cx="70" cy="40" r="30" {...thin} opacity="0.9" />
          <path d="M52 24 L58 10 L64 22 L70 6 L76 22 L82 10 L88 24" stroke={color} strokeWidth="2" fill="none" />
          <circle cx="70" cy="40" r="14" {...stroke} />
          <path d="M70 54 L104 132 H36 Z" {...stroke} />
          <path d="M70 70 L88 120 M70 70 L52 120" stroke={color} strokeWidth="1.5" opacity="0.6" />
          <circle cx="70" cy="40" r="4" fill="#fff" />
        </g>
      );
  }
  return (
    <svg viewBox="0 0 140 140" width={s} height={s} style={glow} aria-hidden className={charging ? 'cr-charging' : ''}>
      {body}
    </svg>
  );
}

// Cinematic backdrop for both the story and the battlefield.
export function SceneBg({ bg = 'hangar', image = null, dim = 0 }) {
  const sc = SCENES[bg] || SCENES.hangar;
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute inset-0" style={{ background: `radial-gradient(120% 80% at 50% 0%, ${sc.a}33, transparent 60%), radial-gradient(90% 70% at 80% 100%, ${sc.b}, transparent 70%), linear-gradient(180deg, #05060f, #04050d)` }} />
      {image && (
        <img src={image} alt="" className="absolute inset-0 w-full h-full object-cover object-top opacity-[0.16] blur-[2px] scale-110" />
      )}
      <div className="absolute inset-x-0 bottom-0 h-1/2 cr-floor" style={{ '--c': sc.a }} />
      <div className="absolute inset-x-0 top-[58%] h-px" style={{ background: `linear-gradient(90deg, transparent, ${sc.a}88, transparent)` }} />
      {bg === 'core' && [...Array(7)].map((_, i) => (
        <div key={i} className="absolute border cr-frame"
          style={{ borderColor: sc.a + '44', width: 60 + (i % 3) * 30, height: 80 + (i % 3) * 40, left: `${8 + i * 13}%`, top: `${10 + (i * 37) % 50}%`, animationDelay: `${i * -2.3}s` }} />
      ))}
      <div className="absolute inset-0 cr-motes" style={{ '--c': sc.a }} />
      <div className="absolute inset-0 nm-scanlines opacity-30" />
      {dim > 0 && <div className="absolute inset-0 bg-ink" style={{ opacity: dim }} />}
    </div>
  );
}

// The Oracle's avatar: a holographic eye. The Queen gets a crowned sigil.
export function OracleAvatar({ size = 120 }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden style={{ filter: 'drop-shadow(0 0 18px #7dd3fcaa)' }}>
      <circle cx="60" cy="60" r="54" fill="none" stroke="#7dd3fc" strokeOpacity="0.35" />
      <circle cx="60" cy="60" r="40" fill="none" stroke="#7dd3fc" strokeOpacity="0.6" strokeDasharray="4 6" className="cr-spin-slow" style={{ transformOrigin: '60px 60px' }} />
      <path d="M18 60 Q60 22 102 60 Q60 98 18 60 Z" fill="rgba(8,10,24,0.9)" stroke="#7dd3fc" strokeWidth="2" />
      <circle cx="60" cy="60" r="14" fill="#7dd3fc" opacity="0.85" />
      <circle cx="60" cy="60" r="5" fill="#fff" />
    </svg>
  );
}
