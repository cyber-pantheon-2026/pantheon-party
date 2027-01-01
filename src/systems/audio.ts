/**
 * Pantheon Party — Hybrid Audio Engine
 * - Clean Web Audio API synthesized anime party SFX (zero external asset failures)
 * - Optional BGM loader (./bgm/lobby.mp3, ./bgm/board.mp3, ./bgm/boss.mp3) checked
 *   quietly via HEAD only after user gesture; falls back to gentle astral synth loop!
 */

export type BgmTrack = 'lobby' | 'board' | 'boss';

export type SfxName =
  | 'dice'
  | 'hop'
  | 'coin'
  | 'card'
  | 'skill'
  | 'clash'
  | 'attack'
  | 'damage'
  | 'evade'
  | 'ko'
  | 'levelup'
  | 'boss'
  | 'victory'
  | 'roulette_tick'
  | 'roulette_win'
  | 'event'
  | 'minigame_win'
  | 'minigame_lose'
  | 'chat'
  | 'pause'
  | 'countdown_tick'
  | 'click';

const BGM_URLS: Record<BgmTrack, string> = {
  lobby: './bgm/lobby.mp3',
  board: './bgm/board.mp3',
  boss: './bgm/boss.mp3',
};

class PartyAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private fxMuted = false;
  private voiceMuted = false;
  private currentTrack: BgmTrack | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private bgmAvailability: Partial<Record<BgmTrack, boolean>> = {};
  private pendingGestureUnlock = false;
  private gestureListenerBound = false;
  private synthTimer: number | null = null;
  private synthStep = 0;

  private ensureGestureListener(): void {
    if (this.gestureListenerBound || typeof window === 'undefined') return;
    this.gestureListenerBound = true;
    const onGesture = () => {
      if (this.pendingGestureUnlock && this.currentTrack && !this.muted) {
        this.pendingGestureUnlock = false;
        void this.playBgm(this.currentTrack);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.htmlAudio) {
      this.htmlAudio.muted = muted;
      if (muted) {
        this.htmlAudio.pause();
      } else {
        void this.htmlAudio.play().catch(() => {});
      }
    }
    if (muted) {
      this.stopSynthLoop();
    } else if (this.currentTrack && !this.htmlAudio) {
      void this.playBgm(this.currentTrack);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setFxMuted(muted: boolean): void {
    this.fxMuted = muted;
  }

  isFxMuted(): boolean {
    return this.fxMuted;
  }

  setVoiceMuted(muted: boolean): void {
    this.voiceMuted = muted;
  }

  isVoiceMuted(): boolean {
    return this.voiceMuted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
    this.pendingGestureUnlock = false;
    if (this.currentTrack && !this.muted) {
      void this.playBgm(this.currentTrack);
    }
  }

  async playBgm(track: BgmTrack): Promise<void> {
    this.ensureGestureListener();
    if (this.currentTrack === track && this.htmlAudio) {
      if (!this.muted && this.htmlAudio.paused) {
        try {
          await this.htmlAudio.play();
          this.pendingGestureUnlock = false;
        } catch {
          this.pendingGestureUnlock = true;
        }
      }
      return;
    }

    this.currentTrack = track;
    this.stopHtmlAudio();
    this.stopSynthLoop();

    if (this.muted || typeof window === 'undefined') return;

    // Check mp3 existence cleanly without noisy audio element errors
    let available = this.bgmAvailability[track];
    if (available === undefined) {
      try {
        const res = await fetch(BGM_URLS[track], { method: 'HEAD' });
        const ct = res.headers.get('content-type') || '';
        available = res.ok && !ct.includes('text/html');
      } catch {
        available = false;
      }
      this.bgmAvailability[track] = available;
    }

    if (this.currentTrack !== track || this.muted) return;

    if (available) {
      const audio = new Audio(BGM_URLS[track]);
      audio.loop = true;
      audio.volume = 0.36;
      audio.muted = this.muted;
      this.htmlAudio = audio;
      try {
        await audio.play();
        this.pendingGestureUnlock = false;
      } catch {
        // Browser autoplay policy blocked before first click; keep htmlAudio ready and wake on first gesture!
        this.pendingGestureUnlock = true;
      }
      return;
    }

    // Gentle synthesized music-box / astral party loop fallback when mp3 absent
    this.startSynthLoop(track);
  }

  stopBgm(): void {
    this.currentTrack = null;
    this.stopHtmlAudio();
    this.stopSynthLoop();
  }

  private stopHtmlAudio(): void {
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
        this.htmlAudio.src = '';
      } catch {
        // ignore
      }
      this.htmlAudio = null;
    }
  }

  private stopSynthLoop(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private startSynthLoop(track: BgmTrack): void {
    if (typeof window === 'undefined' || this.muted) return;
    this.stopSynthLoop();
    const sequences: Record<BgmTrack, number[]> = {
      lobby: [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 783.99],
      board: [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33],
      boss: [220.0, 261.63, 311.13, 293.66, 220.0, 329.63, 311.13, 246.94],
    };
    const tempo = track === 'boss' ? 280 : track === 'board' ? 380 : 480;
    const notes = sequences[track];
    this.synthStep = 0;

    this.synthTimer = window.setInterval(() => {
      if (this.muted) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const freq = notes[this.synthStep % notes.length];
      this.synthStep += 1;
      this.playTone(
        freq,
        track === 'boss' ? 'sawtooth' : 'triangle',
        0.16,
        track === 'boss' ? 0.022 : 0.018,
      );
    }, tempo);
  }

  playSfx(name: SfxName): void {
    if (this.fxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    switch (name) {
      case 'click':
        this.playToneAt(now, 740, 'triangle', 0.038, 0.065);
        this.playToneAt(now + 0.015, 1120, 'sine', 0.03, 0.04);
        break;
      case 'dice':
        for (let i = 0; i < 5; i++) {
          const t = now + i * 0.042;
          this.playToneAt(t, 360 + i * 110 + (i % 2) * 65, 'triangle', 0.045, 0.085);
          this.playNoiseBurst(t, 0.025, 1800, 0.05);
        }
        break;
      case 'hop':
        this.playSweep(now, 440, 720, 'sine', 0.08, 0.085);
        break;
      case 'coin':
        this.playToneAt(now, 987.77, 'sine', 0.075, 0.1);
        this.playToneAt(now + 0.065, 1318.51, 'sine', 0.16, 0.11);
        this.playToneAt(now + 0.11, 1975.53, 'triangle', 0.12, 0.05);
        break;
      case 'card':
        this.playNoiseBurst(now, 0.06, 2600, 0.065);
        this.playSweep(now, 340, 860, 'triangle', 0.085, 0.075);
        break;
      case 'skill':
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.05, f, 'triangle', 0.16, 0.085);
        });
        break;
      case 'attack':
        this.playNoiseBurst(now, 0.09, 2200, 0.09);
        this.playSweep(now, 880, 180, 'sawtooth', 0.14, 0.1);
        this.playToneAt(now + 0.05, 220, 'square', 0.09, 0.07);
        break;
      case 'damage':
        this.playNoiseBurst(now, 0.12, 650, 0.12);
        this.playSweep(now, 210, 65, 'sawtooth', 0.2, 0.13);
        break;
      case 'clash':
        this.playNoiseBurst(now, 0.1, 1500, 0.09);
        this.playSweep(now, 300, 95, 'sawtooth', 0.18, 0.12);
        this.playToneAt(now + 0.035, 165, 'square', 0.12, 0.085);
        break;
      case 'evade':
        this.playSweep(now, 520, 1280, 'sine', 0.15, 0.095);
        break;
      case 'ko':
        this.playNoiseBurst(now, 0.18, 700, 0.11);
        this.playSweep(now, 380, 70, 'sawtooth', 0.32, 0.13);
        this.playToneAt(now + 0.12, 110, 'square', 0.25, 0.1);
        break;
      case 'levelup':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.075, f, 'triangle', 0.22, 0.1);
        });
        break;
      case 'boss':
        [196.0, 185.0, 174.61, 146.83].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.11, f, 'sawtooth', 0.2, 0.1);
        });
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.1, f, 'triangle', 0.28, 0.11);
        });
        break;
      case 'roulette_tick':
        this.playToneAt(now, 1050, 'triangle', 0.025, 0.06);
        break;
      case 'roulette_win':
        [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.065, f, 'triangle', 0.2, 0.1);
        });
        break;
      case 'event':
        [659.25, 880.0, 1174.66].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.06, f, 'sine', 0.18, 0.085);
        });
        break;
      case 'minigame_win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.065, f, 'triangle', 0.2, 0.1);
        });
        break;
      case 'minigame_lose':
        [392.0, 349.23, 311.13].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.09, f, 'sawtooth', 0.16, 0.07);
        });
        break;
      case 'chat':
        this.playToneAt(now, 880, 'sine', 0.05, 0.05);
        this.playToneAt(now + 0.045, 1174.66, 'sine', 0.06, 0.045);
        break;
      case 'pause':
        this.playToneAt(now, 523.25, 'triangle', 0.07, 0.07);
        this.playToneAt(now + 0.06, 392.0, 'triangle', 0.1, 0.07);
        break;
      case 'countdown_tick':
        this.playToneAt(now, 920, 'sine', 0.04, 0.055);
        break;
    }
  }

  private playNoiseBurst(
    startTime: number,
    duration: number,
    filterFreq: number,
    volume: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  private playTone(freq: number, type: OscillatorType, duration: number, volume: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.playToneAt(ctx.currentTime, freq, type, duration, volume);
  }

  private playToneAt(
    startTime: number,
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playSweep(
    startTime: number,
    startFreq: number,
    endFreq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const partyAudio = new PartyAudioEngine();
