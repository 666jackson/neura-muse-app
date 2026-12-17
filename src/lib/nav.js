// Single source of truth for the site menu. The homepage header, the mobile
// drawer and the games showcase all read from here, so a new area only has to
// be registered once.

export const MENU = [
  {
    id: 'games',
    label: { en: 'GAMES', zh: '遊戲', ja: 'ゲーム' },
    blurb: { en: 'Play as the muses', zh: '化身主角們親自上陣', ja: 'ミューズとして戦え' },
    items: [
      {
        path: '/chronicle', badge: 'NEW RPG', featured: true,
        label: { en: 'NEURA CHRONICLE', zh: '繆斯戰記', ja: 'ニューラ・クロニクル' },
        desc: {
          en: 'A story RPG — assemble three muses, follow their dialogue, and fight turn-based battles to bring the erased back.',
          zh: '劇情 RPG——組成三人小隊，跟著主角們的對話推進故事，在回合制戰鬥中奪回被抹去的名字。',
          ja: 'ストーリーRPG——三人の部隊で物語を進め、ターン制バトルで消された名を取り戻せ。'
        }
      },
      {
        path: '/starfall',
        label: { en: 'STARFALL', zh: '星墜突擊', ja: 'スターフォール' },
        desc: { en: 'Arcade shooter mini-game.', zh: '街機射擊小遊戲。', ja: 'アーケードシューティング。' }
      },
      {
        path: '/battle',
        label: { en: 'ARENA', zh: '競技場', ja: 'アリーナ' },
        desc: { en: 'Turn-based card duel with your roster.', zh: '用角色組牌的回合制對戰。', ja: 'ロスターで戦うターン制カードバトル。' }
      },
      {
        path: '/arts',
        label: { en: 'ARTS CODEX', zh: '招數特輯', ja: '必殺技' },
        desc: { en: 'Preview every signature art.', zh: '預覽每一位主角的必殺技。', ja: '全必殺技をプレビュー。' }
      }
    ]
  },
  {
    id: 'oracle',
    label: { en: 'ORACLE', zh: '神諭', ja: '神託' },
    blurb: { en: 'Readings, draws & the vault', zh: '占卜、抽卡與密庫', ja: '占い・ガチャ・秘蔵庫' },
    items: [
      { path: '/daily', label: { en: 'DAILY MUSE', zh: '今日繆斯', ja: '今日のミューズ' }, desc: { en: 'One reading for everyone, today only.', zh: '今日眾人共享的神諭。', ja: '今日だけの共通神託。' } },
      { path: '/divination', label: { en: 'DIVINATION', zh: '神諭占卜', ja: '神託占い' }, desc: { en: 'Find your muse by star sign or test.', zh: '以星座或測驗找出你的繆斯。', ja: '星座やテストでミューズを探す。' } },
      { path: '/gacha', label: { en: 'GACHA', zh: '抽卡', ja: 'ガチャ' }, desc: { en: 'Summon prototype frames.', zh: '召喚原型機體。', ja: 'プロトタイプを召喚。' } },
      { path: '/rates', label: { en: 'DROP RATES', zh: '機率', ja: '排出率' }, desc: { en: 'Published pull rates.', zh: '公開的抽取機率。', ja: '公開排出率。' } },
      { path: '/vault', label: { en: 'VAULT', zh: '密庫', ja: '蔵' }, desc: { en: 'Unreleased films & blueprints.', zh: '未公開影片與藍圖。', ja: '未公開映像と設計図。' } }
    ]
  }
];

export const L = (obj, lang) => (obj && (obj[lang] || obj.en)) || '';
