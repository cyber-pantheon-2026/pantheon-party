import React, { useState } from 'react';
import type { Locale } from '../../shared/types';
import { UI_STRINGS } from '../i18n/translations';

interface RulesModalProps {
  locale: Locale;
  onClose: () => void;
}

type RulesTab = 'goal' | 'combat' | 'board' | 'boss';

const RULES_CONTENT: Record<Locale, Record<RulesTab, { title: string; bullets: string[] }>> = {
  'zh-TW': {
    goal: {
      title: '★ 搶先升至 Lv.3 奪冠！',
      bullets: [
        '4 名選手（1P + 3 AI）在 56 格立體多層 3D「星光廣場」展開回合制派對競速！',
        '收集星幣並在經過或停留在任意「升星之家 (★ HOME)」時升星：Lv.0→1 需 15 幣、Lv.1→2 需 30 幣、Lv.2→3 需 50 幣。',
        '首位達成 Lv.3 的選手立即奪冠！若第 30 回合結束仍無人 Lv.3，則依「星級 → 星幣 → 決鬥勝場」決定冠軍。',
        '自由滑鼠拖曳平移／滾輪縮放 3D 攝影機，隨時按下空白鍵 (Space) 立刻置中回焦目前角色！',
      ],
    },
    combat: {
      title: '⚔️ 星引擎風格・骰子決鬥機制',
      bullets: [
        '經過或停留在存活對手格子時，會觸發 2D 漫畫感 Cut-In 演出，選擇「ATTACK! 開打」或「Let Go! 放過」。',
        '進攻方擲出 1d6 + ATK + 攻擊牌加值；防守方選擇「防禦」、「極限閃避」或「煙霧脫逃」！',
        '🛡️ 防禦 (Defend)：擲 1d6 + DEF + 防禦牌，受傷 = max(1, 攻 - 防)，穩定減傷。',
        '💨 閃避 (Evade)：擲 1d6 + EVA，若總值嚴格大於攻方則 0 傷害，失敗則吃滿全額攻擊！',
        '⚡ 若防守方存活且未逃脫，將自動發動反擊！將對手打至 0 HP 重傷倒地，可立刻掠奪其 50% 星幣！',
      ],
    },
    board: {
      title: '🎡 56 格 3D 立體棋盤・命運輪盤・塔羅占卜・禮物箱',
      bullets: [
        '外環星道、中層高架觀景台與中央聖殿高架橋組成 56 格立體棋盤，設有互動岔路自由選線。',
        '🎡 命運大輪盤格：轉動 10 格嘉年華輪盤，觸發頭獎 +25 幣、與第一名換位、召喚老黃、再擲一次等超展開！',
        '🔮 塔羅占卜格：翻開星界塔羅牌判定「大吉 / 中吉 / 大凶」，獲得強大祝福或爆笑詛咒！',
        '🎁 派對禮物箱格：拆開緞帶禮物箱，開出大量星幣、免費戰術卡或惡作劇漫畫炸彈！',
        '每回合擲骰前可使用 1 次角色主動技（SKILL）與出 1 張戰術行動牌。',
      ],
    },
    boss: {
      title: '👑 野怪巡邏與 BOSS「黑皮衣老黃」',
      bullets: [
        '第 6 回合起棋盤會出現巡邏野怪（巨型蟲蟲、算力暴走機），擊敗可賺取豐厚星幣與抽牌。',
        '第 10 回合起，終極 BOSS「黑皮衣老黃」降臨棋盤，每回合結束沿最短路徑追殺場上最富有的存活玩家！',
        '老黃擁有高血量與高攻擊，但也攜帶 28 星幣 + 2 張牌的超級懸賞；擊敗後 5 回合會以更強姿態捲土重來！',
      ],
    },
  },
  en: {
    goal: {
      title: '★ First to Reach Lv.3 Wins!',
      bullets: [
        '4 players (1P + 3 AI) race across the 56-tile multi-tier 3D Starlight Plaza tabletop!',
        'Collect Coins and pass or land on any Star Home (★ HOME) to Level Up: Lv.1 costs 15, Lv.2 costs 30, Lv.3 costs 50 Coins.',
        'Reaching Lv.3 wins immediately! If Turn 30 ends first, winners are ranked by Star Level → Coins → Duels Won.',
        'Drag to pan & scroll to zoom the 3D camera freely; press Spacebar anytime to smoothly recenter!',
      ],
    },
    combat: {
      title: '⚔️ Astral Party Style Dice Duels',
      bullets: [
        'Passing or landing on a live rival triggers a 2D Pop-Comic Cut-In: pick ATTACK! or Let Go!',
        'Attacker rolls 1d6 + ATK + optional ATK card. Defender chooses Defend, Evade, or Smoke Escape.',
        '🛡️ Defend: Roll 1d6 + DEF + optional DEF card. Damage = max(1, ATK − DEF).',
        '💨 Evade: Roll 1d6 + EVA. Strictly beat ATK for 0 damage — fail and take FULL ATK damage!',
        '⚡ Surviving defenders automatically counter-attack! KO’ing a rival steals 50% of their Coins immediately.',
      ],
    },
    board: {
      title: '🎡 56-Tile 3D Board, Roulette, Tarot & Gift Boxes',
      bullets: [
        'Outer astral ring, elevated overlook decks, and central overpass bridges form a 56-tile 3D arena with interactive forks.',
        '🎡 Fortune Roulette: Spin the 10-wedge carnival wheel for +25 Coin Jackpots, Leader Swaps, Boss Summons, Extra Turns & more!',
        '🔮 Fortunetelling Tarot: Flip an Astral Tarot card for GREAT LUCK (大吉), GOOD LUCK (中吉), or CURSED (大凶)!',
        '🎁 Party Gift Box: Pop open a ribbon box for bonus Coins, a free Tactical Card, or a hilarious cartoon Prank Bomb!',
        'Before rolling each turn, cast your active SKILL and play up to 1 action card from your fanned hand.',
      ],
    },
    boss: {
      title: '👑 Wandering Mobs & Boss Jensen',
      bullets: [
        'Starting Turn 6, wandering Mobs roam the board offering Coin & Card bounties when defeated.',
        'Starting Turn 10, Wandering Boss Jensen spawns and hunts the richest live player along the shortest path every round!',
        'Defeating Boss Jensen awards a huge 28 Coins + 2 Cards bounty (he respawns stronger 5 turns later!).',
      ],
    },
  },
  ja: {
    goal: {
      title: '★ 先に Lv.3 到達で優勝！',
      bullets: [
        '4人（1P + 3 AI）で56マスの多層3D「スターライト広場」を駆け巡るパーティーボードゲーム！',
        'コインを集めて「スターホーム (★ HOME)」を通過・停止すると昇格：Lv.1は15、Lv.2は30、Lv.3は50コイン。',
        '最初に Lv.3 に到達したプレイヤーが即優勝！30ターン終了時は星Lv→コイン→撃破数で順位決定。',
        'ドラッグで3Dカメラ移動・ホイールでズーム、Spaceキーでいつでも中央復帰できます！',
      ],
    },
    combat: {
      title: '⚔️ ダイス決闘（防御 vs 一発回避）',
      bullets: [
        '生存中のライバルを通過・停止するとポップコミック風カットインが発生！「ATTACK!」か「Let Go!」を選択！',
        '攻撃側は 1d6+ATK+攻撃カード。防御側は「防御」「一発回避」「煙幕離脱」を選択！',
        '🛡️ 防御：1d6+DEFでダメージ軽減（最低1ダメ）。',
        '💨 一発回避：1d6+EVAが攻撃値を上回れば0ダメージ、失敗すると全ダメージ！',
        '⚡ 防御側が生存すると自動反撃！相手をダウンさせると所持コインの50%を強奪！',
      ],
    },
    board: {
      title: '🎡 56マス3D盤面・運命ルーレット・タロット・ギフト箱',
      bullets: [
        '外周リング・高架デッキ・中央ブリッジからなる56マスの3D盤面で自由にルート分岐！',
        '🎡 運命ルーレット：10種のイベントが詰まった大車輪を回し、+25コイン大当たりや1位スワップ、追加ターンを狙おう！',
        '🔮 タロット占い：星界タロットをめくって「大吉 / 中吉 / 大凶」の運命を引き当てよう！',
        '🎁 パーティーギフト箱：コイン大放出、無料カード、または爆笑いたずら爆弾が飛び出す！',
        'サイコロを振る前に毎ターン SKILL や戦術カードを1枚使用可能。',
      ],
    },
    boss: {
      title: '👑 野良モブ＆ボス「革ジャン老黄」',
      bullets: [
        '6ターン目から野良モブが出現し、撃破でコインとカードを獲得可能。',
        '10ターン目からボス「革ジャン老黄」が盤面に降臨！毎ラウンド終了時に最も裕福なプレイヤーを最短距離で追跡！',
        '撃破すれば 28コイン＋カード2枚 の超豪華報酬（5ターン後に強化復活！）。',
      ],
    },
  },
};

export const RulesModal: React.FC<RulesModalProps> = ({ locale, onClose }) => {
  const t = UI_STRINGS[locale];
  const [tab, setTab] = useState<RulesTab>('goal');
  const content = RULES_CONTENT[locale][tab];

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="rules-modal">
      <div
        className="modal-card"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">📖 {t.rulesTitle}</h2>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            style={{ padding: '6px 12px' }}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="rules-tabs">
          {([
            ['goal', t.rulesTabGoal],
            ['combat', t.rulesTabCombat],
            ['board', t.rulesTabBoard],
            ['boss', t.rulesTabBoss],
          ] as Array<[RulesTab, string]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`pp-btn ${tab === key ? 'pp-btn-gold' : 'pp-btn-glass'}`}
              style={{ padding: '7px 14px', fontSize: 13 }}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="rules-body">
          <div style={{ fontSize: 16, fontWeight: 900, color: '#ffeaa7', marginBottom: 6 }}>
            {content.title}
          </div>
          <ul>
            {content.bullets.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="pp-btn pp-btn-gold"
            onClick={onClose}
            data-testid="rules-close-btn"
          >
            {t.rulesClose}
          </button>
        </div>
      </div>
    </div>
  );
};
