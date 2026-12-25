export type AmbientMode = 'off' | 'stream' | 'rain' | 'writing';

const BASE = import.meta.env.BASE_URL || './';

const AMBIENT_FILES: Record<Exclude<AmbientMode, 'off'>, { src: string; volume: number }> = {
  stream: { src: `${BASE}audio/stream.mp3`, volume: 0.55 },
  rain: { src: `${BASE}audio/rain.mp3`, volume: 0.55 },
  writing: { src: `${BASE}audio/writing.ogg`, volume: 0.72 },
};

class RealAudioEngine {
  private ambientAudio: HTMLAudioElement | null = null;
  private fadeTimer: number | null = null;
  private currentMode: AmbientMode = 'off';

  private purrAudio: HTMLAudioElement | null = null;
  private purrFadeTimer: number | null = null;

  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setAmbient(mode: AmbientMode) {
    if (this.currentMode === mode) return;
    this.stopAmbient();
    this.currentMode = mode;
    if (mode === 'off') return;

    const cfg = AMBIENT_FILES[mode];
    const audio = new Audio(cfg.src);
    audio.loop = true;
    audio.volume = 0.01;
    audio.play().catch(() => {});
    this.ambientAudio = audio;

    // Gentle fade-in over 600ms
    const target = cfg.volume;
    let step = 0;
    this.fadeTimer = window.setInterval(() => {
      step += 1;
      if (!this.ambientAudio) return;
      const next = Math.min(target, (step / 12) * target);
      this.ambientAudio.volume = next;
      if (step >= 12 && this.fadeTimer !== null) {
        window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, 50);
  }

  public stopAmbient() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.ambientAudio) {
      try {
        this.ambientAudio.pause();
        this.ambientAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.ambientAudio = null;
    }
    this.currentMode = 'off';
  }

  /** Play genuine open-source recorded cat meow */
  public playMeow(variant: 'soft' | 'playful' = 'soft') {
    try {
      const audio = new Audio(`${BASE}audio/meow.ogg`);
      audio.volume = variant === 'playful' ? 0.65 : 0.55;
      audio.playbackRate = variant === 'playful' ? 1.05 + Math.random() * 0.06 : 0.96 + Math.random() * 0.06;
      audio.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  /** Play genuine open-source recorded cat purring while petting */
  public startPurr() {
    if (this.purrAudio) return;
    try {
      const audio = new Audio(`${BASE}audio/purr.mp3`);
      audio.loop = true;
      audio.volume = 0.02;
      audio.play().catch(() => {});
      this.purrAudio = audio;

      let step = 0;
      this.purrFadeTimer = window.setInterval(() => {
        step += 1;
        if (!this.purrAudio) return;
        this.purrAudio.volume = Math.min(0.68, (step / 8) * 0.68);
        if (step >= 8 && this.purrFadeTimer !== null) {
          window.clearInterval(this.purrFadeTimer);
          this.purrFadeTimer = null;
        }
      }, 45);
    } catch {
      // ignore
    }
  }

  public stopPurr() {
    if (this.purrFadeTimer !== null) {
      window.clearInterval(this.purrFadeTimer);
      this.purrFadeTimer = null;
    }
    const audio = this.purrAudio;
    this.purrAudio = null;
    if (!audio) return;

    const fadeOut = window.setInterval(() => {
      if (audio.volume <= 0.06) {
        window.clearInterval(fadeOut);
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // ignore
        }
      } else {
        audio.volume = Math.max(0, audio.volume - 0.1);
      }
    }, 35);
  }

  /** Play genuine recorded paper rustling for unfolding paper balls */
  public playPaperUnfold() {
    try {
      const audio = new Audio(`${BASE}audio/paper.mp3`);
      audio.volume = 0.52;
      audio.currentTime = Math.random() * 2;
      audio.play().catch(() => {});
      window.setTimeout(() => {
        try {
          audio.pause();
        } catch {
          // ignore
        }
      }, 950);
    } catch {
      // ignore
    }
  }

  public playPlaneLaunch() {
    this.playPaperUnfold();
  }

  public playToss() {
    this.playPaperUnfold();
  }

  /** Soft subtle wooden click for bamboo lots & UI taps */
  public playBambooClack() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620 + Math.random() * 90, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playRulerTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playGuqinChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 659.25, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.05, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.085 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.45);
    });
  }
}

export const soundEngine = new RealAudioEngine();
