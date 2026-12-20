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
  | 'evade'
  | 'ko'
  | 'levelup'
  | 'boss'
  | 'victory'
  | 'click';

const BGM_URLS: Record<BgmTrack, string> = {
  lobby: './bgm/lobby.mp3',
  board: './bgm/board.mp3',
  boss: './bgm/boss.mp3',
};

class PartyAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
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
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    switch (name) {
      case 'click':
        this.playToneAt(now, 660, 'sine', 0.05, 0.07);
        break;
      case 'dice':
        for (let i = 0; i < 4; i++) {
          this.playToneAt(now + i * 0.045, 320 + i * 95 + (i % 2) * 50, 'triangle', 0.05, 0.08);
        }
        break;
      case 'hop':
        this.playSweep(now, 440, 680, 'sine', 0.08, 0.09);
        break;
      case 'coin':
        this.playToneAt(now, 987.77, 'sine', 0.08, 0.1);
        this.playToneAt(now + 0.07, 1318.51, 'sine', 0.16, 0.11);
        break;
      case 'card':
        this.playSweep(now, 300, 720, 'triangle', 0.09, 0.08);
        break;
      case 'skill':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.055, f, 'triangle', 0.16, 0.09);
        });
        break;
      case 'clash':
        this.playSweep(now, 260, 90, 'sawtooth', 0.18, 0.13);
        this.playToneAt(now + 0.04, 150, 'square', 0.12, 0.09);
        break;
      case 'evade':
        this.playSweep(now, 520, 1180, 'sine', 0.15, 0.1);
        break;
      case 'ko':
        this.playSweep(now, 360, 75, 'sawtooth', 0.32, 0.14);
        this.playToneAt(now + 0.12, 110, 'square', 0.25, 0.11);
        break;
      case 'levelup':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.08, f, 'triangle', 0.22, 0.11);
        });
        break;
      case 'boss':
        [196.0, 185.0, 174.61, 146.83].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.11, f, 'sawtooth', 0.2, 0.1);
        });
        break;
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51].forEach((f, idx) => {
          this.playToneAt(now + idx * 0.1, f, 'triangle', 0.28, 0.12);
        });
        break;
    }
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
