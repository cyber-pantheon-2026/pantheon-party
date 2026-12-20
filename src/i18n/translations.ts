import type { Locale, LocalizedText, TileType } from '../../shared/types';

export function detectDefaultLocale(): Locale {
  if (typeof navigator === 'undefined') return 'zh-TW';
  const lang = (navigator.language || '').toLowerCase();
  if (lang.startsWith('ja')) return 'ja';
  if (lang.startsWith('zh')) return 'zh-TW';
  return 'zh-TW';
}

export function pickText(text: LocalizedText | undefined, locale: Locale): string {
  if (!text) return '';
  return text[locale] || text['zh-TW'] || text.en;
}

export const LOCALE_LABELS: Record<Locale, string> = {
  'zh-TW': '繁中',
  en: 'EN',
  ja: '日本語',
};

export interface UiStrings {
  gameTitle: string;
  gameSubtitle: string;
  brandTag: string;
  soloStartCta: string;
  soloStartSub: string;
  multiplayerBtn: string;
  soonBadge: string;
  multiplayerTooltip: string;
  selectCharacter: string;
  aiRivalsTitle: string;
  aiRivalsSub: string;
  rulesBtn: string;
  cloudSaveBtn: string;
  soundOn: string;
  soundOff: string;
  careerMatches: string;
  careerWins: string;
  careerCoins: string;
  activeSkill: string;
  passiveSkill: string;
  cooldownTurns: string;
  statHp: string;
  statAtk: string;
  statDef: string;
  statEva: string;
  // Top bar
  turnLabel: string;
  bossCountdown: string;
  bossActiveBanner: string;
  bossHunting: string;
  speedLabel: string;
  backToLobby: string;
  confirmBackLobby: string;
  // HUD
  youBadge: string;
  aiBadge: string;
  koStatus: string;
  koRollNeed: string;
  shieldLabel: string;
  handCards: string;
  skillReady: string;
  skillCdShort: string;
  lvShort: string;
  // Controls & Dice
  rollDiceBtn: string;
  rollRecoveryBtn: string;
  aiThinking: string;
  movingSteps: string;
  useSkillBtn: string;
  skillUsed: string;
  deckLabel: string;
  handTitle: string;
  emptyHand: string;
  playableBadge: string;
  combatOnlyBadge: string;
  cancelBtn: string;
  chooseTargetTitle: string;
  chooseDiceTitle: string;
  chooseGrokMode: string;
  grokDamageBtn: string;
  grokSwapBtn: string;
  geminiDoubleBtn: string;
  geminiFixedBtn: string;
  chooseBranchHint: string;
  // Prompts
  levelUpTitle: string;
  levelUpDesc: string;
  levelUpAccept: string;
  levelUpSkip: string;
  duelPromptTitle: string;
  duelPromptDesc: string;
  duelAccept: string;
  duelSkip: string;
  // Shop
  shopTitle: string;
  shopDiscountBadge: string;
  shopBuyBtn: string;
  shopNotEnough: string;
  shopHandFull: string;
  shopLeaveBtn: string;
  // Combat
  combatTitle: string;
  bossDuelTitle: string;
  attackerLabel: string;
  defenderLabel: string;
  chooseAtkCard: string;
  noCardOption: string;
  rollAttackBtn: string;
  chooseDefenseAction: string;
  defendBtn: string;
  defendHint: string;
  evadeBtn: string;
  evadeHint: string;
  escapeBtn: string;
  escapeHint: string;
  attackRollLabel: string;
  defenseRollLabel: string;
  evadeRollLabel: string;
  counterAttackLabel: string;
  damageTaken: string;
  evadedZero: string;
  escapedSafe: string;
  koAlert: string;
  coinsLooted: string;
  cardsLooted: string;
  continueBtn: string;
  waitingOpponent: string;
  natSixTag: string;
  // Feed
  feedTitle: string;
  // Victory
  victoryTitle: string;
  victorySub: string;
  winnerCrown: string;
  rankCol: string;
  playerCol: string;
  levelCol: string;
  coinsCol: string;
  duelsCol: string;
  awardDuelKing: string;
  awardCoinTycoon: string;
  awardCardMaster: string;
  awardBossSlayer: string;
  playAgainBtn: string;
  returnLobbyBtn: string;
  // Rules
  rulesTitle: string;
  rulesClose: string;
  rulesTabGoal: string;
  rulesTabCombat: string;
  rulesTabBoard: string;
  rulesTabBoss: string;
  // Cloud Save
  cloudTitle: string;
  cloudSub: string;
  cloudConnect: string;
  cloudConnected: string;
  cloudDisconnect: string;
  cloudUpload: string;
  cloudDownload: string;
  cloudExport: string;
  cloudImport: string;
  cloudReset: string;
  cloudLastSync: string;
  cloudNever: string;
  cloudClose: string;
  // Tile names
  tileNames: Record<TileType, string>;
}

export const UI_STRINGS: Record<Locale, UiStrings> = {
  'zh-TW': {
    gameTitle: 'PANTHEON PARTY',
    gameSubtitle: '星界萬神殿派對桌遊',
    brandTag: 'CYBER PANTHEON 製作委員會',
    soloStartCta: '單人開局（1P + 3 AI 滿房開戰）',
    soloStartSub: '立即進入 4 人星光廣場棋盤・搶先升上 Lv.3 奪冠！',
    multiplayerBtn: '多人連線',
    soonBadge: 'SOON',
    multiplayerTooltip: 'Cloudflare Workers + Durable Objects 4人即時連線房架構已預先接好，敬請期待正式開服！',
    selectCharacter: '選擇你的出戰角色',
    aiRivalsTitle: '本場 3 位 AI 對手',
    aiRivalsSub: '自動補滿 4 人席位',
    rulesBtn: '玩法說明',
    cloudSaveBtn: '雲端存檔',
    soundOn: '音效開',
    soundOff: '靜音',
    careerMatches: '場次',
    careerWins: '勝場',
    careerCoins: '累積星幣',
    activeSkill: '主動技',
    passiveSkill: '被動技',
    cooldownTurns: '冷卻 {n} 回合',
    statHp: '生命',
    statAtk: '攻擊',
    statDef: '防禦',
    statEva: '閃避',
    turnLabel: '第 {t} / {max} 回合',
    bossCountdown: '黑皮衣老黃降臨倒數：{n} 回合',
    bossActiveBanner: '⚠ 黑皮衣老黃已現身棋盤！',
    bossHunting: '正在追殺：{name}',
    speedLabel: '倍速',
    backToLobby: '大廳',
    confirmBackLobby: '確定要離開目前對局並返回大廳嗎？',
    youBadge: '你',
    aiBadge: 'AI',
    koStatus: '重傷倒地',
    koRollNeed: '需骰 ≥ {n}',
    shieldLabel: '護盾',
    handCards: '手牌',
    skillReady: '技能就緒',
    skillCdShort: 'CD {n}',
    lvShort: 'Lv.',
    rollDiceBtn: '擲移動骰！',
    rollRecoveryBtn: '擲復活骰！',
    aiThinking: '{name} 思考中…',
    movingSteps: '剩餘 {n} 步',
    useSkillBtn: '發動技能',
    skillUsed: '本回合已用',
    deckLabel: '星界牌庫',
    handTitle: '戰術手牌',
    emptyHand: '目前無手牌',
    playableBadge: '可出牌',
    combatOnlyBadge: '戰鬥用',
    cancelBtn: '取消',
    chooseTargetTitle: '選擇目標對手',
    chooseDiceTitle: '選擇指定步數 (1~6)',
    chooseGrokMode: '選擇毒舌反擊模式',
    grokDamageBtn: '直傷 -2 HP',
    grokSwapBtn: '強制換位',
    geminiDoubleBtn: '雙倍移動骰 (2d6) + 抽1牌',
    geminiFixedBtn: '指定步數 (1~6) + 抽1牌',
    chooseBranchHint: '岔路選擇！點擊發光路線箭頭決定前進方向',
    levelUpTitle: '升星之家！',
    levelUpDesc: '花費 {cost} 星幣升至 Lv.{next}？（升上 Lv.3 立即獲勝！）',
    levelUpAccept: '立即升星！(-{cost} 幣)',
    levelUpSkip: '先留著星幣',
    duelPromptTitle: '遭遇對手！',
    duelPromptDesc: '要向「{name}」發起骰子決鬥嗎？擊倒對手可掠奪 50% 星幣！',
    duelAccept: '開戰決鬥！',
    duelSkip: '和平擦身',
    shopTitle: '星光秘境商店',
    shopDiscountBadge: '小鯨魚被動 -30% 優惠！',
    shopBuyBtn: '購買',
    shopNotEnough: '星幣不足',
    shopHandFull: '手牌已滿',
    shopLeaveBtn: '離開商店',
    combatTitle: '骰子決鬥！',
    bossDuelTitle: 'BOSS 戰・黑皮衣老黃！',
    attackerLabel: '進攻方',
    defenderLabel: '防守方',
    chooseAtkCard: '選擇攻擊強化牌（可選）',
    noCardOption: '不使用手牌',
    rollAttackBtn: '擲出攻擊骰！',
    chooseDefenseAction: '選擇防禦策略',
    defendBtn: '防禦格擋',
    defendHint: '骰 1d6+DEF 減傷，至少受 1 傷並反擊',
    evadeBtn: '極限閃避',
    evadeHint: '骰 1d6+EVA 超過攻方則 0 傷，失敗吃滿全傷！',
    escapeBtn: '煙霧脫逃',
    escapeHint: '消耗煙霧脫逃牌，無傷脫離戰鬥',
    attackRollLabel: '攻擊檢定',
    defenseRollLabel: '防禦檢定',
    evadeRollLabel: '閃避檢定',
    counterAttackLabel: '反擊結算',
    damageTaken: '受到 {n} 點傷害',
    evadedZero: '完美閃避！0 傷害！',
    escapedSafe: '成功施放煙霧脫逃！',
    koAlert: '💥 {name} 重傷倒地！',
    coinsLooted: '掠奪 +{n} 星幣',
    cardsLooted: '獲得 +{n} 張牌',
    continueBtn: '繼續棋局',
    waitingOpponent: '等待對方行動…',
    natSixTag: '大成功 6！',
    feedTitle: '派對戰報',
    victoryTitle: '星界派對冠軍誕生！',
    victorySub: '感謝參與 Cyber Pantheon 星光廣場錦標賽',
    winnerCrown: 'GRAND CHAMPION',
    rankCol: '名次',
    playerCol: '選手',
    levelCol: '星級',
    coinsCol: '星幣',
    duelsCol: '勝場',
    awardDuelKing: '決鬥女王',
    awardCoinTycoon: '星幣大亨',
    awardCardMaster: '策士之星',
    awardBossSlayer: '老黃剋星',
    playAgainBtn: '再來一局！',
    returnLobbyBtn: '返回大廳',
    rulesTitle: 'Pantheon Party 玩法說明',
    rulesClose: '開始派對！',
    rulesTabGoal: '勝負與升星',
    rulesTabCombat: '骰子決鬥',
    rulesTabBoard: '棋盤與卡牌',
    rulesTabBoss: '野怪與老黃',
    cloudTitle: '雲端存檔同步 (Google Drive)',
    cloudSub: '將你的生涯戰績與設定安全備份至專屬 Google Drive 應用程式空間。',
    cloudConnect: '連線 Google Drive',
    cloudConnected: '已連線 Google Drive',
    cloudDisconnect: '中斷連線',
    cloudUpload: '上傳存檔',
    cloudDownload: '下載並覆蓋',
    cloudExport: '匯出 JSON',
    cloudImport: '匯入 JSON',
    cloudReset: '重設本機戰績',
    cloudLastSync: '上次同步',
    cloudNever: '尚未同步',
    cloudClose: '關閉',
    tileNames: {
      home: '升星之家',
      coins_plus: '星幣補給',
      coins_minus: '星幣稅收',
      draw: '抽牌補牌',
      event: '星界事件',
      warp: '星門傳送',
      trap: '星界陷阱',
      mob: '野怪出沒',
      duel: '強襲決鬥',
      heal: '恢復神社',
      shop: '秘境商店',
    },
  },
  en: {
    gameTitle: 'PANTHEON PARTY',
    gameSubtitle: 'Astral Anime Party Board Game',
    brandTag: 'CYBER PANTHEON PRODUCTION COMMITTEE',
    soloStartCta: 'Solo Match (1P + 3 AI Full Table)',
    soloStartSub: 'Jump straight into the 4-player Starlight Plaza — first to Lv.3 wins!',
    multiplayerBtn: 'Multiplayer',
    soonBadge: 'SOON',
    multiplayerTooltip: 'Cloudflare Workers + Durable Objects 4-player online room engine is pre-wired and launching soon!',
    selectCharacter: 'Choose Your Champion',
    aiRivalsTitle: '3 AI Rivals Joining Table',
    aiRivalsSub: '4-player full table',
    rulesBtn: 'How to Play',
    cloudSaveBtn: 'Cloud Save',
    soundOn: 'SFX On',
    soundOff: 'Muted',
    careerMatches: 'Matches',
    careerWins: 'Wins',
    careerCoins: 'Total Coins',
    activeSkill: 'Active',
    passiveSkill: 'Passive',
    cooldownTurns: 'CD {n}T',
    statHp: 'HP',
    statAtk: 'ATK',
    statDef: 'DEF',
    statEva: 'EVA',
    turnLabel: 'Turn {t} / {max}',
    bossCountdown: 'Boss Jensen arrives in {n}T',
    bossActiveBanner: '⚠ BOSS JENSEN IS ON THE BOARD!',
    bossHunting: 'Hunting: {name}',
    speedLabel: 'Speed',
    backToLobby: 'Lobby',
    confirmBackLobby: 'Leave the current match and return to lobby?',
    youBadge: 'YOU',
    aiBadge: 'AI',
    koStatus: 'KO’d',
    koRollNeed: 'Need ≥ {n}',
    shieldLabel: 'Shield',
    handCards: 'Cards',
    skillReady: 'Ready',
    skillCdShort: 'CD {n}',
    lvShort: 'Lv.',
    rollDiceBtn: 'Roll Move!',
    rollRecoveryBtn: 'Roll Recovery!',
    aiThinking: '{name} thinking…',
    movingSteps: '{n} steps left',
    useSkillBtn: 'Cast Skill',
    skillUsed: 'Used',
    deckLabel: 'Deck',
    handTitle: 'Tactical Hand',
    emptyHand: 'No cards in hand',
    playableBadge: 'Playable',
    combatOnlyBadge: 'Combat',
    cancelBtn: 'Cancel',
    chooseTargetTitle: 'Pick a Target Rival',
    chooseDiceTitle: 'Choose Exact Steps (1–6)',
    chooseGrokMode: 'Choose Grok Skill Mode',
    grokDamageBtn: 'Direct -2 HP',
    grokSwapBtn: 'Force Swap',
    geminiDoubleBtn: '2d6 Dash + Draw 1',
    geminiFixedBtn: 'Exact 1–6 + Draw 1',
    chooseBranchHint: 'Fork Ahead! Click a glowing arrow or tile to choose your route.',
    levelUpTitle: 'Starlight Home!',
    levelUpDesc: 'Spend {cost} Coins to reach Lv.{next}? (Lv.3 wins immediately!)',
    levelUpAccept: 'Level Up! (-{cost})',
    levelUpSkip: 'Save Coins',
    duelPromptTitle: 'Rival Encounter!',
    duelPromptDesc: 'Challenge {name} to a Dice Duel? KO steals 50% of their Coins!',
    duelAccept: 'Start Duel!',
    duelSkip: 'Pass By',
    shopTitle: 'Starlight Boutique',
    shopDiscountBadge: 'DeepSeek Passive -30% OFF!',
    shopBuyBtn: 'Buy',
    shopNotEnough: 'Low Coins',
    shopHandFull: 'Hand Full',
    shopLeaveBtn: 'Leave Shop',
    combatTitle: 'Dice Duel!',
    bossDuelTitle: 'BOSS DUEL — JENSEN!',
    attackerLabel: 'Attacker',
    defenderLabel: 'Defender',
    chooseAtkCard: 'Optional ATK Card',
    noCardOption: 'No Card',
    rollAttackBtn: 'Roll Attack!',
    chooseDefenseAction: 'Choose Defense',
    defendBtn: 'Defend',
    defendHint: 'Roll 1d6+DEF to reduce damage (min 1) & counter',
    evadeBtn: 'Evade!',
    evadeHint: 'Roll 1d6+EVA > ATK for 0 dmg, else take FULL dmg!',
    escapeBtn: 'Smoke Escape',
    escapeHint: 'Spend Smoke Escape to exit safely with 0 dmg',
    attackRollLabel: 'Attack Roll',
    defenseRollLabel: 'Defense Roll',
    evadeRollLabel: 'Evade Roll',
    counterAttackLabel: 'Counter-Attack',
    damageTaken: 'Took {n} DMG',
    evadedZero: 'Perfect Evade! 0 DMG!',
    escapedSafe: 'Escaped safely in smoke!',
    koAlert: '💥 {name} is KO’d!',
    coinsLooted: '+{n} Coins',
    cardsLooted: '+{n} Cards',
    continueBtn: 'Continue',
    waitingOpponent: 'Waiting for rival…',
    natSixTag: 'NAT 6!',
    feedTitle: 'Party Feed',
    victoryTitle: 'Champion Crowned!',
    victorySub: 'Cyber Pantheon Starlight Plaza Tournament',
    winnerCrown: 'GRAND CHAMPION',
    rankCol: 'Rank',
    playerCol: 'Player',
    levelCol: 'Star',
    coinsCol: 'Coins',
    duelsCol: 'Duels',
    awardDuelKing: 'Duel Queen',
    awardCoinTycoon: 'Coin Tycoon',
    awardCardMaster: 'Tactician',
    awardBossSlayer: 'Boss Slayer',
    playAgainBtn: 'Play Again!',
    returnLobbyBtn: 'Back to Lobby',
    rulesTitle: 'How to Play Pantheon Party',
    rulesClose: 'Let’s Play!',
    rulesTabGoal: 'Win & Stars',
    rulesTabCombat: 'Dice Duels',
    rulesTabBoard: 'Board & Cards',
    rulesTabBoss: 'Mobs & Boss',
    cloudTitle: 'Cloud Save (Google Drive)',
    cloudSub: 'Sync your career stats & preferences privately to Google Drive AppData.',
    cloudConnect: 'Connect Google Drive',
    cloudConnected: 'Google Drive Connected',
    cloudDisconnect: 'Disconnect',
    cloudUpload: 'Upload Save',
    cloudDownload: 'Download & Apply',
    cloudExport: 'Export JSON',
    cloudImport: 'Import JSON',
    cloudReset: 'Reset Local Stats',
    cloudLastSync: 'Last Sync',
    cloudNever: 'Never',
    cloudClose: 'Close',
    tileNames: {
      home: 'Star Home',
      coins_plus: 'Coin Bonus',
      coins_minus: 'Coin Tax',
      draw: 'Draw Card',
      event: 'Astral Event',
      warp: 'Warp Gate',
      trap: 'Trap Pad',
      mob: 'Mob Ambush',
      duel: 'Forced Duel',
      heal: 'Heal Shrine',
      shop: 'Star Shop',
    },
  },
  ja: {
    gameTitle: 'PANTHEON PARTY',
    gameSubtitle: '星界パンテオン・パーティーボード',
    brandTag: 'CYBER PANTHEON 製作委員会',
    soloStartCta: 'ソロ対局（1P + 3 AI 満席スタート）',
    soloStartSub: '4人テーブルへ即ダイブ・先に Lv.3 到達で優勝！',
    multiplayerBtn: 'マルチ対戦',
    soonBadge: 'SOON',
    multiplayerTooltip: 'Cloudflare Workers + Durable Objects による4人オンライン対戦は近日公開予定です！',
    selectCharacter: '出撃キャラを選択',
    aiRivalsTitle: '今回の AI ライバル 3名',
    aiRivalsSub: '4人満席テーブル',
    rulesBtn: '遊び方',
    cloudSaveBtn: 'クラウド保存',
    soundOn: '音声オン',
    soundOff: 'ミュート',
    careerMatches: '対局数',
    careerWins: '勝利数',
    careerCoins: '累計コイン',
    activeSkill: 'アクティブ',
    passiveSkill: 'パッシブ',
    cooldownTurns: 'CT {n}T',
    statHp: 'HP',
    statAtk: '攻撃',
    statDef: '防御',
    statEva: '回避',
    turnLabel: 'ターン {t} / {max}',
    bossCountdown: 'ボス老黄 出現まであと {n}T',
    bossActiveBanner: '⚠ ボス「革ジャン老黄」降臨中！',
    bossHunting: '標的：{name}',
    speedLabel: '速度',
    backToLobby: 'ロビー',
    confirmBackLobby: '現在の対局を終了してロビーに戻りますか？',
    youBadge: 'あなた',
    aiBadge: 'AI',
    koStatus: 'ダウン中',
    koRollNeed: '復帰 ≥ {n}',
    shieldLabel: 'シールド',
    handCards: '手札',
    skillReady: '発動可',
    skillCdShort: 'CT {n}',
    lvShort: 'Lv.',
    rollDiceBtn: 'ダイスを振る！',
    rollRecoveryBtn: '復帰ダイス！',
    aiThinking: '{name} が思考中…',
    movingSteps: '残り {n} マス',
    useSkillBtn: 'スキル発動',
    skillUsed: '使用済み',
    deckLabel: '山札',
    handTitle: 'タクティカル手札',
    emptyHand: '手札がありません',
    playableBadge: '使用可',
    combatOnlyBadge: '戦闘専用',
    cancelBtn: 'キャンセル',
    chooseTargetTitle: 'ターゲットを選択',
    chooseDiceTitle: '出目を指定 (1〜6)',
    chooseGrokMode: 'スキルモードを選択',
    grokDamageBtn: '直接 2ダメージ',
    grokSwapBtn: '位置スワップ',
    geminiDoubleBtn: '2d6移動 + 1ドロー',
    geminiFixedBtn: '出目指定(1〜6) + 1ドロー',
    chooseBranchHint: '分岐点！光っている矢印かマスをクリックして進路を選択',
    levelUpTitle: 'スター・ホーム！',
    levelUpDesc: '{cost} コインを消費して Lv.{next} へ昇格しますか？（Lv.3で即勝利！）',
    levelUpAccept: '昇格する！(-{cost})',
    levelUpSkip: '温存する',
    duelPromptTitle: 'ライバル遭遇！',
    duelPromptDesc: '「{name}」にダイス決闘を挑みますか？撃破でコイン50%強奪！',
    duelAccept: '決闘する！',
    duelSkip: '素通りする',
    shopTitle: '星光ショップ',
    shopDiscountBadge: 'DeepSeek パッシブ 30% OFF！',
    shopBuyBtn: '購入',
    shopNotEnough: 'コイン不足',
    shopHandFull: '手札上限',
    shopLeaveBtn: '店を出る',
    combatTitle: 'ダイス決闘！',
    bossDuelTitle: 'BOSS 決闘・革ジャン老黄！',
    attackerLabel: '攻撃側',
    defenderLabel: '防御側',
    chooseAtkCard: '攻撃カード（任意）',
    noCardOption: 'カード不使用',
    rollAttackBtn: '攻撃ダイス！',
    chooseDefenseAction: '防御アクションを選択',
    defendBtn: '防御ガード',
    defendHint: '1d6+DEFで軽減（最低1ダメ）＆反撃',
    evadeBtn: '一発回避',
    evadeHint: '1d6+EVAが攻撃超過で0ダメ、失敗で全ダメ！',
    escapeBtn: '煙幕離脱',
    escapeHint: '煙幕カードを消費し無傷で離脱',
    attackRollLabel: '攻撃ロール',
    defenseRollLabel: '防御ロール',
    evadeRollLabel: '回避ロール',
    counterAttackLabel: '反撃フェイズ',
    damageTaken: '{n} ダメージ',
    evadedZero: '完全回避！0 ダメージ！',
    escapedSafe: '煙幕で安全に離脱！',
    koAlert: '💥 {name} がダウン！',
    coinsLooted: '+{n} コイン強奪',
    cardsLooted: '+{n} 枚獲得',
    continueBtn: '次へ進む',
    waitingOpponent: '相手の選択待ち…',
    natSixTag: 'クリティカル 6！',
    feedTitle: '対局ログ',
    victoryTitle: '優勝決定！',
    victorySub: 'Cyber Pantheon スターライト・トーナメント',
    winnerCrown: 'GRAND CHAMPION',
    rankCol: '順位',
    playerCol: 'プレイヤー',
    levelCol: '星Lv',
    coinsCol: 'コイン',
    duelsCol: '撃破',
    awardDuelKing: '決闘王',
    awardCoinTycoon: 'コイン富豪',
    awardCardMaster: '策士',
    awardBossSlayer: 'ボスハンター',
    playAgainBtn: 'もう一局！',
    returnLobbyBtn: 'ロビーへ戻る',
    rulesTitle: 'Pantheon Party ルール説明',
    rulesClose: 'パーティー開始！',
    rulesTabGoal: '勝利と昇格',
    rulesTabCombat: 'ダイス決闘',
    rulesTabBoard: '盤面とカード',
    rulesTabBoss: 'モンスター＆ボス',
    cloudTitle: 'クラウドセーブ (Google Drive)',
    cloudSub: '戦績と設定を Google Drive の専用領域へ安全に同期します。',
    cloudConnect: 'Google Drive に接続',
    cloudConnected: 'Google Drive 接続済み',
    cloudDisconnect: '切断',
    cloudUpload: 'アップロード',
    cloudDownload: 'ダウンロードして適用',
    cloudExport: 'JSON書き出し',
    cloudImport: 'JSON読み込み',
    cloudReset: '戦績リセット',
    cloudLastSync: '最終同期',
    cloudNever: '未同期',
    cloudClose: '閉じる',
    tileNames: {
      home: 'スターホーム',
      coins_plus: 'コイン獲得',
      coins_minus: 'コイン徴収',
      draw: 'カード補充',
      event: '星界イベント',
      warp: 'ワープゲート',
      trap: 'トラップ',
      mob: '野良モブ',
      duel: '強制決闘',
      heal: '回復の祠',
      shop: 'ショップ',
    },
  },
};

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
