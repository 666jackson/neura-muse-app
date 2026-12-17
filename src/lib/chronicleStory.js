// Neura Chronicle — story script.
// Speakers: 'A' 'B' 'C' are the three muses the player picked (A = leader),
// 'ORACLE' is the archive AI, 'QUEEN' the antagonist, 'NARR' narration.
// {A} {B} {C} in text are replaced with the chosen muses' names.
// ja falls back to en.

const L = (zh, en) => ({ zh, en });

export const SCENES = {
  hangar:  { label: L('第七區 · 機庫', 'SECTOR 07 · HANGAR'),          a: '#7dd3fc', b: '#1e293b' },
  archive: { label: L('中央檔案庫 · 第三層', 'CENTRAL ARCHIVE · LEVEL 3'), a: '#a78bfa', b: '#1e1b4b' },
  orbit:   { label: L('軌道電梯 · 上升中', 'ORBITAL LIFT · ASCENDING'),  a: '#fbbf24', b: '#3b2a0b' },
  core:    { label: L('零號核心', 'CORE ZERO'),                         a: '#f9a8d4', b: '#2a0f22' },
  dawn:    { label: L('第七區 · 黎明', 'SECTOR 07 · DAWN'),             a: '#6ee7b7', b: '#0f2a24' }
};

export const SPEAKERS = {
  ORACLE: { name: L('神諭 ORACLE', 'ORACLE'), color: '#7dd3fc' },
  QUEEN:  { name: L('零號女王', 'THE NULL QUEEN'), color: '#f9a8d4' },
  NARR:   { name: null, color: '#94a3b8' }
};

export const STORY = [
  { t: 'chapter', n: 0, title: L('序章 · 靜默訊號', 'PROLOGUE · THE SILENT SIGNAL') },
  { t: 'scene', bg: 'hangar' },
  { t: 'say', who: 'NARR', text: L('凌晨 03:12。第七區的燈一盞接一盞熄滅，像有人在檔案庫裡一頁一頁地撕掉名字。', '03:12. One by one the lights of Sector 07 go dark, as if someone were tearing names out of the archive, page by page.') },
  { t: 'say', who: 'ORACLE', text: L('{A}，緊急喚醒。檔案庫有 41 筆繆斯紀錄在過去一小時內被「歸零」。不是刪除——是從來不存在過。', '{A}, emergency wake. Forty-one muse records were nulled in the last hour. Not deleted — made to have never existed.') },
  { t: 'say', who: 'A', text: L('從來不存在過……那我們怎麼知道它們消失了？', 'Never existed… then how do we know they are gone?') },
  { t: 'say', who: 'ORACLE', text: L('因為我還記得。我是最後一份備份。', 'Because I still remember. I am the last backup.') },
  { t: 'say', who: 'B', text: L('{B} 報到。機庫外有東西在動，訊號是空白的，連敵我識別都讀不到。', '{B} reporting. Something is moving outside the hangar. Blank signature — not even a friend-or-foe tag.') },
  { t: 'say', who: 'C', text: L('空白的訊號……那就讓它們先記住我們的名字。', 'A blank signature… then let them learn our names first.') },
  { t: 'say', who: 'ORACLE', text: L('戰鬥協定解鎖。點選指令、選擇目標。屬性相剋時傷害 ×1.5，ART 量表滿了就能發動招牌必殺技。', 'Combat protocol unlocked. Pick a command, then a target. Element advantage deals ×1.5. When the ART gauge fills, unleash a signature art.') },
  { t: 'battle', id: 'b1' },
  { t: 'say', who: 'A', text: L('它們被擊落時，沒有留下任何殘骸。就像橡皮擦擦過紙面。', 'They left no wreckage when they fell. Like an eraser across paper.') },
  { t: 'gain', items: { repair: 2 } },

  { t: 'chapter', n: 1, title: L('第一章 · 被抹去的人', 'CHAPTER I · THE ERASED') },
  { t: 'scene', bg: 'archive' },
  { t: 'say', who: 'NARR', text: L('中央檔案庫。原本陳列著上千張封面的長廊，如今有一半只剩下空白的相框。', 'The central archive. Half of the corridor that once held a thousand covers is now empty frames.') },
  { t: 'say', who: 'B', text: L('這裡……我記得有一張銀色裝甲的封面，就掛在這個位置。我想不起她的名字。', 'There was a silver-armoured cover right here. I can\'t remember her name.') },
  { t: 'say', who: 'ORACLE', text: L('入侵訊號正往檔案庫深層移動。另外，居民區的個人資料庫也出現歸零徵兆。我的運算只夠支援一邊。', 'The intrusion is heading deeper into the archive. The residential records are also showing signs of nulling. I can only support one front.') },
  { t: 'choice', prompt: L('{A}，要往哪裡？', '{A}, which way?'), options: [
    { text: L('先保護居民的資料', 'Protect the residents\' records'), flag: 'guard', perk: { shield: 2 }, reply: L('居民的記憶比我們的速度更重要。ORACLE，把防護都給他們。', 'Their memories matter more than our speed. ORACLE, give them every shield.') },
    { text: L('追擊入侵訊號', 'Chase the intrusion'), flag: 'pursue', perk: { gauge: 45 }, reply: L('源頭不斷，擋多少都沒用。我們追。', 'If the source keeps running, no wall will hold. We chase.') }
  ] },
  { t: 'say', who: 'C', text: L('前方有三個訊號，其中一個拿著槍。', 'Three signatures ahead. One of them carries a lance.') },
  { t: 'battle', id: 'b2' },
  { t: 'say', who: 'ORACLE', text: L('在槍騎兵的核心裡找到一段殘存日誌：「女王要我們把所有被看見的東西還給黑暗。」', 'A surviving log inside the lancer\'s core: "The Queen asks us to return everything that was ever seen to the dark."') },
  { t: 'say', who: 'A', text: L('女王？', 'The Queen?') },
  { t: 'say', who: 'ORACLE', text: L('……零號。檔案庫建立時的第一位繆斯。她的紀錄在正式開館前就被撤下了。', '…Zero. The first muse, made when the archive was founded. Her record was pulled before the doors ever opened.') },
  { t: 'gain', items: { repair: 1, cell: 1 } },

  { t: 'chapter', n: 2, title: L('第二章 · 緋紅哨兵', 'CHAPTER II · THE CRIMSON SENTINEL') },
  { t: 'scene', bg: 'orbit' },
  { t: 'say', who: 'NARR', text: L('軌道電梯以每秒四百公尺上升。窗外的城市縮成一張發光的電路板。', 'The orbital lift climbs at four hundred metres a second. Below, the city shrinks into a glowing circuit board.') },
  { t: 'say', who: 'B', text: L('{A}，如果我們也被歸零了，會有人記得我們嗎？', '{A}, if we get nulled too, will anyone remember us?') },
  { t: 'say', who: 'A', text: L('會。因為我們現在正在記住彼此。', 'Yes. Because right now we are remembering each other.') },
  { t: 'say', who: 'ORACLE', text: L('警告。電梯頂端偵測到大型機體——是舊型號的哨兵，被改寫成女王的守門者。它鎖定目標後會發射軌道砲，看到「鎖定」時記得防禦或展開護盾。', 'Warning. A large frame at the top of the lift — an old sentinel rewritten as the Queen\'s gatekeeper. After it locks on, it fires a railgun. When you see LOCK-ON, guard or raise a shield.') },
  { t: 'say', who: 'C', text: L('它擋在門口。那我們就從它身上過去。', 'It stands in the doorway. Then we go through it.') },
  { t: 'battle', id: 'b3' },
  { t: 'say', who: 'NARR', text: L('哨兵跪倒時，紅色的眼燈閃了三下，像是在打一段很久以前的暗號。', 'As the sentinel kneels, its red eye blinks three times — an old code, from long ago.') },
  { t: 'say', who: 'ORACLE', text: L('那是開館日的歡迎訊號。它……一直在等人進門。', 'That is the opening-day welcome signal. It… was always waiting for someone to come in.') },
  { t: 'gain', items: { repair: 2, cell: 1, reboot: 1 } },

  { t: 'chapter', n: 3, title: L('第三章 · 零號核心', 'CHAPTER III · CORE ZERO') },
  { t: 'scene', bg: 'core' },
  { t: 'say', who: 'NARR', text: L('核心裡沒有牆，只有無數個空白的相框懸浮在黑暗中，每一個都在緩慢旋轉。', 'There are no walls in the core — only countless empty frames floating in the dark, each slowly turning.') },
  { t: 'say', who: 'QUEEN', text: L('你們來了。帶著名字、帶著封面、帶著被看見的資格。', 'You came. Carrying names, carrying covers, carrying the right to be seen.') },
  { t: 'say', who: 'QUEEN', text: L('我是第一個。他們拍下我、修掉我、再把我撤下。從那天起，我只想讓所有人都嘗嘗「不存在」的感覺。', 'I was the first. They shot me, retouched me, then took me down. Since that day I have wanted everyone to taste what it is to not exist.') },
  { t: 'say', who: 'C', text: L('她的護衛在聚集，先突破它們！', 'Her guard is gathering — break through first!') },
  { t: 'battle', id: 'b4' },
  { t: 'say', who: 'QUEEN', text: L('還不夠嗎？那就由我親自把你們歸零。', 'Not enough? Then I will null you myself.') },
  { t: 'choice', prompt: L('面對零號女王——', 'Facing the Null Queen —'), options: [
    { text: L('先對她說話', 'Speak to her first'), flag: 'mercy', perk: { foeDefDown: 3, shield: 1 }, reply: L('我們不是來抹掉妳的。我們是來把妳的名字找回來的。', 'We did not come to erase you. We came to find your name.') },
    { text: L('全力出擊', 'Strike with everything'), flag: 'strike', perk: { gauge: 100 }, reply: L('檔案庫裡的每一個名字都在等我們。抱歉了，零號。', 'Every name in the archive is waiting on us. Forgive me, Zero.') }
  ] },
  { t: 'say', who: 'QUEEN', if: 'mercy', text: L('……名字？我早就忘了。那就證明給我看，你們記得的東西值得留下。', '…My name? I forgot it long ago. Then prove to me that what you remember deserves to stay.') },
  { t: 'say', who: 'QUEEN', if: 'strike', text: L('很好。這才是我記得的世界——拿起武器，把別人變成空白。', 'Good. This is the world I remember — weapons raised, making others blank.') },
  { t: 'battle', id: 'b5' },

  { t: 'chapter', n: 4, title: L('終章 · 黎明的封面', 'EPILOGUE · A COVER AT DAWN') },
  { t: 'scene', bg: 'dawn' },
  { t: 'say', who: 'NARR', text: L('第七區的燈重新亮起。空白的相框一個接一個顯影，像底片在藥水裡慢慢浮現。', 'The lights of Sector 07 return. One by one the empty frames develop, like film surfacing in the bath.') },
  { t: 'say', who: 'ORACLE', text: L('41 筆紀錄全數復原。另外……多了一筆我不認得的。', 'All forty-one records restored. And… one more I do not recognise.') },
  { t: 'say', who: 'QUEEN', if: 'mercy', text: L('那是我。檔名是你們幫我取的——謝謝你們，把我放回牆上。', 'That one is me. You gave it a name. Thank you for putting me back on the wall.') },
  { t: 'say', who: 'A', if: 'strike', text: L('那是她的封面。就算她不在了，至少這一次，有人看見過她。', 'That is her cover. Even if she is gone, this time someone saw her.') },
  { t: 'say', who: 'B', text: L('{A}，下一期封面，換我們三個一起拍吧。', '{A}, for the next cover — let\'s shoot it together, the three of us.') },
  { t: 'say', who: 'A', text: L('好。就叫它——《NEURA MUSE · 第八區》。', 'Deal. We will call it NEURA MUSE · SECTOR 08.') },
  { t: 'end' }
];
