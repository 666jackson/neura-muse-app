import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArenaShell, elLabel } from '../../components/game/parts.jsx';
import { useMusePool, posterStyle } from '../../components/oracle/parts.jsx';
import BattleScene from '../../components/chronicle/BattleScene.jsx';
import { SceneBg, OracleAvatar, FoeSprite } from '../../components/chronicle/Sprites.jsx';
import { buildRoster } from '../../lib/starfall.js';
import { KITS, makeHero } from '../../lib/chronicle.js';
import { STORY, SPEAKERS, SCENES } from '../../lib/chronicleStory.js';

const tx = (o, lang) => (o ? o[lang] || o.en : '');
const EASE = [0.22, 1, 0.36, 1];
const SAVE_KEY = 'nm_chronicle_save';
const START_BAG = { repair: 2, cell: 1, reboot: 1 };

const CUI = {
  en: { eyebrow: 'A STORY RPG', title: 'NEURA CHRONICLE', sub: 'Someone is erasing the muses from the archive. Choose three, and bring their names back.', newGame: 'NEW JOURNEY', cont: 'CONTINUE', chapter: 'CHAPTER', party: 'ASSEMBLE YOUR SQUAD', partyNote: 'Pick three muses. The first one you pick leads the story.', random: 'RANDOM SQUAD', depart: 'DEPART', leader: 'LEADER', slot: 'SLOT', hp: 'HP', atk: 'ATK', def: 'DEF', spd: 'SPD', role: 'ROLE', skills: 'SKILLS', art: 'SIGNATURE ART', next: 'tap / Enter', skip: 'SKIP SCENE', auto: 'AUTO', got: 'OBTAINED', end: 'THE END', endNote: 'Thank you for remembering them.', again: 'PLAY AGAIN', title2: 'BACK TO TITLE', ending: 'ENDING', mercy: 'THE NAMED QUEEN', strike: 'THE LAST COVER', clear: 'CLEARED', battle: 'BATTLE' },
  zh: { eyebrow: '劇情 RPG', title: '繆斯戰記', sub: '有人正在把繆斯從檔案庫裡抹去。選出三位主角，把她們的名字找回來。', newGame: '新的旅程', cont: '繼續冒險', chapter: '章', party: '組成你的小隊', partyNote: '選擇三位繆斯，第一位選的會成為故事的主角。', random: '隨機編隊', depart: '出發', leader: '隊長', slot: '隊員', hp: '耐久', atk: '攻擊', def: '防禦', spd: '速度', role: '定位', skills: '技能', art: '招牌必殺技', next: '點擊 / Enter', skip: '跳過劇情', auto: '自動', got: '獲得', end: '完', endNote: '謝謝你記得她們。', again: '再玩一次', title2: '回到標題', ending: '結局', mercy: '有名字的女王', strike: '最後的封面', clear: '已通關', battle: '戰鬥' },
  ja: { eyebrow: 'ストーリーRPG', title: 'ニューラ・クロニクル', sub: '誰かがミューズをアーカイブから消している。三人を選び、その名を取り戻せ。', newGame: 'はじめから', cont: 'つづきから', chapter: '章', party: '部隊を編成', partyNote: 'ミューズを三人選択。最初に選んだ一人が主人公になる。', random: 'ランダム編成', depart: '出発', leader: 'リーダー', slot: 'メンバー', hp: 'HP', atk: '攻撃', def: '防御', spd: '速さ', role: 'ロール', skills: 'スキル', art: '必殺技', next: 'タップ / Enter', skip: 'スキップ', auto: 'オート', got: '入手', end: 'おわり', endNote: '彼女たちを覚えていてくれて、ありがとう。', again: 'もう一度', title2: 'タイトルへ', ending: 'エンディング', mercy: '名を持つ女王', strike: '最後の表紙', clear: 'クリア', battle: 'バトル' }
};

function readSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; } }
function writeSave(v) { try { if (v) localStorage.setItem(SAVE_KEY, JSON.stringify(v)); else localStorage.removeItem(SAVE_KEY); } catch { /* private mode */ } }

export default function Chronicle() {
  return (
    <ArenaShell area="/chronicle" hero={false}>
      {({ lang }) => <ChronicleGame lang={lang} />}
    </ArenaShell>
  );
}

function Face({ p, className = '' }) {
  return p && p.image
    ? <img src={p.image} alt="" draggable={false} className={'absolute inset-0 w-full h-full object-cover object-top ' + className} />
    : <div className={'absolute inset-0 ' + className} style={posterStyle((p && p.color) || '#7dd3fc')} />;
}

function ChronicleGame({ lang }) {
  const u = CUI[lang] || CUI.en;
  const pool = useMusePool();
  const roster = React.useMemo(() => buildRoster(pool), [pool]);
  const [save, setSave] = React.useState(() => readSave());
  const [phase, setPhase] = React.useState('title');  // title | party | story | end

  const persist = (v) => { setSave(v); writeSave(v); };
  const squad = save && save.party ? save.party.map((k) => roster.find((p) => p.key === k)).filter(Boolean) : [];

  const startNew = (keys) => {
    persist({ party: keys, node: 0, lv: 1, flags: {}, bag: { ...START_BAG }, perk: null, cleared: (save && save.cleared) || [] });
    setPhase('story');
  };

  if (phase === 'party') return <PartySelect u={u} lang={lang} roster={roster} onBack={() => setPhase('title')} onDepart={startNew} />;
  if (phase === 'story' && save && squad.length === 3) {
    return <StoryRunner key={save.party.join('|')} u={u} lang={lang} save={save} squad={squad} persist={persist}
      onEnd={() => setPhase('end')} onQuit={() => setPhase('title')} />;
  }
  if (phase === 'end' && save) return <Ending u={u} lang={lang} save={save} squad={squad} onAgain={() => setPhase('party')} onTitle={() => setPhase('title')} />;
  return <Title u={u} lang={lang} roster={roster} save={save} squadOk={squad.length === 3}
    onNew={() => setPhase('party')} onContinue={() => setPhase(save && save.node >= STORY.length - 1 ? 'end' : 'story')} />;
}

// ---- title -----------------------------------------------------------------
function Title({ u, lang, roster, save, squadOk, onNew, onContinue }) {
  const faces = roster.filter((p) => p.image).slice(0, 7);
  const chapters = STORY.filter((n) => n.t === 'chapter');
  const reached = save ? STORY.slice(0, save.node + 1).filter((n) => n.t === 'chapter').length : 0;
  const list = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.2 } } };
  const item = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } };
  return (
    <div className="relative overflow-hidden rounded-[28px] min-h-[calc(100dvh-8.5rem)]" style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.08)' }}>
      {/* portrait wall */}
      <div className="absolute inset-0 flex">
        {(faces.length ? faces : roster.slice(0, 5)).map((p, i) => (
          <motion.div key={p.key} className="relative flex-1 overflow-hidden"
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: i * 0.07, ease: EASE }}>
            <Face p={p} className="scale-110" />
          </motion.div>
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/40" />
      <div className="absolute inset-0 nm-scanlines opacity-40" />

      <motion.div initial="hidden" animate="show" variants={list}
        className="relative z-10 flex flex-col justify-center min-h-[calc(100dvh-8.5rem)] px-6 sm:px-12 lg:px-16 py-12 max-w-2xl">
        <motion.div variants={item} className="font-mono text-[10px] tracking-[0.45em] text-nova mb-4">{u.eyebrow}</motion.div>
        <motion.h1 variants={item} className="font-display text-4xl sm:text-6xl tracking-[0.12em] leading-[1.1] mb-5">{u.title}</motion.h1>
        <motion.p variants={item} className="text-chrome/70 font-light leading-relaxed mb-10 max-w-md">{u.sub}</motion.p>
        <motion.div variants={item} className="flex flex-col sm:flex-row gap-3 mb-12">
          {save && squadOk && (
            <button autoFocus onClick={onContinue} className="nm-press font-display text-xs tracking-[0.3em] px-8 py-4 rounded-xl bg-gradient-to-r from-ice to-nova text-ink">{u.cont} ▸</button>
          )}
          <button autoFocus={!save} onClick={onNew}
            className={'nm-press font-display text-xs tracking-[0.3em] px-8 py-4 rounded-xl ' + (save && squadOk ? 'bg-white/[0.07] hover:bg-white/[0.12] transition-colors' : 'bg-gradient-to-r from-ice to-nova text-ink')}>
            {u.newGame}
          </button>
        </motion.div>
        <motion.ol variants={item} className="grid gap-2 max-w-md">
          {chapters.map((c, i) => (
            <li key={i} className="flex items-baseline gap-4 text-[13px]">
              <span className={'font-mono text-[10px] tracking-[0.2em] tabular-nums ' + (i < reached ? 'text-ice' : 'text-chrome/30')}>{String(i).padStart(2, '0')}</span>
              <span className={i < reached ? 'text-chrome/85' : 'text-chrome/35'}>{tx(c.title, lang)}</span>
              {save && save.cleared && save.cleared.length > 0 && i === chapters.length - 1 && <span className="ml-auto font-mono text-[9px] tracking-[0.2em] text-[#fbbf24]">{u.clear}</span>}
            </li>
          ))}
        </motion.ol>
      </motion.div>
    </div>
  );
}

// ---- party select ----------------------------------------------------------
function PartySelect({ u, lang, roster, onBack, onDepart }) {
  const [picked, setPicked] = React.useState([]);
  const [peek, setPeek] = React.useState(null);
  const toggle = (k) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length >= 3 ? p : [...p, k]));
  const randomize = () => {
    // one of each role where possible, so a random squad is still playable
    const shuffled = [...roster].sort(() => Math.random() - 0.5);
    const out = [];
    const seen = new Set();
    for (const p of shuffled) { if (!seen.has(p.element)) { out.push(p.key); seen.add(p.element); } if (out.length === 3) break; }
    setPicked(out);
  };
  const focus = roster.find((p) => p.key === (peek || picked[picked.length - 1])) || roster[0];
  const kit = focus && KITS[focus.element];
  const hero = focus && makeHero(focus, 1);

  return (
    <div className="max-w-7xl mx-auto pt-2 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <button onClick={onBack} className="font-mono text-[10px] tracking-[0.3em] text-chrome/45 hover:text-ice transition-colors mb-3">← {u.title}</button>
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.14em]">{u.party}</h1>
          <p className="text-chrome/55 text-sm font-light mt-2">{u.partyNote}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={randomize} className="nm-press font-mono text-[11px] tracking-[0.2em] px-5 h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] transition-colors">{u.random}</button>
          <button disabled={picked.length < 3} onClick={() => onDepart(picked)}
            className="nm-press font-display text-xs tracking-[0.3em] px-8 h-11 rounded-xl bg-gradient-to-r from-ice to-nova text-ink disabled:opacity-30 disabled:cursor-not-allowed">
            {u.depart} ▸
          </button>
        </div>
      </div>

      {/* squad slots */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-8">
        {[0, 1, 2].map((i) => {
          const p = roster.find((r) => r.key === picked[i]);
          return (
            <div key={i} className="relative h-32 sm:h-44 rounded-2xl overflow-hidden bg-white/[0.02]"
              style={{ boxShadow: p ? `0 0 0 1px ${p.color}88, 0 20px 50px -25px ${p.color}` : 'inset 0 0 0 1px rgba(255,255,255,0.08)' }}>
              <AnimatePresence mode="popLayout" initial={false}>
                {p ? (
                  <motion.div key={p.key} className="absolute inset-0" initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                    <Face p={p} />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3">
                      <div className="font-mono text-[8px] sm:text-[9px] tracking-[0.25em] mb-1" style={{ color: p.color }}>{i === 0 ? u.leader : u.slot + ' 0' + (i + 1)} · {tx(KITS[p.element].role, lang)}</div>
                      <div className="font-display text-[11px] sm:text-sm tracking-[0.1em] truncate">{tx(p.name, lang)}</div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="empty" className="absolute inset-0 grid place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <span className="font-mono text-[10px] tracking-[0.3em] text-chrome/25">{i === 0 ? u.leader : u.slot + ' 0' + (i + 1)}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-[1fr_22rem] gap-6 items-start">
        {/* roster */}
        <div className="grid grid-cols-4 sm:grid-cols-6 xl:grid-cols-8 gap-2">
          {roster.map((p) => {
            const n = picked.indexOf(p.key);
            return (
              <button key={p.key} onClick={() => toggle(p.key)} onMouseEnter={() => setPeek(p.key)} onFocus={() => setPeek(p.key)} onMouseLeave={() => setPeek(null)}
                aria-pressed={n >= 0} aria-label={tx(p.name, lang)}
                className="nm-press group relative aspect-[3/4] rounded-xl overflow-hidden bg-white/[0.03]">
                <Face p={p} className={'transition-[opacity,filter] duration-200 ' + (n >= 0 ? '' : 'opacity-60 group-hover:opacity-100')} />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-transparent to-transparent" />
                <div className="absolute inset-0 rounded-xl pointer-events-none transition-shadow duration-200"
                  style={{ boxShadow: n >= 0 ? `inset 0 0 0 2px ${p.color}` : 'inset 0 0 0 1px rgba(255,255,255,0.1)' }} />
                <span className="absolute bottom-1.5 left-1.5 font-mono text-[7px] sm:text-[8px] tracking-[0.1em] px-1 rounded bg-ink/70" style={{ color: p.color }}>{elLabel(p.element, lang)}</span>
                {n >= 0 && (
                  <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full grid place-items-center font-display text-[10px] text-ink" style={{ background: p.color }}>{n + 1}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* dossier for the hovered / last picked muse */}
        {focus && (
          <div className="lg:sticky lg:top-28 rounded-2xl bg-white/[0.03] p-5" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.07)' }}>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-2 rounded-full" style={{ background: focus.color }} />
              <span className="font-mono text-[9px] tracking-[0.3em]" style={{ color: focus.color }}>{elLabel(focus.element, lang)} · {tx(kit.role, lang)}</span>
            </div>
            <div className="font-display text-base tracking-[0.1em] mb-4 truncate">{tx(focus.name, lang)}</div>
            <div className="grid grid-cols-4 gap-2 mb-5">
              {[[u.hp, hero.maxHp], [u.atk, hero.atk], [u.def, hero.def], [u.spd, hero.spd]].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-white/[0.04] px-2 py-2 text-center">
                  <div className="font-mono text-[8px] tracking-[0.2em] text-chrome/40">{k}</div>
                  <div className="font-display text-[13px] tabular-nums mt-0.5">{v}</div>
                </div>
              ))}
            </div>
            <div className="font-mono text-[9px] tracking-[0.3em] text-chrome/40 mb-2">{u.skills}</div>
            <ul className="grid gap-2.5 mb-5">
              {kit.skills.map((sk) => (
                <li key={sk.id} className="text-[12.5px] leading-snug">
                  <span className="text-chrome/90">{tx(sk.name, lang)}</span> <span className="font-mono text-[9px] text-ice">{sk.cost} EN</span>
                  <div className="text-chrome/50">{tx(sk.desc, lang)}</div>
                </li>
              ))}
            </ul>
            <div className="font-mono text-[9px] tracking-[0.3em] text-chrome/40 mb-1.5">{u.art}</div>
            <div className="font-display text-[13px] tracking-[0.15em]" style={{ color: focus.art.color }}>{focus.art.codename}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- story runner ----------------------------------------------------------
function useTyped(text, speed, key) {
  const [n, setN] = React.useState(0);
  React.useEffect(() => { setN(0); }, [key]);
  React.useEffect(() => {
    if (n >= text.length) return;
    const id = setTimeout(() => setN((x) => Math.min(text.length, x + 1)), speed);
    return () => clearTimeout(id);
  }, [n, text, speed]);
  return [text.slice(0, n), n >= text.length, () => setN(text.length)];
}

function StoryRunner({ u, lang, save, squad, persist: persistUp, onEnd, onQuit }) {
  const reduce = useReducedMotion();
  const [idx, setIdx] = React.useState(save.node || 0);
  const [bg, setBg] = React.useState(() => {
    for (let i = (save.node || 0); i >= 0; i--) if (STORY[i].t === 'scene') return STORY[i].bg;
    return 'hangar';
  });
  const [reply, setReply] = React.useState(null);
  const [toast, setToast] = React.useState(null);
  const [auto, setAuto] = React.useState(false);
  const [battleKey, setBattleKey] = React.useState(0);
  const stateRef = React.useRef(save);
  // Keep the ref ahead of React: two saves in one tick (win → advance) must
  // build on each other, not both on the last rendered state.
  const persist = (v) => { stateRef.current = v; persistUp(v); };

  const names = { A: tx(squad[0].name, lang), B: tx(squad[1].name, lang), C: tx(squad[2].name, lang) };
  const fill = (s) => s.replace(/\{([ABC])\}/g, (_, k) => names[k]);
  // skip conditional lines whose flag is not set
  const visible = (n) => !n.if || (stateRef.current.flags || {})[n.if];
  const go = React.useCallback((to) => {
    let i = to;
    while (i < STORY.length && STORY[i].t === 'say' && !visible(STORY[i])) i += 1;
    if (i < STORY.length && STORY[i].t === 'scene') { setBg(STORY[i].bg); i += 1; }
    while (i < STORY.length && STORY[i].t === 'say' && !visible(STORY[i])) i += 1;
    setIdx(i);
    persist({ ...stateRef.current, node: i });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => { if (STORY[idx] && STORY[idx].t === 'scene') go(idx); }, []); // eslint-disable-line

  const node = STORY[idx];
  React.useEffect(() => { if (!node || node.t === 'end') onEnd(); }, [node]); // eslint-disable-line

  // gains resolve themselves
  React.useEffect(() => {
    if (!node || node.t !== 'gain') return;
    const bag = { ...stateRef.current.bag };
    Object.entries(node.items).forEach(([k, v]) => { bag[k] = (bag[k] || 0) + v; });
    persist({ ...stateRef.current, bag });
    setToast(node.items);
    const id = setTimeout(() => { setToast(null); go(idx + 1); }, 1700);
    return () => clearTimeout(id);
  }, [idx]); // eslint-disable-line

  const skipToStop = () => {
    let i = idx;
    while (i < STORY.length && STORY[i].t === 'say') i += 1;
    if (STORY[i] && STORY[i].t === 'scene') { setBg(STORY[i].bg); i += 1; }
    go(i);
  };

  if (!node) return null;

  if (node.t === 'battle') {
    const p = stateRef.current;
    const heroes = squad.map((pl) => ({ ...pl, hero: makeHero(pl, p.lv) }));
    return (
      <BattleScene key={node.id + '-' + battleKey} lang={lang} pilots={heroes} level={p.lv} battleId={node.id} bag={p.bag} perk={p.perk} scene={bg}
        onWin={(bag) => {
          const cleared = node.id === 'b5' ? Array.from(new Set([...(p.cleared || []), p.flags.mercy ? 'mercy' : 'strike'])) : p.cleared;
          persist({ ...p, bag, lv: p.lv + 1, perk: null, cleared });
          go(idx + 1);
        }}
        onLose={() => setBattleKey((k) => k + 1)}
        onQuit={onQuit} />
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[28px] min-h-[560px] h-[calc(100dvh-8.5rem)] max-h-[860px] select-none"
      style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.08)' }}>
      <SceneBg bg={bg} image={squad[0].image} />
      <div className="absolute top-4 left-5 z-20 font-mono text-[9px] tracking-[0.35em] text-chrome/50">{tx(SCENES[bg].label, lang)}</div>
      <div className="absolute top-3 right-4 z-30 flex gap-2">
        <button onClick={() => setAuto((a) => !a)} aria-pressed={auto}
          className={'nm-press font-mono text-[10px] tracking-[0.25em] h-9 px-4 rounded-full transition-colors ' + (auto ? 'bg-ice text-ink' : 'bg-ink/60 text-chrome/70 hover:text-chrome')}
          style={auto ? undefined : { boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18)' }}>{u.auto}</button>
        <button onClick={skipToStop} className="nm-press font-mono text-[10px] tracking-[0.25em] h-9 px-4 rounded-full bg-ink/60 text-chrome/70 hover:text-chrome transition-colors"
          style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.18)' }}>{u.skip} ⏭</button>
      </div>

      <AnimatePresence mode="wait">
        {node.t === 'chapter' && <ChapterCard key={'ch' + idx} node={node} lang={lang} u={u} onDone={() => go(idx + 1)} reduce={reduce} />}
        {node.t === 'say' && (
          <Dialogue key={'say' + idx} node={node} lang={lang} u={u} squad={squad} fill={fill} auto={auto} onNext={() => go(idx + 1)} />
        )}
        {node.t === 'choice' && !reply && (
          <Choice key={'c' + idx} node={node} lang={lang} fill={fill} squad={squad}
            onPick={(opt) => {
              persist({ ...stateRef.current, flags: { ...stateRef.current.flags, [opt.flag]: true }, perk: opt.perk });
              setReply({ text: opt.reply });
            }} />
        )}
        {node.t === 'choice' && reply && (
          <Dialogue key={'r' + idx} node={{ who: 'A', text: reply.text }} lang={lang} u={u} squad={squad} fill={fill} auto={auto}
            onNext={() => { setReply(null); go(idx + 1); }} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div className="absolute z-40 left-1/2 top-[40%] -translate-x-1/2 text-center"
            initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.35, ease: EASE }}>
            <div className="rounded-2xl bg-ink/85 backdrop-blur px-8 py-5" style={{ boxShadow: '0 0 0 1px rgba(251,191,36,0.4), 0 20px 60px -20px rgba(251,191,36,0.5)' }}>
              <div className="font-mono text-[10px] tracking-[0.4em] text-[#fbbf24] mb-2">{u.got}</div>
              {Object.entries(toast).map(([k, v]) => (
                <div key={k} className="text-[15px]">{tx({ repair: { zh: '修復套件', en: 'Repair Kit', ja: '修復キット' }, cell: { zh: '能量電池', en: 'Energy Cell', ja: 'エネルギーセル' }, reboot: { zh: '重啟晶片', en: 'Reboot Chip', ja: '再起動チップ' } }[k], lang)} <span className="font-mono text-ice">×{v}</span></div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChapterCard({ node, lang, u, onDone, reduce }) {
  React.useEffect(() => {
    const id = setTimeout(onDone, reduce ? 1200 : 2600);
    const k = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onDone(); } };
    window.addEventListener('keydown', k);
    return () => { clearTimeout(id); window.removeEventListener('keydown', k); };
  }, []); // eslint-disable-line
  return (
    <motion.button onClick={onDone} className="absolute inset-0 z-20 grid place-items-center bg-ink/80 w-full"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.4 } }}>
      <div className="text-center px-6">
        <motion.div className="font-mono text-[11px] tracking-[0.6em] text-nova mb-5"
          initial={{ opacity: 0, letterSpacing: '1.2em' }} animate={{ opacity: 1, letterSpacing: '0.6em' }} transition={{ duration: 0.9, ease: EASE }}>
          {node.n === 0 ? 'PROLOGUE' : node.n === 4 ? 'EPILOGUE' : `${u.chapter === '章' ? '第 ' + node.n + ' 章' : u.chapter + ' ' + String(node.n).padStart(2, '0')}`}
        </motion.div>
        <motion.div className="h-px w-[60vw] max-w-lg mx-auto mb-6 bg-gradient-to-r from-transparent via-chrome/60 to-transparent"
          initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, delay: 0.2, ease: EASE }} />
        <motion.h2 className="font-display text-2xl sm:text-4xl tracking-[0.18em]"
          initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.9, delay: 0.35, ease: EASE }}>
          {tx(node.title, lang).split(' · ')[1] || tx(node.title, lang)}
        </motion.h2>
      </div>
    </motion.button>
  );
}

function Speaker({ who, squad, lang, active }) {
  if (who === 'ORACLE') return <div className="grid place-items-center w-full h-full"><OracleAvatar size={180} /></div>;
  if (who === 'QUEEN') return <div className="grid place-items-end justify-center w-full h-full pb-6"><FoeSprite shape="queen" color="#f9a8d4" size={2.3} /></div>;
  const p = squad[{ A: 0, B: 1, C: 2 }[who]];
  if (!p) return null;
  return (
    <div className="relative w-full h-full">
      <Face p={p} />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, #04050d 0%, transparent 45%), linear-gradient(to right, transparent 70%, #04050d)' }} />
    </div>
  );
}

function Dialogue({ node, lang, u, squad, fill, auto, onNext }) {
  const text = fill(tx(node.text, lang));
  const [shown, done, finish] = useTyped(text, 24, text);
  const who = node.who;
  const isNarr = who === 'NARR';
  const idx = { A: 0, B: 1, C: 2 }[who];
  const member = idx !== undefined ? squad[idx] : null;
  const color = member ? member.color : SPEAKERS[who] ? SPEAKERS[who].color : '#e8ecf4';
  const name = member ? tx(member.name, lang) : SPEAKERS[who] && SPEAKERS[who].name ? tx(SPEAKERS[who].name, lang) : null;
  const advance = () => (done ? onNext() : finish());

  React.useEffect(() => {
    const k = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advance(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  React.useEffect(() => {
    if (!auto || !done) return;
    const id = setTimeout(onNext, 1400 + text.length * 18);
    return () => clearTimeout(id);
  }, [auto, done]); // eslint-disable-line

  const right = who === 'QUEEN' || idx === 1 || idx === 2;
  return (
    <motion.div className="absolute inset-0 z-10 cursor-pointer" onClick={advance}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
      {/* standing portrait */}
      {!isNarr && (
        <motion.div key={who} className={'absolute bottom-0 h-[78%] w-[62%] sm:w-[44%] lg:w-[34%] ' + (right ? 'right-0' : 'left-0')}
          initial={{ opacity: 0, x: right ? 40 : -40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: EASE }}
          style={{ maskImage: 'linear-gradient(to top, transparent 0%, #000 30%)', WebkitMaskImage: 'linear-gradient(to top, transparent 0%, #000 30%)' }}>
          <Speaker who={who} squad={squad} lang={lang} />
        </motion.div>
      )}
      {/* box */}
      <div className="absolute inset-x-3 sm:inset-x-6 bottom-3 sm:bottom-6">
        <motion.div className="relative rounded-2xl bg-[#060812]/88 backdrop-blur-xl px-5 sm:px-8 pt-6 pb-5 sm:pb-6 max-w-4xl mx-auto"
          initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.35, ease: EASE }}
          style={{ boxShadow: `0 0 0 1px rgba(255,255,255,0.1), inset 0 1px 0 ${color}55, 0 30px 80px -30px rgba(0,0,0,0.9)` }}>
          {name && (
            <div className="absolute -top-3.5 left-5 sm:left-8 font-display text-[11px] tracking-[0.2em] px-3.5 py-1.5 rounded-lg text-ink" style={{ background: color }}>{name}</div>
          )}
          <p className={'text-[15px] sm:text-[17px] leading-[1.85] min-h-[3.7em] ' + (isNarr ? 'text-chrome/70 italic' : 'text-chrome/95')}>
            {shown}<span className="opacity-0">{text.slice(shown.length)}</span>
          </p>
          <div className="flex items-center justify-end gap-2 mt-1 h-4">
            {done && <span className="font-mono text-[9px] tracking-[0.25em] text-chrome/35">{u.next}</span>}
            {done && <span className="text-[10px] cr-blink" style={{ color }}>▼</span>}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function Choice({ node, lang, fill, squad, onPick }) {
  const [c, setC] = React.useState(0);
  React.useEffect(() => {
    const k = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setC((x) => (x + 1) % node.options.length); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(node.options[c]); }
      else if (e.key === '1' || e.key === '2') onPick(node.options[Number(e.key) - 1]);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <motion.div className="absolute inset-0 z-20 grid place-items-center bg-ink/55 px-5"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="w-full max-w-lg">
        <div className="text-center font-display text-sm tracking-[0.2em] mb-6 text-chrome/85">{fill(tx(node.prompt, lang))}</div>
        <div className="grid gap-3">
          {node.options.map((o, i) => (
            <motion.button key={i} onClick={() => onPick(o)} onMouseEnter={() => setC(i)}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08, duration: 0.4, ease: EASE }}
              className={'nm-press flex items-center gap-4 text-left px-6 py-4 rounded-2xl backdrop-blur transition-colors ' + (c === i ? 'bg-white/[0.1]' : 'bg-ink/70')}
              style={{ boxShadow: c === i ? `0 0 0 1px ${squad[0].color}, 0 16px 40px -18px ${squad[0].color}` : '0 0 0 1px rgba(255,255,255,0.1)' }}>
              <span className="font-mono text-[11px] text-chrome/40 tabular-nums">{i + 1}</span>
              <span className="text-[15px]">{tx(o.text, lang)}</span>
              {c === i && <span className="ml-auto text-xs" style={{ color: squad[0].color }}>▶</span>}
            </motion.button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

// ---- ending ----------------------------------------------------------------
function Ending({ u, lang, save, squad, onAgain, onTitle }) {
  const mercy = save.flags && save.flags.mercy;
  return (
    <div className="relative overflow-hidden rounded-[28px] min-h-[calc(100dvh-8.5rem)] grid place-items-center" style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.08)' }}>
      <SceneBg bg="dawn" />
      <div className="relative z-10 text-center px-6 py-16">
        <div className="flex justify-center gap-3 mb-10">
          {squad.map((p, i) => (
            <motion.div key={p.key} className="relative w-24 h-32 sm:w-32 sm:h-44 rounded-2xl overflow-hidden"
              style={{ boxShadow: `0 0 0 1px ${p.color}88, 0 24px 60px -24px ${p.color}` }}
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.15, duration: 0.8, ease: EASE }}>
              <Face p={p} />
            </motion.div>
          ))}
        </div>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8, duration: 1 }}>
          <div className="font-mono text-[10px] tracking-[0.45em] text-[#fbbf24] mb-3">{u.ending} · {mercy ? u.mercy : u.strike}</div>
          <div className="font-display text-4xl sm:text-6xl tracking-[0.3em] mb-4">{u.end}</div>
          <p className="text-chrome/65 font-light mb-10">{u.endNote}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button autoFocus onClick={onAgain} className="nm-press font-display text-xs tracking-[0.3em] px-8 py-4 rounded-xl bg-gradient-to-r from-ice to-nova text-ink">{u.again}</button>
            <button onClick={onTitle} className="nm-press font-mono text-[11px] tracking-[0.25em] px-8 py-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] transition-colors">{u.title2}</button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
