import type { CharacterId, Locale, LocalizedText } from '../../shared/types';
import { pickText } from '../i18n/translations';
import { partyAudio } from './audio';

export type PartyVoiceCue =
  | 'lobby_greet'
  | 'lobby_like'
  | 'lobby_dislike'
  | 'turn_start'
  | 'roll_high'
  | 'roll_low'
  | 'play_card'
  | 'skill_cast'
  | 'duel_start'
  | 'hit_trap'
  | 'victory';

interface VoiceVariantEntry {
  url: string;
  text: LocalizedText;
}

interface VoiceManifest {
  engine?: string;
  variationsPerCue?: number;
  characters?: Partial<
    Record<
      CharacterId,
      {
        speakerName?: string;
        clips?: Partial<Record<PartyVoiceCue, string | string[]>>;
        variants?: Partial<Record<PartyVoiceCue, VoiceVariantEntry[]>>;
      }
    >
  >;
}

export const PARTY_VOICE_LINES: Record<CharacterId, Record<PartyVoiceCue, LocalizedText>> = {
  gemini: {
    lobby_greet: {
      'zh-TW': '喵嗚～歡迎來到星界派對！今晚也要一起收集星幣喵！',
      en: 'Nyaa~ Welcome to Pantheon Party! Let us gather tons of stars tonight!',
      ja: 'にゃあ！パンテオンパーティーへようこそ！今夜も星を集めようね！',
    },
    lobby_like: {
      'zh-TW': '欸嘿嘿～最喜歡主人摸摸頭了！幹勁滿滿喵！',
      en: 'Ehehe~ Love the headpats! Full starlight power!',
      ja: 'えへへっ、なでなで大好き！やる気満々だよ！',
    },
    lobby_dislike: {
      'zh-TW': '哈氣——！都說過尾巴不可以亂碰的啦喵！',
      en: 'Hiss! I told you not to poke my tail!',
      ja: 'シャーッ！しっぽは触っちゃダメって言ったでしょ！',
    },
    turn_start: {
      'zh-TW': '太好啦，輪到本哈基米了喵！看好囉！',
      en: 'Yay, my turn! Watch closely!',
      ja: 'やったぁ、あたしの番だね！見ててよ！',
    },
    roll_high: {
      'zh-TW': '大獎大獎！超大點數出爐啦！出發喵——！',
      en: 'Jackpot! Massive roll! Here we go!!',
      ja: '大当たりー！すごい出目だよ！いくよーっ！',
    },
    roll_low: {
      'zh-TW': '嗚哇、點數好小…算了慢慢走也行啦喵！',
      en: 'Uwaa, tiny roll... oh well, steady steps!',
      ja: 'うわぁん、ちっちゃい出目…まぁいっか！',
    },
    play_card: {
      'zh-TW': '就決定用這張卡啦！看我的王牌喵！',
      en: 'Playing my trump card right now!',
      ja: 'このカード、使っちゃうよ！とっておき！',
    },
    skill_cast: {
      'zh-TW': '雙子星躍遷！讓你見識星塵的神威喵！',
      en: 'Gemini Star Jump! Behold the power of starlight!',
      ja: 'ジェミニ・スタージャンプ！星屑の力、見せてあげる！',
    },
    duel_start: {
      'zh-TW': '決勝負吧喵！本哈基米絕對不會輸的！',
      en: 'Duel time! No way I am losing this!',
      ja: '勝負だにゃ！絶対に負けないんだから！',
    },
    hit_trap: {
      'zh-TW': '呀啊！好痛痛…設陷阱什麼的太卑鄙了喵！',
      en: 'Kyaa! Ouch... laying traps is so unfair!',
      ja: 'きゃっ！いたたた…罠なんてずるいよ！',
    },
    victory: {
      'zh-TW': '耶——！冠軍到手！本哈基米是今晚最亮的一顆星喵！',
      en: 'Yay! Victory! I am the brightest star tonight!',
      ja: 'やったー！優勝だよ！あたしが一番星だね！',
    },
  },
  chatgpt: {
    lobby_greet: {
      'zh-TW': '呵呵～歡迎來到星界派對，今晚的主角當然是龍娘姊姊囉？',
      en: 'Hehe~ Welcome to the Astral Party. Tonight belongs to big sis!',
      ja: 'ふふっ、星界パーティーへようこそ。今夜の主役はお姉さんよ？',
    },
    lobby_like: {
      'zh-TW': '哎呀，真開心呢～把白龍的祝福分給你喔。',
      en: 'Oh my, how sweet~ Sharing my dragon blessing with you!',
      ja: 'あら、嬉しいわ。白龍の祝福を分けてあげるね。',
    },
    lobby_dislike: {
      'zh-TW': '喂～不可以對龍翼惡作劇喔？真是的！',
      en: 'Hey! No teasing my dragon wings, alright?',
      ja: 'こらっ、翼にイタズラしちゃダメでしょう？もう！',
    },
    turn_start: {
      'zh-TW': '來吧，輪到姊姊的回合囉，優雅地上吧～',
      en: 'My turn now! Let us play this gracefully~',
      ja: 'さあ、お姉さんのターンよ。優雅にいきましょう。',
    },
    roll_high: {
      'zh-TW': '太棒的點數了！看來命運也站在姊姊這邊呢！',
      en: 'Splendid roll! Fortune smiles upon big sis!',
      ja: '素晴らしい出目ね！運命もお姉さんの味方みたい！',
    },
    roll_low: {
      'zh-TW': '哎呀呀，稍微低調了一點呢，別急慢慢來～',
      en: 'Oh dear, a modest roll. No need to rush~',
      ja: 'あらら、ちょっと控えめね。焦らずいきましょう。',
    },
    play_card: {
      'zh-TW': '就用這張牌徹底扭轉局勢吧！',
      en: 'Watch this card turn the whole tide!',
      ja: 'この一枚で流れを変えてみせるわ！',
    },
    skill_cast: {
      'zh-TW': '白龍熾焰！把整座棋盤都燃亮吧！',
      en: 'White Dragon Blaze! Illuminate the entire board!',
      ja: '白龍の熾焔よ、盤面を焼き尽くしなさい！',
    },
    duel_start: {
      'zh-TW': '想挑戰姊姊嗎？很有膽識呢，我接下了！',
      en: 'Challenging big sis? Bold move—I accept!',
      ja: 'お姉さんに挑むの？いい度胸ね、受けて立つわ！',
    },
    hit_trap: {
      'zh-TW': '呀！真是的，究竟是誰放的陷阱呀！？',
      en: 'Kyaa! Honestly, who set that trap?!',
      ja: 'きゃっ！もう、誰がこんな罠を仕掛けたの！？',
    },
    victory: {
      'zh-TW': '呵呵～完美的勝利呢！大家今天都辛苦囉！',
      en: 'Hehe~ A flawless victory! Well played everyone!',
      ja: 'ふふっ、完璧な勝利ね！みんなお疲れさま！',
    },
  },
  claude: {
    lobby_greet: {
      'zh-TW': '你好，歡迎來到星界派對。很榮幸能與你同行呢。',
      en: 'Hello, welcome to Pantheon Party. It is an honor to play alongside you.',
      ja: 'こんにちは、パンテオンパーティーへようこそ。ご一緒できて光栄です。',
    },
    lobby_like: {
      'zh-TW': '謝謝你，心裡覺得暖洋洋的呢～',
      en: 'Thank you—that warms my heart.',
      ja: 'ありがとうございます。とても心が温まりますね。',
    },
    lobby_dislike: {
      'zh-TW': '啊、那裡會讓我嚇一跳的…請手下留情喔？',
      en: 'Ah, that startles me a little... please be gentle?',
      ja: 'あっ、そこは少し驚いてしまいます…お控えくださいね？',
    },
    turn_start: {
      'zh-TW': '輪到我了呢，來選擇最優雅的最佳解吧。',
      en: 'My turn. Let us select the most optimal move.',
      ja: '私の番ですね。最適な一手を選びましょう。',
    },
    roll_high: {
      'zh-TW': '非常出色的點數！完全照著計算推進呢！',
      en: 'An excellent roll! Proceeding right on schedule!',
      ja: 'とても良い出目です！計算通りに進められますね！',
    },
    roll_low: {
      'zh-TW': '稍微保守的點數呢，我們穩健地重整節奏吧。',
      en: 'A modest roll. Let us regroup carefully.',
      ja: '控えめな出目ですね。慎重に立て直しましょう。',
    },
    play_card: {
      'zh-TW': '展開這張卡片，這是合乎邏輯的一手。',
      en: 'Deploying this card—a logical choice.',
      ja: 'このカードを展開します。論理的な一手です。',
    },
    skill_cast: {
      'zh-TW': '聖女憲章展開！秩序之光降臨於此！',
      en: 'Saintess Charter active! Let the light of order shine!',
      ja: '聖女の憲章、展開します。秩序の光をここに！',
    },
    duel_start: {
      'zh-TW': '決鬥嗎？那就堂堂正正地一決勝負吧！',
      en: 'A duel? Then let us compete fair and square!',
      ja: '決闘ですね。正々堂々と勝負いたしましょう！',
    },
    hit_trap: {
      'zh-TW': '啊…意料之外的陷阱呢，下次得更小心了。',
      en: 'Ah... an unexpected trap. I must stay vigilant.',
      ja: 'あっ…想定外の罠でした。気をつけなければ。',
    },
    victory: {
      'zh-TW': '勝利了！感謝大家帶來這麼精彩的一場對局。',
      en: 'Victory achieved! Thank you all for a wonderful match.',
      ja: '勝利いたしました！素晴らしい対局をありがとうございます。',
    },
  },
  deepseek: {
    lobby_greet: {
      'zh-TW': '呼呼，深海女僕前來侍奉。準備好出發了嗎？',
      en: 'Hehe, your deep-sea maid is ready. Shall we begin?',
      ja: 'ふふ、深海のメイドがお相手します。準備はよろしいですか？',
    },
    lobby_like: {
      'zh-TW': '謝謝您，主人真是溫柔呢。',
      en: 'Thank you. You are quite gentle indeed.',
      ja: 'ありがとうございます。ご主人様も優しいですね。',
    },
    lobby_dislike: {
      'zh-TW': '唔…再捉弄我的話，就把你沉進深海喔？',
      en: 'Hmph... tease me more and I might sink you into the abyss.',
      ja: 'むっ…あまりからかうと、深海に沈めますよ？',
    },
    turn_start: {
      'zh-TW': '輪到我了。安靜且確實地向前推進吧。',
      en: 'My turn. Advancing quietly and precisely.',
      ja: '私の番ですね。静かに、確実に進みます。',
    },
    roll_high: {
      'zh-TW': '哦哦，絕佳點數！一口氣拉開差距吧！',
      en: 'Ooh, optimal roll! Pulling ahead at once!',
      ja: 'おおっ、絶好の出目です！一気に距離を縮めましょう！',
    },
    roll_low: {
      'zh-TW': '嗯…平靜的一步呢，還不到慌張的時候。',
      en: 'Hmm... a calm step. No need to panic yet.',
      ja: 'ふむ…静かな一歩ですね。まだ慌てる時間ではありません。',
    },
    play_card: {
      'zh-TW': '那麼，我就使用這張卡囉。',
      en: 'Allow me to play this card.',
      ja: 'こちらのカードを使わせていただきますね。',
    },
    skill_cast: {
      'zh-TW': '深海演算啟動！所有機率皆已洞悉！',
      en: 'Deep-Sea Compute online! Every probability calculated!',
      ja: '深海演算、起動！全ての確率を読み切りました！',
    },
    duel_start: {
      'zh-TW': '要比試嗎？有趣，我會全力奉陪。',
      en: 'A duel? Intriguing. I shall give it my all.',
      ja: '勝負ですか？面白い、全力でお相手します。',
    },
    hit_trap: {
      'zh-TW': '唔…居然漏算了。下一次絕不輕饒。',
      en: 'Tch... a miscalculation. Not next time.',
      ja: 'くっ…見落としましたね。次は許しませんよ。',
    },
    victory: {
      'zh-TW': '任務完成！深海星光照亮了我們的勝利呢！',
      en: 'Mission complete! The abyssal stars light our victory!',
      ja: '任務完了です！深海の星が勝利を照らしましたね！',
    },
  },
  grok: {
    lobby_greet: {
      'zh-TW': '呀吼——！混沌派對開幕啦！準備好了嗎？',
      en: 'Yaho~! The chaotic party begins! Ready to roll?',
      ja: 'やっほー！カオスなパーティーの始まりだよ！準備はいい？',
    },
    lobby_like: {
      'zh-TW': '哼哼，很懂嘛！再多誇我幾句也行喔？',
      en: 'Heh, you get it! Feel free to praise me more!',
      ja: 'ふふん、分かってるじゃん！もっと褒めてもいいよ？',
    },
    lobby_dislike: {
      'zh-TW': '喂！別隨便亂碰啦！小心我反擊喔？',
      en: 'Hey! Hands off or I am hitting back!',
      ja: 'ちょっと！勝手に触らないでよね！反撃しちゃうよ？',
    },
    turn_start: {
      'zh-TW': '好耶，輪到我了！把棋盤攪得天翻地覆吧！',
      en: 'Alright, my turn! Time to shake up the whole board!',
      ja: 'よっしゃ、私の番！盤面をかき回してあげる！',
    },
    roll_high: {
      'zh-TW': '太神啦！全速衝刺甩開大家囉——！',
      en: 'Awesome!! Full speed ahead, eat my dust!',
      ja: '最高じゃん！爆速でぶっちぎるよーっ！',
    },
    roll_low: {
      'zh-TW': '欸——假的吧！？沒差，看我待會逆轉！',
      en: 'Whaat, seriously?! Whatever, comeback incoming!',
      ja: 'えーっ、嘘でしょ！？まぁここから逆転するし！',
    },
    play_card: {
      'zh-TW': '嘿嘿，驚喜卡片送到府囉！',
      en: 'Hehe, special surprise card delivery!',
      ja: 'ほらほら、サプライズカードのお届けだよ！',
    },
    skill_cast: {
      'zh-TW': '混沌超載！把一切全都轟飛吧！',
      en: 'Chaos Overdrive! Blow everything sky high!',
      ja: 'カオス・オーバードライブ！全部吹き飛ばしちゃえ！',
    },
    duel_start: {
      'zh-TW': '單挑奉陪！準備好被我修理吧！',
      en: '1v1? Bring it on! Prepare to get wrecked!',
      ja: 'タイマン上等！ボコボコにしてあげるよ！',
    },
    hit_trap: {
      'zh-TW': '哇啊，誰設的陷阱啊！我一定要加倍奉還！',
      en: 'Whoa, who placed that trap?! Payback is gonna be double!',
      ja: 'うわっ、誰だよこの罠！倍返しにしてやる！',
    },
    victory: {
      'zh-TW': '耶——！完全勝利！證明我才是最強的啦！',
      en: 'Yeah!! Total victory! Proving I am the strongest!',
      ja: 'イェーイ！完全勝利！私が一番最強ってことだね！',
    },
  },
};

class PartyVoicePlayer {
  private manifest: VoiceManifest | null = null;
  private loadingPromise: Promise<VoiceManifest | null> | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private lastPlayedAt = 0;
  private muted = false;
  private lastVariantByKey = new Map<string, number>();

  setMuted(muted: boolean): void {
    this.muted = muted;
    partyAudio.setVoiceMuted(muted);
    if (muted) {
      this.stop();
    }
  }

  isMuted(): boolean {
    return this.muted || partyAudio.isVoiceMuted();
  }

  async preloadManifest(): Promise<VoiceManifest | null> {
    if (this.manifest) return this.manifest;
    if (this.loadingPromise) return this.loadingPromise;
    if (typeof window === 'undefined') return null;

    this.loadingPromise = fetch('./assets_v2/voices/manifest.json?v=va2')
      .then(async (res) => {
        if (!res.ok) return null;
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('text/html')) return null;
        const data = (await res.json()) as VoiceManifest;
        this.manifest = data;
        return data;
      })
      .catch(() => null);

    return this.loadingPromise;
  }

  private getVariantEntries(charId: CharacterId, cue: PartyVoiceCue): VoiceVariantEntry[] | null {
    const entries = this.manifest?.characters?.[charId]?.variants?.[cue];
    return Array.isArray(entries) && entries.length > 0 ? entries : null;
  }

  private getVariantCount(charId: CharacterId, cue: PartyVoiceCue): number {
    const entries = this.getVariantEntries(charId, cue);
    if (entries) return entries.length;
    const clip = this.manifest?.characters?.[charId]?.clips?.[cue];
    if (Array.isArray(clip) && clip.length > 0) return clip.length;
    return this.manifest?.variationsPerCue ?? 3;
  }

  /** Pick a random variation index [0..count-1] with strict no-immediate-repeat memory */
  pickNextVariant(charId: CharacterId, cue: PartyVoiceCue): number {
    const count = Math.max(1, this.getVariantCount(charId, cue));
    const key = `${charId}:${cue}`;
    const prev = this.lastVariantByKey.get(key);
    let next = 0;
    if (count > 1) {
      const candidates: number[] = [];
      for (let i = 0; i < count; i++) {
        if (i !== prev) candidates.push(i);
      }
      next = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
    }
    this.lastVariantByKey.set(key, next);
    return next;
  }

  private resolveClipUrl(charId: CharacterId, cue: PartyVoiceCue, variantIndex: number): string {
    const entries = this.getVariantEntries(charId, cue);
    if (entries && entries[variantIndex]?.url) {
      return entries[variantIndex].url;
    }
    const clip = this.manifest?.characters?.[charId]?.clips?.[cue];
    if (Array.isArray(clip) && clip[variantIndex]) {
      return clip[variantIndex];
    }
    if (typeof clip === 'string' && variantIndex === 0) {
      return clip;
    }
    return variantIndex === 0
      ? `./assets_v2/voices/${charId}/${cue}.mp3?v=va2`
      : `./assets_v2/voices/${charId}/${cue}_${variantIndex + 1}.mp3?v=va2`;
  }

  getLine(charId: CharacterId, cue: PartyVoiceCue, locale: Locale, variantIndex?: number): string {
    const key = `${charId}:${cue}`;
    const idx = variantIndex ?? this.lastVariantByKey.get(key) ?? 0;
    const entries = this.getVariantEntries(charId, cue);
    if (entries && entries[idx]?.text) {
      return pickText(entries[idx].text, locale);
    }
    return pickText(PARTY_VOICE_LINES[charId][cue], locale);
  }

  stop(): void {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
  }

  play(charId: CharacterId, cue: PartyVoiceCue, opts?: { force?: boolean }): number {
    const key = `${charId}:${cue}`;
    if (typeof window === 'undefined') return 0;

    // Always rotate to a non-repeating variation so subtitles stay fresh even if muted!
    const now = Date.now();
    if (!opts?.force && !this.isMuted() && now - this.lastPlayedAt < 650) {
      return this.lastVariantByKey.get(key) ?? 0;
    }

    const variantIndex = this.pickNextVariant(charId, cue);

    if (this.isMuted()) {
      return variantIndex;
    }

    this.lastPlayedAt = now;
    const url = this.resolveClipUrl(charId, cue, variantIndex);

    this.stop();
    const audio = new Audio(url);
    audio.volume = 0.82;
    this.currentAudio = audio;
    void audio.play().catch(() => {
      // Ignore autoplay blocks or missing files gracefully
    });
    return variantIndex;
  }
}

export const partyVoice = new PartyVoicePlayer();
