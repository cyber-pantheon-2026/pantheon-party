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
  multiplayerSub: string;
  soonBadge: string;
  multiplayerTooltip: string;
  // Multiplayer Room & Online HUD
  mpTitle: string;
  mpSubtitle: string;
  mpNicknameLabel: string;
  mpNicknamePlaceholder: string;
  mpCreateRoom: string;
  mpCreateRoomSub: string;
  mpCreateRoomPrivateSub: string;
  mpVisibilityLabel: string;
  mpPublicRoom: string;
  mpPrivateRoom: string;
  mpPublicRoomHint: string;
  mpPrivateRoomHint: string;
  mpToggleVisibilityTip: string;
  mpQuickMatch: string;
  mpQuickMatchSub: string;
  mpQmSearching: string;
  mpQmCancel: string;
  mpQmAutoCreatedToast: string;
  mpKickBtn: string;
  mpKickedToast: string;
  mpJoinRoom: string;
  mpRoomCodePlaceholder: string;
  mpJoinBtn: string;
  mpRoomCodeLabel: string;
  mpCopyCode: string;
  mpCopied: string;
  mpSeatLabel: string;
  mpHostBadge: string;
  mpGuestBadge: string;
  mpReadyBadge: string;
  mpWaitingBadge: string;
  mpAiAutoFill: string;
  mpAiAutoFillDesc: string;
  mpSwitchCharLabel: string;
  mpToggleReady: string;
  mpCancelReady: string;
  mpStartMatch: string;
  mpStartMatchHint: string;
  mpWaitingHost: string;
  mpLeaveRoom: string;
  mpConnecting: string;
  mpConnected: string;
  mpDisconnected: string;
  mpReconnecting: string;
  mpFallbackSolo: string;
  mpErrConnect: string;
  mpErrRoomNotFound: string;
  mpErrRoomFull: string;
  mpErrInvalidCode: string;
  mpErrGeneric: string;
  mpBecameHost: string;
  mpAiTakeover: string;
  mpOnlineBadge: string;
  mpClose: string;
  mpHumansCount: string;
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
  // Top bar (Astral Party 3D HUD)
  roundWord: string;
  winningConditionBtn: string;
  turnLabel: string;
  bossCountdown: string;
  bossActiveBanner: string;
  bossHunting: string;
  speedLabel: string;
  qualityFast: string;
  qualityBalanced: string;
  qualityUltra: string;
  recenterBtn: string;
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
  moveBtnMain: string;
  moveBtnSub: string;
  reviveBtnMain: string;
  skillPillLabel: string;
  playCardCounter: string;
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
  // Prompts & Cut-In
  levelUpTitle: string;
  levelUpDesc: string;
  levelUpAccept: string;
  levelUpSkip: string;
  duelPromptTitle: string;
  duelPromptDesc: string;
  duelAccept: string;
  duelSkip: string;
  cutInLetGo: string;
  cutInAttack: string;
  cutInTapSkip: string;
  // Roulette
  rouletteTitle: string;
  rouletteSub: string;
  rouletteSpinBtn: string;
  rouletteSpinning: string;
  rouletteContinue: string;
  rouletteAiSpinning: string;
  // Fortune Tarot & Gift Box
  fortuneTitle: string;
  fortuneGreatLuck: string;
  fortuneGoodLuck: string;
  fortuneCursed: string;
  fortuneRevealHint: string;
  giftBoxTitle: string;
  giftOpenHint: string;
  giftBombTag: string;
  giftCoinsTag: string;
  giftCardTag: string;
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
  feedShow: string;
  feedHide: string;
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
  // 2.0 Upgrade strings
  fxOn: string;
  fxOff: string;
  bgmLabel: string;
  fxLabel: string;
  voiceOn: string;
  voiceOff: string;
  voiceLabel: string;
  mobileHeroBtn: string;
  mobileSkinBtn: string;
  mobileRivalsBtn: string;
  mobileRulesBtn: string;
  mobileSoloBtn: string;
  mobileMultiBtn: string;
  saveProgressBtn: string;
  savedProgressToast: string;
  resumeSoloBtn: string;
  resumeSoloModalTitle: string;
  resumeSoloModalDesc: string;
  resumeSoloNewBtn: string;
  savedBadgeShort: string;
  confirmSaveExitTitle: string;
  confirmSaveExitDesc: string;
  confirmSaveExitYes: string;
  settingsTitle: string;
  closeBtn: string;
  confirmExitTitle: string;
  confirmExitDesc: string;
  confirmExitYes: string;
  confirmExitNo: string;
  aiModalBtn: string;
  aiModalTitle: string;
  aiModalSub: string;
  aiSlotLabel: string;
  aiRandomize: string;
  aiSaveClose: string;
  matchSettingsBtn: string;
  matchSettingsTitle: string;
  mapSelectLabel: string;
  mapStarlight: string;
  mapStarlightDesc: string;
  mapQuantum: string;
  mapQuantumDesc: string;
  bossToggleLabel: string;
  bossToggleOn: string;
  bossToggleOff: string;
  starCostMultLabel: string;
  skinShopBtn: string;
  skinShopTitle: string;
  skinWalletLabel: string;
  skinOwned: string;
  skinEquipped: string;
  skinEquipBtn: string;
  skinBuyBtn: string;
  skinNotEnough: string;
  skinTierDefault: string;
  skinTierEpic: string;
  skinTierLegendary: string;
  historyBtn: string;
  historyTitle: string;
  historyEmpty: string;
  profileTitle: string;
  profileRecentMatches: string;
  modeSolo: string;
  modeOnline: string;
  pausedTitle: string;
  pausedSub: string;
  resumeBtn: string;
  pauseHintHost: string;
  chatTitle: string;
  chatPlaceholder: string;
  chatSend: string;
  chatEmpty: string;
  miniRpsTitle: string;
  miniOoxxTitle: string;
  miniRock: string;
  miniPaper: string;
  miniScissors: string;
  miniWin: string;
  miniDraw: string;
  miniLose: string;
  miniAutoNext: string;
  // Tile names (all 14 tile types!)
  tileNames: Record<TileType, string>;
}

export const UI_STRINGS: Record<Locale, UiStrings> = {
  'zh-TW': {
    gameTitle: 'PANTHEON PARTY 3D',
    gameSubtitle: '星界萬神殿 3D 派對桌遊',
    brandTag: 'CYBER PANTHEON 製作委員會',
    soloStartCta: '單人開局（1P + 3 AI 滿房開戰）',
    soloStartSub: '立即進入 56 格 3D 星光廣場棋盤・搶先升上 Lv.3 奪冠！',
    multiplayerBtn: '多人連線',
    multiplayerSub: '1～4 人即時對戰・空位自動 AI 補滿',
    soonBadge: 'SOON',
    multiplayerTooltip: '1～4 人即時連線對戰，空席自動補滿 AI 對手！',
    mpTitle: '多人連線房間',
    mpSubtitle: '支援 1～4 位玩家即時同步，空席由 AI 自動補滿',
    mpNicknameLabel: '玩家暱稱',
    mpNicknamePlaceholder: '輸入你的暱稱',
    mpCreateRoom: '建立房間',
    mpCreateRoomSub: '開啟公開房並取得 5 碼房號',
    mpCreateRoomPrivateSub: '開啟私人房並取得 5 碼房號',
    mpVisibilityLabel: '房間公開設定',
    mpPublicRoom: '公開房',
    mpPrivateRoom: '私人房',
    mpPublicRoomHint: '允許快速配對玩家加入',
    mpPrivateRoomHint: '僅限透過 5 碼房號加入',
    mpToggleVisibilityTip: '點擊切換公開或私人狀態',
    mpQuickMatch: '快速配對',
    mpQuickMatchSub: '搜尋公開房或配對玩家，60 秒後自動開房',
    mpQmSearching: '正在配對中… 剩餘 {sec} 秒（{total} 秒後將自動建立公開房）',
    mpQmCancel: '取消配對',
    mpQmAutoCreatedToast: '已為您自動建立公開房',
    mpKickBtn: '踢出',
    mpKickedToast: '已被房主移出房間',
    mpJoinRoom: '輸入房號加入',
    mpRoomCodePlaceholder: '5 碼房號',
    mpJoinBtn: '加入',
    mpRoomCodeLabel: '房間代碼',
    mpCopyCode: '複製房號',
    mpCopied: '已複製！',
    mpSeatLabel: '席位 P{n}',
    mpHostBadge: '房主',
    mpGuestBadge: '房客',
    mpReadyBadge: '已準備',
    mpWaitingBadge: '未準備',
    mpAiAutoFill: 'AI 自動補位',
    mpAiAutoFillDesc: '開局時由 AI 角色自動補滿',
    mpSwitchCharLabel: '切換出戰角色',
    mpToggleReady: '準備就緒',
    mpCancelReady: '取消準備',
    mpStartMatch: '開始對局',
    mpStartMatchHint: '1～4 位玩家皆可開局，空位自動由 AI 補滿',
    mpWaitingHost: '等待房主開始對局…',
    mpLeaveRoom: '離開房間',
    mpConnecting: '連線中…',
    mpConnected: '已連線',
    mpDisconnected: '未連線',
    mpReconnecting: '重新連線中…',
    mpFallbackSolo: '改玩單人對戰',
    mpErrConnect: '無法連線至即時對戰伺服器，請稍後再試或改玩單人模式。',
    mpErrRoomNotFound: '找不到此房間代碼，請確認房號是否正確。',
    mpErrRoomFull: '此房間已滿，請嘗試快速配對或建立新房。',
    mpErrInvalidCode: '請輸入完整的 5 碼房間代碼。',
    mpErrGeneric: '連線發生異常，請重試。',
    mpBecameHost: '原房主已離線，你已接管成為新房主！',
    mpAiTakeover: '{name} 已斷線，AI 已自動接管操作！',
    mpOnlineBadge: '房號 {code}',
    mpClose: '關閉',
    mpHumansCount: '{n} / 4 位玩家',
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
    roundWord: 'Round',
    winningConditionBtn: '勝利條件',
    turnLabel: '第 {t} / {max} 回合',
    bossCountdown: '老黃降臨倒數 {n}T',
    bossActiveBanner: '⚠ 黑皮衣老黃已現身棋盤！',
    bossHunting: '追殺目標：{name}',
    speedLabel: '倍速',
    qualityFast: '順暢',
    qualityBalanced: '標準',
    qualityUltra: '極致',
    recenterBtn: '置中 (Space)',
    backToLobby: '大廳',
    confirmBackLobby: '確定要離開目前對局並返回大廳嗎？',
    youBadge: 'YOU',
    aiBadge: 'AI',
    koStatus: '重傷倒地',
    koRollNeed: '需骰 ≥ {n}',
    shieldLabel: '護盾',
    handCards: '手牌',
    skillReady: '就緒',
    skillCdShort: 'CD {n}',
    lvShort: 'Lv.',
    rollDiceBtn: '擲移動骰！',
    rollRecoveryBtn: '擲復活骰！',
    moveBtnMain: 'Move',
    moveBtnSub: 'GO GO GO',
    reviveBtnMain: 'REVIVE!',
    skillPillLabel: 'SKILL',
    playCardCounter: 'Play Card {used}/1',
    aiThinking: '【{name}】思考中…',
    movingSteps: '剩餘 {n} 步',
    useSkillBtn: '發動技能',
    skillUsed: '已使用',
    deckLabel: '牌庫',
    handTitle: '戰術手牌',
    emptyHand: '目前無手牌',
    playableBadge: 'PLAY',
    combatOnlyBadge: 'DUEL',
    cancelBtn: '取消',
    chooseTargetTitle: '選擇目標對手',
    chooseDiceTitle: '選擇指定步數 (1~6)',
    chooseGrokMode: '選擇毒舌反擊模式',
    grokDamageBtn: '直傷 -2 HP',
    grokSwapBtn: '強制換位',
    geminiDoubleBtn: '雙倍移動骰 (2d6) + 抽1牌',
    geminiFixedBtn: '指定步數 (1~6) + 抽1牌',
    chooseBranchHint: '岔路選擇！點擊 3D 發光路線箭頭決定前進方向',
    levelUpTitle: '升星之家！',
    levelUpDesc: '花費 {cost} 星幣升至 Lv.{next}？（升上 Lv.3 立即獲勝！）',
    levelUpAccept: '立即升星！(-{cost} 幣)',
    levelUpSkip: '先留著星幣',
    duelPromptTitle: '遭遇對手！',
    duelPromptDesc: '要向「{name}」發起骰子決鬥嗎？擊倒對手可掠奪 50% 星幣！',
    duelAccept: '開打！',
    duelSkip: '放過！',
    cutInLetGo: 'Let Go!',
    cutInAttack: 'ATTACK!',
    cutInTapSkip: '點擊跳過',
    rouletteTitle: '命運大輪盤！',
    rouletteSub: '10 種星界派對驚喜，轉動命運的齒輪！',
    rouletteSpinBtn: 'SPIN! 轉動輪盤！',
    rouletteSpinning: '命運轉動中…',
    rouletteContinue: '收下命運！',
    rouletteAiSpinning: '【{name}】正在轉動命運輪盤…',
    fortuneTitle: '星界塔羅占卜',
    fortuneGreatLuck: '大吉',
    fortuneGoodLuck: '中吉',
    fortuneCursed: '大凶',
    fortuneRevealHint: '點擊翻開塔羅牌',
    giftBoxTitle: '派對驚喜禮物箱！',
    giftOpenHint: '點擊拆開禮物箱！',
    giftBombTag: '惡作劇炸彈！',
    giftCoinsTag: '星幣大紅包！',
    giftCardTag: '免費戰術卡！',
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
    feedTitle: '戰報',
    feedShow: '展開戰報',
    feedHide: '收合',
    victoryTitle: '星界派對冠軍誕生！',
    victorySub: '感謝參與 Cyber Pantheon 3D 星光廣場錦標賽',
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
    rulesTitle: 'Pantheon Party 3D 勝利條件與玩法',
    rulesClose: '開始派對！',
    rulesTabGoal: '勝負與升星',
    rulesTabCombat: '骰子決鬥',
    rulesTabBoard: '56格棋盤與輪盤',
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
    fxOn: '音效開',
    fxOff: '靜音 FX',
    bgmLabel: '背景音樂',
    fxLabel: '戰鬥與介面音效',
    voiceOn: '角色語音 開',
    voiceOff: '角色語音 關',
    voiceLabel: '角色語音',
    mobileHeroBtn: '角色',
    mobileSkinBtn: '造型',
    mobileRivalsBtn: '對手',
    mobileRulesBtn: '規則',
    mobileSoloBtn: '單人開局',
    mobileMultiBtn: '多人連線',
    saveProgressBtn: '儲存進度',
    savedProgressToast: '已儲存對局進度 ✓',
    resumeSoloBtn: '繼續進度',
    resumeSoloModalTitle: '發現單人對局存檔',
    resumeSoloModalDesc: '要從上次中斷的進度繼續，還是開啟全新對局？',
    resumeSoloNewBtn: '開啟全新對局',
    savedBadgeShort: '有存檔',
    confirmSaveExitTitle: '儲存並返回大廳？',
    confirmSaveExitDesc: '目前單人對局進度將自動儲存，隨時可從大廳繼續對戰！',
    confirmSaveExitYes: '儲存並離開',
    settingsTitle: '遊戲設定',
    closeBtn: '關閉',
    confirmExitTitle: '確定返回大廳？',
    confirmExitDesc: '目前對局進度將不會保留，確定要離開嗎？',
    confirmExitYes: '確定離開',
    confirmExitNo: '繼續對局',
    aiModalBtn: 'AI 對手',
    aiModalTitle: '自訂 3 位 AI 對手',
    aiModalSub: '自由挑選本局對戰的 AI 少女陣容。',
    aiSlotLabel: '對手 P{n}',
    aiRandomize: '隨機陣容',
    aiSaveClose: '確認陣容',
    matchSettingsBtn: '對局規則',
    matchSettingsTitle: '自訂對局與地圖規則',
    mapSelectLabel: '選擇 3D 棋盤地圖',
    mapStarlight: '星穹神殿',
    mapStarlightDesc: '三層懸浮星殿與星軌天橋',
    mapQuantum: '量子電腦實驗室',
    mapQuantumDesc: '超導伺服器機櫃、光纖電纜與量子核心',
    bossToggleLabel: '召喚黑皮衣老黃 BOSS',
    bossToggleOn: '開啟（第 10 回合降臨）',
    bossToggleOff: '關閉（純粹玩家對決）',
    starCostMultLabel: '升星費用倍率',
    skinShopBtn: '造型商店',
    skinShopTitle: '星幣造型典藏館',
    skinWalletLabel: '持有星幣',
    skinOwned: '已擁有',
    skinEquipped: '裝備中',
    skinEquipBtn: '裝備造型',
    skinBuyBtn: '購買',
    skinNotEnough: '星幣不足',
    skinTierDefault: '原典',
    skinTierEpic: '星殿典藏',
    skinTierLegendary: '神話傳說',
    historyBtn: '戰績紀錄',
    historyTitle: '個人檔案與對戰紀錄',
    historyEmpty: '尚無對戰紀錄，完成一場對局即可保存至本機與雲端！',
    profileTitle: '選手檔案',
    profileRecentMatches: '近期對戰紀錄',
    modeSolo: '單人',
    modeOnline: '連線',
    pausedTitle: '對局已暫停',
    pausedSub: '由房主暫停對局（房主可按 P 繼續）',
    resumeBtn: '繼續對局',
    pauseHintHost: '按 P 暫停',
    chatTitle: '聊天室',
    chatPlaceholder: '輸入訊息...',
    chatSend: '發送',
    chatEmpty: '尚無訊息，跟大家打聲招呼吧！',
    miniRpsTitle: '星穹猜拳對決',
    miniOoxxTitle: '量子井字棋挑戰',
    miniRock: '石頭',
    miniPaper: '布',
    miniScissors: '剪刀',
    miniWin: '勝利！',
    miniDraw: '平手！',
    miniLose: '惜敗！',
    miniAutoNext: '即將自動繼續…',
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
      roulette: '命運大輪盤',
      fortune: '塔羅占卜',
      gift: '派對禮物箱',
    },
  },
  en: {
    gameTitle: 'PANTHEON PARTY 3D',
    gameSubtitle: 'Astral Anime 3D Party Board Game',
    brandTag: 'CYBER PANTHEON PRODUCTION COMMITTEE',
    soloStartCta: 'Solo Match (1P + 3 AI Full Table)',
    soloStartSub: 'Dive into the 56-tile 3D Starlight Plaza — first to Lv.3 wins!',
    multiplayerBtn: 'Multiplayer',
    multiplayerSub: '1–4 Players Live · Empty Seats Auto-Fill AI',
    soonBadge: 'SOON',
    multiplayerTooltip: 'Play live with 1–4 humans; empty seats automatically fill with AI rivals!',
    mpTitle: 'Online Multiplayer Room',
    mpSubtitle: 'Real-time 1–4 player sync with automatic AI seat fill',
    mpNicknameLabel: 'Player Nickname',
    mpNicknamePlaceholder: 'Enter your nickname',
    mpCreateRoom: 'Create Room',
    mpCreateRoomSub: 'Open a public room with a 5-char code',
    mpCreateRoomPrivateSub: 'Open a private room with a 5-char code',
    mpVisibilityLabel: 'Room Visibility',
    mpPublicRoom: 'Public Room',
    mpPrivateRoom: 'Private Room',
    mpPublicRoomHint: 'Open to Quick Match players',
    mpPrivateRoomHint: 'Join by 5-character code only',
    mpToggleVisibilityTip: 'Click to switch between Public and Private',
    mpQuickMatch: 'Quick Match',
    mpQuickMatchSub: 'Find a match or auto-open a public room after 60s',
    mpQmSearching: 'Searching for a match… {sec}s remaining (auto-creating a public room after {total}s)',
    mpQmCancel: 'Cancel',
    mpQmAutoCreatedToast: 'Automatically created a public room for you.',
    mpKickBtn: 'Kick',
    mpKickedToast: 'You were removed from the room by the host.',
    mpJoinRoom: 'Join by Room Code',
    mpRoomCodePlaceholder: '5-CHAR CODE',
    mpJoinBtn: 'Join',
    mpRoomCodeLabel: 'Room Code',
    mpCopyCode: 'Copy Code',
    mpCopied: 'Copied!',
    mpSeatLabel: 'Seat P{n}',
    mpHostBadge: 'Host',
    mpGuestBadge: 'Guest',
    mpReadyBadge: 'Ready',
    mpWaitingBadge: 'Not Ready',
    mpAiAutoFill: 'AI Auto-Fill',
    mpAiAutoFillDesc: 'Fills automatically with an AI rival on start',
    mpSwitchCharLabel: 'Switch Champion',
    mpToggleReady: 'Ready Up',
    mpCancelReady: 'Cancel Ready',
    mpStartMatch: 'Start Match',
    mpStartMatchHint: 'Start anytime with 1–4 humans; empty seats fill with AI',
    mpWaitingHost: 'Waiting for Host to start…',
    mpLeaveRoom: 'Leave Room',
    mpConnecting: 'Connecting…',
    mpConnected: 'Connected',
    mpDisconnected: 'Offline',
    mpReconnecting: 'Reconnecting…',
    mpFallbackSolo: 'Return to Solo + AI',
    mpErrConnect: 'Could not reach the multiplayer server. Retry or play Solo + AI.',
    mpErrRoomNotFound: 'Room code not found. Double-check the 5-character code.',
    mpErrRoomFull: 'This room is already full. Try Quick Match or Create Room.',
    mpErrInvalidCode: 'Please enter a valid 5-character room code.',
    mpErrGeneric: 'Connection error occurred. Please try again.',
    mpBecameHost: 'Previous Host left — you are now the Room Host!',
    mpAiTakeover: '{name} disconnected — AI took over seamlessly!',
    mpOnlineBadge: 'Room {code}',
    mpClose: 'Close',
    mpHumansCount: '{n} / 4 Players',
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
    roundWord: 'Round',
    winningConditionBtn: 'Winning Condition',
    turnLabel: 'Turn {t} / {max}',
    bossCountdown: 'Boss Jensen in {n}T',
    bossActiveBanner: '⚠ BOSS JENSEN IS ON THE BOARD!',
    bossHunting: 'Hunting: {name}',
    speedLabel: 'Speed',
    qualityFast: 'Smooth',
    qualityBalanced: 'Std',
    qualityUltra: 'Ultra',
    recenterBtn: 'Recenter (Space)',
    backToLobby: 'Lobby',
    confirmBackLobby: 'Leave the current match and return to lobby?',
    youBadge: 'YOU',
    aiBadge: 'AI',
    koStatus: 'KO’d',
    koRollNeed: 'Need ≥ {n}',
    shieldLabel: 'Shield',
    handCards: 'Cards',
    skillReady: 'READY',
    skillCdShort: 'CD {n}',
    lvShort: 'Lv.',
    rollDiceBtn: 'Roll Move!',
    rollRecoveryBtn: 'Roll Recovery!',
    moveBtnMain: 'Move',
    moveBtnSub: 'GO GO GO',
    reviveBtnMain: 'REVIVE!',
    skillPillLabel: 'SKILL',
    playCardCounter: 'Play Card {used}/1',
    aiThinking: '【{name}】Thinking…',
    movingSteps: '{n} steps left',
    useSkillBtn: 'Cast Skill',
    skillUsed: 'Used',
    deckLabel: 'Deck',
    handTitle: 'Tactical Hand',
    emptyHand: 'No cards in hand',
    playableBadge: 'PLAY',
    combatOnlyBadge: 'DUEL',
    cancelBtn: 'Cancel',
    chooseTargetTitle: 'Pick a Target Rival',
    chooseDiceTitle: 'Choose Exact Steps (1–6)',
    chooseGrokMode: 'Choose Grok Skill Mode',
    grokDamageBtn: 'Direct -2 HP',
    grokSwapBtn: 'Force Swap',
    geminiDoubleBtn: '2d6 Dash + Draw 1',
    geminiFixedBtn: 'Exact 1–6 + Draw 1',
    chooseBranchHint: 'Fork Ahead! Click a glowing 3D route arrow to choose your path.',
    levelUpTitle: 'Starlight Home!',
    levelUpDesc: 'Spend {cost} Coins to reach Lv.{next}? (Lv.3 wins immediately!)',
    levelUpAccept: 'Level Up! (-{cost})',
    levelUpSkip: 'Save Coins',
    duelPromptTitle: 'Rival Encounter!',
    duelPromptDesc: 'Challenge {name} to a Dice Duel? KO steals 50% of their Coins!',
    duelAccept: 'ATTACK!',
    duelSkip: 'Let Go!',
    cutInLetGo: 'Let Go!',
    cutInAttack: 'ATTACK!',
    cutInTapSkip: 'Tap to skip',
    rouletteTitle: 'Fortune Roulette!',
    rouletteSub: '10 wild party outcomes — spin the carnival wheel!',
    rouletteSpinBtn: 'SPIN THE WHEEL!',
    rouletteSpinning: 'Spinning Fate…',
    rouletteContinue: 'Claim Fate!',
    rouletteAiSpinning: '【{name}】Spinning Roulette…',
    fortuneTitle: 'Astral Fortunetelling',
    fortuneGreatLuck: 'GREAT LUCK',
    fortuneGoodLuck: 'GOOD LUCK',
    fortuneCursed: 'CURSED!',
    fortuneRevealHint: 'Tap to flip the Tarot card',
    giftBoxTitle: 'Party Gift Box!',
    giftOpenHint: 'Tap to pop open!',
    giftBombTag: 'PRANK BOMB!',
    giftCoinsTag: 'COIN JACKPOT!',
    giftCardTag: 'FREE TACTICAL CARD!',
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
    feedTitle: 'Feed',
    feedShow: 'Feed',
    feedHide: 'Hide',
    victoryTitle: 'Champion Crowned!',
    victorySub: 'Cyber Pantheon 3D Starlight Plaza Tournament',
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
    rulesTitle: 'Pantheon Party 3D — Winning Condition & Rules',
    rulesClose: 'Let’s Play!',
    rulesTabGoal: 'Win & Stars',
    rulesTabCombat: 'Dice Duels',
    rulesTabBoard: '56-Tile & Roulette',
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
    fxOn: 'FX On',
    fxOff: 'Mute FX',
    bgmLabel: 'Background Music',
    fxLabel: 'Sound Effects (FX)',
    voiceOn: 'Voice On',
    voiceOff: 'Voice Off',
    voiceLabel: 'Character Voice',
    mobileHeroBtn: 'Hero',
    mobileSkinBtn: 'Skins',
    mobileRivalsBtn: 'Rivals',
    mobileRulesBtn: 'Rules',
    mobileSoloBtn: 'Solo Play',
    mobileMultiBtn: 'Multiplayer',
    saveProgressBtn: 'Save Progress',
    savedProgressToast: 'Match progress saved ✓',
    resumeSoloBtn: 'Resume Match',
    resumeSoloModalTitle: 'Saved Solo Match Found',
    resumeSoloModalDesc: 'Continue from your last saved turn or start a fresh Solo match?',
    resumeSoloNewBtn: 'Start New Match',
    savedBadgeShort: 'Saved',
    confirmSaveExitTitle: 'Save & Return to Lobby?',
    confirmSaveExitDesc: 'Your current Solo match progress will be auto-saved so you can resume anytime!',
    confirmSaveExitYes: 'Save & Exit',
    settingsTitle: 'Game Settings',
    closeBtn: 'Close',
    confirmExitTitle: 'Return to Lobby?',
    confirmExitDesc: 'Current match progress will be lost. Leave this match?',
    confirmExitYes: 'Leave Match',
    confirmExitNo: 'Stay',
    aiModalBtn: 'AI Rivals',
    aiModalTitle: 'Customize 3 AI Opponents',
    aiModalSub: 'Choose which AI idols will join your Solo match.',
    aiSlotLabel: 'Rival P{n}',
    aiRandomize: 'Randomize',
    aiSaveClose: 'Confirm Lineup',
    matchSettingsBtn: 'Match Rules',
    matchSettingsTitle: 'Map & Match Rules',
    mapSelectLabel: 'Select 3D Board Map',
    mapStarlight: 'Starlight Temple',
    mapStarlightDesc: 'Three-tier celestial temple & sky bridges',
    mapQuantum: 'Quantum Computer Lab',
    mapQuantumDesc: 'Server racks, glowing fiber cables & quantum core',
    bossToggleLabel: 'Summon Boss Jensen Huang',
    bossToggleOn: 'Enabled (Arrives Turn 10)',
    bossToggleOff: 'Disabled (Pure PvP / AI)',
    starCostMultLabel: 'Star-Up Cost Multiplier',
    skinShopBtn: 'Skin Shop',
    skinShopTitle: 'Star Coin Skin Boutique',
    skinWalletLabel: 'Star Coins',
    skinOwned: 'Owned',
    skinEquipped: 'Equipped',
    skinEquipBtn: 'Equip',
    skinBuyBtn: 'Buy',
    skinNotEnough: 'Insufficient Coins',
    skinTierDefault: 'Classic',
    skinTierEpic: 'Temple Vault',
    skinTierLegendary: 'Mythic',
    historyBtn: 'Match History',
    historyTitle: 'Profile & Match History',
    historyEmpty: 'No match records yet. Finish a match to save locally & to Google Drive!',
    profileTitle: 'Player Profile',
    profileRecentMatches: 'Recent Matches',
    modeSolo: 'Solo',
    modeOnline: 'Online',
    pausedTitle: 'Match Paused',
    pausedSub: 'Paused by Host (Host can press P to resume)',
    resumeBtn: 'Resume Match',
    pauseHintHost: 'P: Pause',
    chatTitle: 'Room Chat',
    chatPlaceholder: 'Type a message...',
    chatSend: 'Send',
    chatEmpty: 'No messages yet. Say hello!',
    miniRpsTitle: 'Astral Rock-Paper-Scissors',
    miniOoxxTitle: 'Quantum Tic-Tac-Toe',
    miniRock: 'Rock',
    miniPaper: 'Paper',
    miniScissors: 'Scissors',
    miniWin: 'Victory!',
    miniDraw: 'Draw!',
    miniLose: 'Defeat!',
    miniAutoNext: 'Continuing automatically...',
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
      roulette: 'Fortune Roulette',
      fortune: 'Fortunetelling',
      gift: 'Party Gift Box',
    },
  },
  ja: {
    gameTitle: 'PANTHEON PARTY 3D',
    gameSubtitle: '星界パンテオン 3Dパーティーボード',
    brandTag: 'CYBER PANTHEON 製作委員会',
    soloStartCta: 'ソロ対局（1P + 3 AI 満席スタート）',
    soloStartSub: '56マスの3Dスターライト広場へ・先に Lv.3 到達で優勝！',
    multiplayerBtn: 'マルチ対戦',
    multiplayerSub: '1〜4人リアルタイム対戦・空席はAI自動補充',
    soonBadge: 'SOON',
    multiplayerTooltip: '1〜4人でリアルタイム対戦！空席はAIが自動で補充します。',
    mpTitle: 'オンライン対戦ルーム',
    mpSubtitle: '1〜4人でリアルタイム同期・空席はAIが自動補充',
    mpNicknameLabel: 'プレイヤー名',
    mpNicknamePlaceholder: 'ニックネームを入力',
    mpCreateRoom: 'ルーム作成',
    mpCreateRoomSub: '5桁のルームコードを発行して公開',
    mpCreateRoomPrivateSub: '5桁のルームコードで非公開ルームを作成',
    mpVisibilityLabel: 'ルーム公開設定',
    mpPublicRoom: '公開ルーム',
    mpPrivateRoom: '非公開ルーム',
    mpPublicRoomHint: 'クイックマッチからの参加を許可',
    mpPrivateRoomHint: '5桁のルームコードでのみ参加可能',
    mpToggleVisibilityTip: 'クリックで公開・非公開を切り替え',
    mpQuickMatch: 'クイックマッチ',
    mpQuickMatchSub: '公開ルームを検索し、60秒後に公開ルームを自動作成',
    mpQmSearching: 'マッチング検索中… 残り {sec} 秒（{total} 秒後に公開ルームを自動作成します）',
    mpQmCancel: 'キャンセル',
    mpQmAutoCreatedToast: '公開ルームを自動作成しました。',
    mpKickBtn: 'キック',
    mpKickedToast: 'ホストによってルームから退出させられました。',
    mpJoinRoom: 'ルームコードで参加',
    mpRoomCodePlaceholder: '5桁コード',
    mpJoinBtn: '参加',
    mpRoomCodeLabel: 'ルームコード',
    mpCopyCode: 'コピー',
    mpCopied: 'コピー済み！',
    mpSeatLabel: '席 P{n}',
    mpHostBadge: 'ホスト',
    mpGuestBadge: 'ゲスト',
    mpReadyBadge: '準備完了',
    mpWaitingBadge: '準備中',
    mpAiAutoFill: 'AI自動補充',
    mpAiAutoFillDesc: '開始時にAIライバルが自動で着席',
    mpSwitchCharLabel: 'キャラクター切替',
    mpToggleReady: '準備完了にする',
    mpCancelReady: '準備を解除',
    mpStartMatch: '対局開始',
    mpStartMatchHint: '1〜4人いつでも開始可能・空席はAIが自動補充',
    mpWaitingHost: 'ホストの開始を待っています…',
    mpLeaveRoom: '退室する',
    mpConnecting: '接続中…',
    mpConnected: '接続済み',
    mpDisconnected: '未接続',
    mpReconnecting: '再接続中…',
    mpFallbackSolo: 'ソロ対戦へ戻る',
    mpErrConnect: '対戦サーバーに接続できませんでした。再試行するかソロ対戦をご利用ください。',
    mpErrRoomNotFound: 'ルームが見つかりません。5桁のコードをご確認ください。',
    mpErrRoomFull: 'このルームは満席です。クイックマッチか新規作成をお試しください。',
    mpErrInvalidCode: '5桁のルームコードを入力してください。',
    mpErrGeneric: '通信エラーが発生しました。もう一度お試しください。',
    mpBecameHost: '前のホストが離脱したため、あなたがホストになりました！',
    mpAiTakeover: '{name} が切断したため、AIが操作を引き継ぎました！',
    mpOnlineBadge: 'ルーム {code}',
    mpClose: '閉じる',
    mpHumansCount: '{n} / 4 人',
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
    roundWord: 'Round',
    winningConditionBtn: '勝利条件',
    turnLabel: 'ターン {t} / {max}',
    bossCountdown: 'ボス老黄まで {n}T',
    bossActiveBanner: '⚠ ボス「革ジャン老黄」降臨中！',
    bossHunting: '標的：{name}',
    speedLabel: '速度',
    qualityFast: '快適',
    qualityBalanced: '標準',
    qualityUltra: '最高',
    recenterBtn: '中央復帰 (Space)',
    backToLobby: 'ロビー',
    confirmBackLobby: '現在の対局を終了してロビーに戻りますか？',
    youBadge: 'YOU',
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
    moveBtnMain: 'Move',
    moveBtnSub: 'GO GO GO',
    reviveBtnMain: 'REVIVE!',
    skillPillLabel: 'SKILL',
    playCardCounter: 'Play Card {used}/1',
    aiThinking: '【{name}】思考中…',
    movingSteps: '残り {n} マス',
    useSkillBtn: 'スキル発動',
    skillUsed: '使用済み',
    deckLabel: '山札',
    handTitle: 'タクティカル手札',
    emptyHand: '手札がありません',
    playableBadge: 'PLAY',
    combatOnlyBadge: 'DUEL',
    cancelBtn: 'キャンセル',
    chooseTargetTitle: 'ターゲットを選択',
    chooseDiceTitle: '出目を指定 (1〜6)',
    chooseGrokMode: 'スキルモードを選択',
    grokDamageBtn: '直接 2ダメージ',
    grokSwapBtn: '位置スワップ',
    geminiDoubleBtn: '2d6移動 + 1ドロー',
    geminiFixedBtn: '出目指定(1〜6) + 1ドロー',
    chooseBranchHint: '分岐点！光っている3D進路矢印をクリックして選択',
    levelUpTitle: 'スター・ホーム！',
    levelUpDesc: '{cost} コインを消費して Lv.{next} へ昇格しますか？（Lv.3で即勝利！）',
    levelUpAccept: '昇格する！(-{cost})',
    levelUpSkip: '温存する',
    duelPromptTitle: 'ライバル遭遇！',
    duelPromptDesc: '「{name}」にダイス決闘を挑みますか？撃破でコイン50%強奪！',
    duelAccept: '攻撃！',
    duelSkip: '見逃す！',
    cutInLetGo: 'Let Go!',
    cutInAttack: 'ATTACK!',
    cutInTapSkip: 'クリックでスキップ',
    rouletteTitle: '運命の大ルーレット！',
    rouletteSub: '10種のパーティーイベント・運命の輪を回せ！',
    rouletteSpinBtn: 'SPIN! ルーレット回転！',
    rouletteSpinning: '運命が回る…',
    rouletteContinue: '運命を受け取る！',
    rouletteAiSpinning: '【{name}】ルーレット回転中…',
    fortuneTitle: '星界タロット占い',
    fortuneGreatLuck: '大吉',
    fortuneGoodLuck: '中吉',
    fortuneCursed: '大凶',
    fortuneRevealHint: 'タップしてタロットをめくる',
    giftBoxTitle: 'パーティーギフト箱！',
    giftOpenHint: 'タップして開封！',
    giftBombTag: 'いたずら爆弾！',
    giftCoinsTag: 'コイン大放出！',
    giftCardTag: '無料タクティカルカード！',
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
    feedTitle: 'ログ',
    feedShow: 'ログ',
    feedHide: '隠す',
    victoryTitle: '優勝決定！',
    victorySub: 'Cyber Pantheon 3D スターライト・トーナメント',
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
    rulesTitle: 'Pantheon Party 3D 勝利条件＆ルール',
    rulesClose: 'パーティー開始！',
    rulesTabGoal: '勝利と昇格',
    rulesTabCombat: 'ダイス決闘',
    rulesTabBoard: '56マス＆ルーレット',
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
    fxOn: '効果音ON',
    fxOff: '効果音OFF',
    bgmLabel: 'BGM',
    fxLabel: '効果音 (FX)',
    voiceOn: 'ボイス ON',
    voiceOff: 'ボイス OFF',
    voiceLabel: 'キャラボイス',
    mobileHeroBtn: 'キャラ',
    mobileSkinBtn: '衣装',
    mobileRivalsBtn: '対戦相手',
    mobileRulesBtn: 'ルール',
    mobileSoloBtn: 'ソロ開局',
    mobileMultiBtn: 'マルチ対戦',
    saveProgressBtn: '進捗を保存',
    savedProgressToast: '対戦データを保存しました ✓',
    resumeSoloBtn: '続きから再開',
    resumeSoloModalTitle: '中断データがあります',
    resumeSoloModalDesc: '前回の続きから再開しますか？それとも新しく始めますか？',
    resumeSoloNewBtn: '新しく始める',
    savedBadgeShort: '保存あり',
    confirmSaveExitTitle: '保存してロビーに戻る？',
    confirmSaveExitDesc: '現在のソロ対戦データは自動保存され、いつでもロビーから再開できます！',
    confirmSaveExitYes: '保存して戻る',
    settingsTitle: 'ゲーム設定',
    closeBtn: '閉じる',
    confirmExitTitle: 'ロビーに戻りますか？',
    confirmExitDesc: '進行中の対戦データは失われます。終了しますか？',
    confirmExitYes: 'ロビーへ戻る',
    confirmExitNo: '続ける',
    aiModalBtn: 'AI対戦相手',
    aiModalTitle: 'AI対戦相手カスタマイズ',
    aiModalSub: 'ソロ対戦に登場する3人のAIメンバーを選択します。',
    aiSlotLabel: '相手 P{n}',
    aiRandomize: 'ランダム',
    aiSaveClose: '確定する',
    matchSettingsBtn: 'ルール設定',
    matchSettingsTitle: 'マップ＆対戦ルール設定',
    mapSelectLabel: '3Dボードマップ選択',
    mapStarlight: '星穹神殿',
    mapStarlightDesc: '三層構造の星殿とスカイブリッジ',
    mapQuantum: '量子コンピュータ研究所',
    mapQuantumDesc: 'サーバーラック、光ケーブル、量子コア',
    bossToggleLabel: '革ジャン黄CEOボス召喚',
    bossToggleOn: 'ON（10ターン目に降臨）',
    bossToggleOff: 'OFF（純粋対戦モード）',
    starCostMultLabel: 'レベルアップ費用倍率',
    skinShopBtn: 'スキンショップ',
    skinShopTitle: 'スターコイン・スキンショップ',
    skinWalletLabel: '所持スターコイン',
    skinOwned: '所持済み',
    skinEquipped: '装備中',
    skinEquipBtn: '装備する',
    skinBuyBtn: '購入',
    skinNotEnough: 'コイン不足',
    skinTierDefault: 'クラシック',
    skinTierEpic: '星殿秘蔵',
    skinTierLegendary: '神話級',
    historyBtn: '対戦履歴',
    historyTitle: 'プロフィール＆対戦履歴',
    historyEmpty: '対戦履歴がまだありません。試合を終えると自動保存されます！',
    profileTitle: 'プレイヤー情報',
    profileRecentMatches: '最近の対戦履歴',
    modeSolo: 'ソロ',
    modeOnline: 'オンライン',
    pausedTitle: '一時停止中',
    pausedSub: 'ホストが一時停止中（Pキーで再開）',
    resumeBtn: '再開する',
    pauseHintHost: 'P: 一時停止',
    chatTitle: 'チャット',
    chatPlaceholder: 'メッセージを入力...',
    chatSend: '送信',
    chatEmpty: 'メッセージはまだありません。',
    miniRpsTitle: '星穹じゃんけん対決',
    miniOoxxTitle: '量子○×ゲーム対決',
    miniRock: 'グー',
    miniPaper: 'パー',
    miniScissors: 'チョキ',
    miniWin: '勝利！',
    miniDraw: '引き分け！',
    miniLose: '敗北…',
    miniAutoNext: 'まもなく自動で進行します…',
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
      roulette: '運命ルーレット',
      fortune: 'タロット占い',
      gift: 'パーティーギフト',
    },
  },
};

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}
