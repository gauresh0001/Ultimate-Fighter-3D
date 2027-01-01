import { AttackType } from '../game/types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicInterval: number | null = null;
  private musicStep = 0;
  private musicMode: 'menu' | 'battle' | 'none' = 'none';
  private musicVolume = 0.35;
  private sfxVolume = 0.72;
  private muted = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public configure(musicVolume: number, sfxVolume: number, muted: boolean): void {
    this.musicVolume = musicVolume;
    this.sfxVolume = sfxVolume;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume * 0.22, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume * 0.55, now, 0.03);
  }

  public setMusicMode(mode: 'menu' | 'battle' | 'none'): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    if (mode === 'none') return;

    const tempoMs = mode === 'battle' ? 190 : 340;
    this.musicInterval = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain || this.muted || this.musicVolume <= 0.01) {
        return;
      }
      this.playMusicStep(mode);
    }, tempoMs);
  }

  private playMusicStep(mode: 'menu' | 'battle'): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const step = this.musicStep++ % 16;

    if (mode === 'menu') {
      const notes = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
      if (step % 2 === 0) {
        const freq = notes[(step / 2) % notes.length];
        this.tone(freq, 0.28, 'triangle', 0.16, this.musicGain, now, freq * 0.99);
      }
      if (step % 4 === 0) {
        this.tone(55, 0.32, 'sine', 0.28, this.musicGain, now, 42);
      }
    } else {
      const bassPattern = [73.42, 73.42, 87.31, 73.42, 98, 73.42, 110, 98];
      const freq = bassPattern[step % bassPattern.length];
      this.tone(freq, 0.14, 'sawtooth', 0.12, this.musicGain, now, freq * 0.95);
      // Driving percussive taiko pulse
      if (step % 4 === 0) {
        this.tone(110, 0.16, 'sine', 0.42, this.musicGain, now, 38);
      } else if (step % 2 === 0) {
        this.noiseBurst(0.05, 1800, 0.08, this.musicGain, now);
      }
      if (step === 12 || step === 14) {
        this.tone(293.66, 0.08, 'square', 0.06, this.musicGain, now, 220);
      }
    }
  }

  public playMenuSelect(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(520, 0.06, 'triangle', 0.25, this.sfxGain, now, 780);
  }

  public playMenuHover(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(360, 0.035, 'sine', 0.1, this.sfxGain, now, 420);
  }

  public playHit(type: AttackType, blocked: boolean): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    if (blocked) {
      this.tone(680, 0.09, 'square', 0.22, this.sfxGain, now, 260);
      this.noiseBurst(0.06, 2600, 0.18, this.sfxGain, now);
      return;
    }

    if (type === 'special') {
      this.tone(190, 0.34, 'sawtooth', 0.45, this.sfxGain, now, 48);
      this.tone(540, 0.26, 'triangle', 0.3, this.sfxGain, now, 110);
      this.noiseBurst(0.24, 900, 0.42, this.sfxGain, now);
      return;
    }

    const isHeavy = type === 'heavy_punch' || type === 'heavy_kick';
    const isKick = type === 'kick' || type === 'heavy_kick';
    this.tone(isKick ? 135 : 175, isHeavy ? 0.18 : 0.1, 'sine', isHeavy ? 0.55 : 0.38, this.sfxGain, now, 42);
    this.noiseBurst(isHeavy ? 0.14 : 0.08, isKick ? 1100 : 1650, isHeavy ? 0.35 : 0.22, this.sfxGain, now);
  }

  public playJump(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(190, 0.12, 'triangle', 0.18, this.sfxGain, now, 410);
  }

  public playLand(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(95, 0.08, 'sine', 0.22, this.sfxGain, now, 45);
  }

  public playSpecialCast(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(240, 0.25, 'sawtooth', 0.22, this.sfxGain, now, 620);
  }

  public playEnergyReady(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(523.25, 0.14, 'triangle', 0.2, this.sfxGain, now, 659.25);
    this.tone(783.99, 0.24, 'sine', 0.22, this.sfxGain, now + 0.08, 1046.5);
  }

  public playSpecialCharge(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(140, 0.36, 'sawtooth', 0.24, this.sfxGain, now, 720);
    this.tone(220, 0.36, 'sine', 0.2, this.sfxGain, now, 880);
  }

  public playSpecialBurst(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(160, 0.45, 'sine', 0.6, this.sfxGain, now, 34);
    this.tone(320, 0.3, 'sawtooth', 0.34, this.sfxGain, now, 64);
    this.noiseBurst(0.32, 1600, 0.42, this.sfxGain, now);
  }

  public playUltimateMove(fighterId: string): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (fighterId === 'blaze') {
      this.noiseBurst(0.42, 950, 0.44, this.sfxGain, now);
      this.tone(200, 0.38, 'sawtooth', 0.32, this.sfxGain, now, 58);
    } else if (fighterId === 'shadow') {
      this.noiseBurst(0.14, 2900, 0.32, this.sfxGain, now);
      this.noiseBurst(0.14, 3200, 0.32, this.sfxGain, now + 0.14);
      this.tone(720, 0.2, 'triangle', 0.24, this.sfxGain, now + 0.28, 180);
    } else if (fighterId === 'titan') {
      this.tone(110, 0.65, 'sine', 0.68, this.sfxGain, now, 28);
      this.noiseBurst(0.48, 520, 0.48, this.sfxGain, now);
    } else {
      // nova lightning crackle
      this.tone(880, 0.22, 'sawtooth', 0.24, this.sfxGain, now, 220);
      this.noiseBurst(0.28, 3800, 0.36, this.sfxGain, now + 0.05);
    }
  }

  public playCountdown(val: number): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (val > 0) {
      this.tone(440, 0.16, 'triangle', 0.28, this.sfxGain, now, 440);
    } else {
      this.tone(660, 0.22, 'sawtooth', 0.34, this.sfxGain, now, 880);
      this.tone(110, 0.3, 'sine', 0.4, this.sfxGain, now, 70);
    }
  }

  public playKO(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.tone(150, 0.7, 'sawtooth', 0.42, this.sfxGain, now, 34);
    this.tone(92, 0.9, 'sine', 0.55, this.sfxGain, now, 38);
    this.noiseBurst(0.35, 650, 0.32, this.sfxGain, now);
  }

  public playVictory(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.tone(n, 0.22, 'triangle', 0.28, this.sfxGain!, now + i * 0.11, n);
    });
  }

  public playDefeat(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 261.63, 220, 174.61];
    notes.forEach((n, i) => {
      this.tone(n, 0.28, 'triangle', 0.25, this.sfxGain!, now + i * 0.14, n * 0.96);
    });
  }

  public playStudioIntro(): void {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Soft low cinematic pad ambience
    this.tone(65.41, 2.8, 'sine', 0.22, this.sfxGain, now, 55);
    this.tone(98.0, 2.5, 'triangle', 0.1, this.sfxGain, now + 0.15, 92);
  }

  public playStudioSweep(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Subtle metallic chime sweep across the studio name
    this.tone(880, 0.9, 'sine', 0.08, this.sfxGain, now, 1320);
    this.noiseBurst(0.65, 2800, 0.08, this.sfxGain, now);
  }

  public playLogoWhoosh(): void {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.noiseBurst(0.75, 1100, 0.26, this.sfxGain, now);
    this.tone(110, 0.65, 'sawtooth', 0.14, this.sfxGain, now, 320);
  }

  public playLogoImpact(): void {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Deep cinematic sub boom + metallic ring
    this.tone(130, 1.1, 'sine', 0.62, this.sfxGain, now, 32);
    this.tone(196, 0.65, 'sawtooth', 0.26, this.sfxGain, now, 48);
    this.tone(660, 0.8, 'triangle', 0.09, this.sfxGain, now + 0.02, 440);
    this.noiseBurst(0.45, 780, 0.34, this.sfxGain, now);
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    dest: AudioNode,
    startTime: number,
    endFreq: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private noiseBurst(duration: number, filterFreq: number, volume: number, dest: AudioNode, startTime: number): void {
    if (!this.ctx) return;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    source.start(startTime);
  }

  public dispose(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioManager = new AudioManager();
