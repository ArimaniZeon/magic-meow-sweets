/**
 * 【底層防卡頓引擎】Web Audio 可愛音效合成器
 * 免外部 MP3 載入，零網路延遲，並內建節流保護避免大量同時命中時爆音。
 */

export class SoundSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastPlayTime: Record<string, number> = {};
  private expCombo = 0;
  private lastExpAt = 0;

  /** 在玩家首次觸碰或點擊時安全解鎖瀏覽器 AudioContext（失敗不中斷遊戲） */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        const promise = this.ctx.resume();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => {
            // 瀏覽器封鎖自動播放時靜默略過，不影響遊戲啟動
          });
        }
      }
    } catch {
      // 某些受限環境不支援 Web Audio 時自動降級為靜音，絕不拋錯中斷流程
      this.ctx = null;
    }
  }

  /** 切到背景或關閉螢幕時立刻暫停音訊輸出 */
  suspend(): void {
    try {
      if (this.ctx && this.ctx.state === 'running') {
        const promise = this.ctx.suspend();
        if (promise && typeof promise.catch === 'function') {
          promise.catch(() => {
            // 忽略瀏覽器暫停音訊異常
          });
        }
      }
    } catch {
      // 忽略異常，避免影響暫停流程
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private canPlay(tag: string, minGapMs: number): boolean {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    if (now - (this.lastPlayTime[tag] ?? 0) < minGapMs) return false;
    this.lastPlayTime[tag] = now;
    return true;
  }

  private tone(options: {
    type: OscillatorType;
    startFreq: number;
    endFreq?: number;
    duration: number;
    gain: number;
    delay?: number;
  }): void {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime + (options.delay ?? 0);
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();

      osc.type = options.type;
      osc.frequency.setValueAtTime(options.startFreq, now);
      if (options.endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(30, options.endFreq),
          now + options.duration,
        );
      }

      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.linearRampToValueAtTime(options.gain, now + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);

      osc.connect(amp);
      amp.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + options.duration + 0.02);
    } catch {
      // 忽略任何音效合成異常，確保遊戲主迴圈不受影響
    }
  }

  /** 星星魔彈 / 武器發射 */
  playShoot(): void {
    if (!this.canPlay('shoot', 75)) return;
    this.tone({
      type: 'triangle',
      startFreq: 760,
      endFreq: 1120,
      duration: 0.075,
      gain: 0.06,
    });
  }

  /** 擊中精靈的輕微 Q 彈聲 */
  playHit(): void {
    if (!this.canPlay('hit', 48)) return;
    this.tone({
      type: 'sine',
      startFreq: 320 + Math.random() * 80,
      endFreq: 180,
      duration: 0.055,
      gain: 0.055,
    });
  }

  /** 擊敗搗蛋精靈的泡泡啵聲 */
  playKill(): void {
    if (!this.canPlay('kill', 55)) return;
    this.tone({
      type: 'sine',
      startFreq: 440,
      endFreq: 860,
      duration: 0.09,
      gain: 0.07,
    });
  }

  /** 吸取經驗星星：連續吸取時會沿著五聲音階越唱越高，超療癒！ */
  playExp(): void {
    if (!this.canPlay('exp', 38)) return;
    const now = performance.now();
    if (now - this.lastExpAt < 420) {
      this.expCombo = Math.min(this.expCombo + 1, 9);
    } else {
      this.expCombo = 0;
    }
    this.lastExpAt = now;

    // 可愛五聲音階 (C5 D5 E5 G5 A5 C6 D6 E6 G6 A6)
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760];
    const freq = scale[this.expCombo];
    this.tone({
      type: 'sine',
      startFreq: freq,
      endFreq: freq * 1.12,
      duration: 0.09,
      gain: 0.065,
    });
  }

  /** 草莓衝擊波 / 跳跳糖爆破 */
  playBoom(): void {
    if (!this.canPlay('boom', 110)) return;
    this.tone({
      type: 'triangle',
      startFreq: 240,
      endFreq: 68,
      duration: 0.18,
      gain: 0.1,
    });
  }

  /** 閃電鏈滋滋聲 */
  playSpark(): void {
    if (!this.canPlay('spark', 100)) return;
    this.tone({
      type: 'square',
      startFreq: 980,
      endFreq: 520,
      duration: 0.08,
      gain: 0.038,
    });
  }

  /** 升級閃亮和弦 */
  playLevelUp(): void {
    if (!this.canPlay('levelup', 200)) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone({
        type: 'triangle',
        startFreq: n,
        endFreq: n * 1.02,
        duration: 0.22,
        gain: 0.09,
        delay: i * 0.065,
      });
    });
  }

  /** 選擇卡片確認音 */
  playSelect(): void {
    if (!this.canPlay('select', 60)) return;
    this.tone({ type: 'sine', startFreq: 660, endFreq: 990, duration: 0.11, gain: 0.09 });
  }

  /** 主角受傷 */
  playHurt(): void {
    if (!this.canPlay('hurt', 160)) return;
    this.tone({
      type: 'sawtooth',
      startFreq: 220,
      endFreq: 110,
      duration: 0.16,
      gain: 0.07,
    });
  }

  /** 菁英/魔王降臨警告 */
  playBossWarning(): void {
    if (!this.canPlay('boss', 500)) return;
    [0, 0.2, 0.4].forEach((delay) => {
      this.tone({
        type: 'triangle',
        startFreq: 440,
        endFreq: 330,
        duration: 0.16,
        gain: 0.11,
        delay,
      });
    });
  }

  /** 勝利慶祝旋律 */
  playVictory(): void {
    if (!this.canPlay('victory', 500)) return;
    const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    melody.forEach((n, i) => {
      this.tone({
        type: 'triangle',
        startFreq: n,
        duration: i === melody.length - 1 ? 0.45 : 0.18,
        gain: 0.1,
        delay: delays[i],
      });
    });
  }

  /** 失敗小曲 */
  playGameOver(): void {
    if (!this.canPlay('gameover', 500)) return;
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((n, i) => {
      this.tone({
        type: 'sine',
        startFreq: n,
        duration: 0.26,
        gain: 0.09,
        delay: i * 0.14,
      });
    });
  }
}
