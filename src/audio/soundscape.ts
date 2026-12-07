import type { AudioSettings, Season, SnowIntensity } from '../types/palace';

// 傳統五聲羽調式（D 羽調：D, F, G, A, C）— 清冷而溫潤的冬夜宮廷音色
const GUQIN_FREQS = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
const CHIME_FREQS = [1174.66, 1396.91, 1567.98, 1760.0, 2093.0];

export class PalaceSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private snowGain: GainNode | null = null;
  private guqinBus: GainNode | null = null;
  private chimeBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbInput: GainNode | null = null;

  private settings: AudioSettings;
  private snowIntensity: SnowIntensity = 'light';
  private season: Season = 'winter';
  private snowFilterNode: BiquadFilterNode | null = null;
  private started = false;
  private guqinTimer: number | null = null;
  private chimeTimer: number | null = null;
  private lastNoteIdx = 4;

  constructor(initial: AudioSettings, snow: SnowIntensity) {
    this.settings = { ...initial };
    this.snowIntensity = snow;
  }

  public unlockAndStart(): void {
    if (this.started && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.applyVolumes();
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.masterGain = master;

    // 柔和雪夜空間殘響（雙延遲低通回饋網路，零外部音檔）
    const reverbIn = ctx.createGain();
    reverbIn.gain.value = 0.48;
    const delayL = ctx.createDelay(1.5);
    delayL.delayTime.value = 0.34;
    const delayR = ctx.createDelay(1.5);
    delayR.delayTime.value = 0.51;
    const dampL = ctx.createBiquadFilter();
    dampL.type = 'lowpass';
    dampL.frequency.value = 1800;
    const dampR = ctx.createBiquadFilter();
    dampR.type = 'lowpass';
    dampR.frequency.value = 1500;
    const fbL = ctx.createGain();
    fbL.gain.value = 0.42;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.38;

    reverbIn.connect(delayL);
    reverbIn.connect(delayR);
    delayL.connect(dampL);
    dampL.connect(fbL);
    fbL.connect(delayR);
    dampL.connect(master);

    delayR.connect(dampR);
    dampR.connect(fbR);
    fbR.connect(delayL);
    dampR.connect(master);
    this.reverbInput = reverbIn;

    // 各聲道匯流排
    this.guqinBus = ctx.createGain();
    this.guqinBus.connect(master);
    this.guqinBus.connect(reverbIn);

    this.chimeBus = ctx.createGain();
    this.chimeBus.connect(master);
    this.chimeBus.connect(reverbIn);

    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(master);
    this.sfxBus.connect(reverbIn);

    // 1. 冬風拂簷（粉紅噪音 + 緩慢呼吸 LFO 帶通濾波）
    const pinkBuffer = this.createPinkNoiseBuffer(ctx, 6);
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuffer;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 1.65;
    this.windFilter = windFilter;

    const windLowShelf = ctx.createBiquadFilter();
    windLowShelf.type = 'lowpass';
    windLowShelf.frequency.value = 540;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.085;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 105;
    lfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    lfo.start();

    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    this.windGain = windGain;

    windSrc.connect(windFilter);
    windFilter.connect(windLowShelf);
    windLowShelf.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    // 2. 落雪沙沙（極細柔化高頻顆粒噪音）
    const whiteBuffer = this.createSnowNoiseBuffer(ctx, 5);
    const snowSrc = ctx.createBufferSource();
    snowSrc.buffer = whiteBuffer;
    snowSrc.loop = true;

    const snowFilter = ctx.createBiquadFilter();
    snowFilter.type = 'bandpass';
    snowFilter.frequency.value = 3400;
    snowFilter.Q.value = 0.7;
    this.snowFilterNode = snowFilter;

    const snowDamp = ctx.createBiquadFilter();
    snowDamp.type = 'lowpass';
    snowDamp.frequency.value = 5800;

    const snowGain = ctx.createGain();
    snowGain.gain.value = 0;
    this.snowGain = snowGain;

    snowSrc.connect(snowFilter);
    snowFilter.connect(snowDamp);
    snowDamp.connect(snowGain);
    snowGain.connect(master);
    snowSrc.start();

    this.started = true;
    this.applyVolumes();
    this.scheduleGuqin(1600);
    this.scheduleChime(5200);
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    if (this.ctx && this.settings.enabled && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.applyVolumes();
  }

  public updateSnowIntensity(snow: SnowIntensity): void {
    this.snowIntensity = snow;
    this.applyVolumes();
  }

  public updateSeason(season: Season): void {
    this.season = season;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.windGain || !this.snowGain || !this.guqinBus || !this.chimeBus || !this.sfxBus) {
      return;
    }
    const now = this.ctx.currentTime;
    const active = this.settings.enabled ? this.settings.master : 0;
    this.masterGain.gain.setTargetAtTime(active, now, 0.28);

    const windScale = this.snowIntensity === 'heavy' ? 1.38 : this.snowIntensity === 'calm' ? 0.55 : 0.92;
    this.windGain.gain.setTargetAtTime(this.settings.wind * 0.22 * windScale, now, 0.6);
    if (this.windFilter) {
      const targetFreq = this.snowIntensity === 'heavy' ? 350 : this.snowIntensity === 'calm' ? 195 : 255;
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.8);
    }

    // 夏天轉為溫潤的簷下雨聲（較低頻、略厚實），冬天為細柔落雪沙沙，春秋為微風拂葉
    const isSummer = this.season === 'summer';
    const isAutumn = this.season === 'autumn';
    const snowScale = this.snowIntensity === 'heavy' ? 1.45 : this.snowIntensity === 'calm' ? 0.04 : 0.7;
    const seasonBoost = isSummer ? 2.4 : isAutumn ? 0.85 : 1.0;
    this.snowGain.gain.setTargetAtTime(this.settings.snow * 0.055 * snowScale * seasonBoost, now, 0.6);
    if (this.snowFilterNode) {
      const freq = isSummer ? 1450 : isAutumn ? 2400 : 3400;
      this.snowFilterNode.frequency.setTargetAtTime(freq, now, 0.6);
      this.snowFilterNode.Q.setTargetAtTime(isSummer ? 0.45 : 0.7, now, 0.6);
    }

    this.guqinBus.gain.setTargetAtTime(this.settings.guqin * 0.24, now, 0.3);
    this.chimeBus.gain.setTargetAtTime(this.settings.chime * 0.14, now, 0.3);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx * 0.42, now, 0.15);
  }

  private scheduleGuqin(delayMs?: number): void {
    if (this.guqinTimer !== null) window.clearTimeout(this.guqinTimer);
    const wait = delayMs ?? 4800 + Math.random() * 8800;
    this.guqinTimer = window.setTimeout(() => {
      if (this.ctx && this.settings.enabled && this.settings.guqin > 0.02 && this.ctx.state === 'running') {
        this.pluckGuqinPhrase();
      }
      this.scheduleGuqin();
    }, wait);
  }

  private pluckGuqinPhrase(): void {
    if (!this.ctx || !this.guqinBus) return;
    const step = Math.floor(Math.random() * 5) - 2;
    this.lastNoteIdx = Math.max(0, Math.min(GUQIN_FREQS.length - 1, this.lastNoteIdx + step));
    const freq = GUQIN_FREQS[this.lastNoteIdx];
    const isHarmonic = Math.random() > 0.48;
    this.playGuqinNote(freq, isHarmonic, 0);

    // 偶爾輕帶第二個尾音，像深宮餘韻
    if (Math.random() > 0.62) {
      const nextIdx = Math.max(0, Math.min(GUQIN_FREQS.length - 1, this.lastNoteIdx + (Math.random() > 0.5 ? 2 : -1)));
      this.playGuqinNote(GUQIN_FREQS[nextIdx], true, 0.72 + Math.random() * 0.55);
    }
  }

  private playGuqinNote(freq: number, harmonic: boolean, offsetSec: number): void {
    if (!this.ctx || !this.guqinBus) return;
    const now = this.ctx.currentTime + offsetSec;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = harmonic ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(harmonic ? freq * 2 : freq, now);
    if (!harmonic) {
      // 古琴微微滑音
      osc.frequency.exponentialRampToValueAtTime(freq * 1.003, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.65);
    }

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime((harmonic ? freq * 4 : freq * 3), now);
    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(harmonic ? 0.16 : 0.09, now);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(harmonic ? 2400 : 1400, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 4.4);

    const peak = harmonic ? 0.42 : 0.52;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, now + (harmonic ? 5.6 : 4.8));

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(env);
    env.connect(this.guqinBus);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 6.0);
    overtone.stop(now + 6.0);
  }

  private scheduleChime(delayMs?: number): void {
    if (this.chimeTimer !== null) window.clearTimeout(this.chimeTimer);
    const baseWait = this.snowIntensity === 'heavy' ? 6000 : 10500;
    const wait = delayMs ?? baseWait + Math.random() * 11000;
    this.chimeTimer = window.setTimeout(() => {
      if (this.ctx && this.settings.enabled && this.settings.chime > 0.02 && this.ctx.state === 'running') {
        const count = Math.random() > 0.55 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const f = CHIME_FREQS[Math.floor(Math.random() * CHIME_FREQS.length)];
          this.playBrassChime(f, i * (0.28 + Math.random() * 0.25));
        }
      }
      this.scheduleChime();
    }, wait);
  }

  private playBrassChime(freq: number, offsetSec: number): void {
    if (!this.ctx || !this.chimeBus) return;
    const now = this.ctx.currentTime + offsetSec;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.71, now);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.18, now);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.28, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    env.connect(this.chimeBus);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 3.4);
    osc2.stop(now + 3.4);
  }

  public playBuildChime(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const notes = [293.66, 392.0, 440.0, 587.33];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxBus) return;
      const now = this.ctx.currentTime + idx * 0.095;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28 - idx * 0.03, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 2.5);
    });
  }

  public playLightToggle(on: boolean): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(on ? 520 : 360, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 780 : 210, now + 0.14);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.18, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playMaidChime(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    [880, 1174.66].forEach((freq, i) => {
      if (!this.ctx || !this.sfxBus) return;
      const now = this.ctx.currentTime + i * 0.09;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.16, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 1.3);
    });
  }

  public playTempleBell(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const now = this.ctx.currentTime;
    // 古銅鐘泛音列（含微拍頻）
    const partials: Array<[number, number, number]> = [
      [110.0, 0.55, 8.5],
      [110.7, 0.32, 7.8],
      [220.4, 0.24, 6.2],
      [301.2, 0.16, 4.4],
      [441.8, 0.11, 3.1],
      [587.3, 0.06, 2.0],
    ];
    for (const [freq, amp, decay] of partials) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(amp, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + decay + 0.15);
    }
  }

  public playIncenseTouch(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(392, now);
    osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.4);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  public playSnowStep(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled || this.settings.sfx < 0.05) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.065);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.35;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 600;
    bp.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain ?? this.sfxBus);
    src.start(now);
  }

  public playCatMeow(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.36);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.36);
    filter.Q.value = 2.6;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.26, now + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playSkyLanternLaunch(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const chord = [293.66, 349.23, 440.0, 587.33, 698.46];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.sfxBus) return;
      const now = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.18, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 3.6);
    });
  }

  public playEventChime(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    [587.33, 880.0, 1174.66].forEach((freq, i) => {
      if (!this.ctx || !this.sfxBus) return;
      const now = this.ctx.currentTime + i * 0.11;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.16, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      osc.connect(env);
      env.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 2.3);
    });
  }

  public playSnowmanShake(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.12);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.15, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(env);
    env.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  /** 暢音戲樓：輕柔古典五聲絲竹短曲 */
  public playOperaMelody(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const seq: Array<[number, number, number]> = [
      [293.66, 0.0, 0.9],
      [349.23, 0.32, 0.8],
      [440.0, 0.64, 1.1],
      [523.25, 1.02, 0.8],
      [440.0, 1.34, 0.9],
      [392.0, 1.72, 1.1],
      [349.23, 2.15, 0.9],
      [293.66, 2.52, 1.5],
      [440.0, 3.05, 1.0],
      [587.33, 3.45, 2.4],
    ];
    for (const [freq, offset, dur] of seq) {
      const now = this.ctx.currentTime + offset;
      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * 2, now);
      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.18, now);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.6);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.24, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(env);
      harm.connect(hg);
      hg.connect(env);
      env.connect(this.sfxBus);
      osc.start(now);
      harm.start(now);
      osc.stop(now + dur + 0.1);
      harm.stop(now + dur + 0.1);
    }
  }

  /** 節慶煙火：遠處悶沉低柔的「咚——沙」煙火聲，安靜不刺耳 */
  public playFireworkBurst(): void {
    if (!this.ctx || !this.sfxBus || !this.settings.enabled) return;
    const now = this.ctx.currentTime;
    // 遠距低頻悶響
    const boom = this.ctx.createOscillator();
    const bEnv = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(118, now);
    boom.frequency.exponentialRampToValueAtTime(38, now + 0.55);
    bEnv.gain.setValueAtTime(0.0001, now);
    bEnv.gain.linearRampToValueAtTime(0.32, now + 0.02);
    bEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    boom.connect(bEnv);
    bEnv.connect(this.sfxBus);
    boom.start(now);
    boom.stop(now + 0.76);

    // 細柔星火沙沙
    const len = Math.floor(this.ctx.sampleRate * 0.85);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const k = 1 - i / len;
      d[i] = (Math.random() * 2 - 1) * k * k * (Math.random() > 0.6 ? 0.5 : 0.12);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 1800;
    lp.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.value = 0.28;
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    src.start(now + 0.05);
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
    // 首尾平滑淡入淡出避免 loop 爆音
    const fade = Math.floor(ctx.sampleRate * 0.08);
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      out[i] *= t;
      out[len - 1 - i] *= t;
    }
    return buf;
  }

  private createSnowNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const out = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      out[i] = (Math.random() * 2 - 1) * (Math.random() > 0.72 ? 0.65 : 0.22);
    }
    return buf;
  }

  public dispose(): void {
    if (this.guqinTimer !== null) window.clearTimeout(this.guqinTimer);
    if (this.chimeTimer !== null) window.clearTimeout(this.chimeTimer);
    if (this.reverbInput) {
      this.reverbInput.disconnect();
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}
