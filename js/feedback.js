// =============================================================
// 反馈模块：音效（WebAudio 合成，无外部资源）+ 震动
// 任何能力缺失或调用失败都静默降级，不影响游戏流程。
// =============================================================

'use strict';

class Feedback {
  constructor(options) {
    const opts = options || {};
    this.wx = opts.wx || (typeof wx !== 'undefined' ? wx : null);
    this.getSettings = typeof opts.getSettings === 'function'
      ? opts.getSettings
      : () => ({ sound: true, vibration: true });
    this._audioCtx = null;
    this._audioFailed = false;
    this._destroyed = false;
  }

  _settings() {
    try {
      return this.getSettings() || {};
    } catch (e) {
      return {};
    }
  }

  _ensureAudio() {
    if (this._destroyed) return null;
    if (this._audioCtx) return this._audioCtx;
    if (this._audioFailed) return null;
    const w = this.wx;
    if (!w || typeof w.createWebAudioContext !== 'function') {
      this._audioFailed = true;
      return null;
    }
    try {
      this._audioCtx = w.createWebAudioContext();
      if (this._audioCtx && typeof this._audioCtx.resume === 'function') {
        try {
          this._audioCtx.resume();
        } catch (e) {
          // 忽略
        }
      }
    } catch (e) {
      this._audioFailed = true;
      this._audioCtx = null;
    }
    return this._audioCtx;
  }

  _tone(ctx, freq, type, gainValue, startTime, duration) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      if (!osc || !gain) return;
      osc.type = type;
      if (osc.frequency) {
        if (typeof osc.frequency.setValueAtTime === 'function') {
          osc.frequency.setValueAtTime(freq, startTime);
        } else {
          osc.frequency.value = freq;
        }
      }
      if (gain.gain) {
        if (typeof gain.gain.setValueAtTime === 'function') {
          gain.gain.setValueAtTime(gainValue, startTime);
          if (typeof gain.gain.exponentialRampToValueAtTime === 'function') {
            gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
          }
        } else {
          gain.gain.value = gainValue;
        }
      }
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    } catch (e) {
      // 静默降级
    }
  }

  play(name) {
    if (this._destroyed) return;
    if (this._settings().sound === false) return;
    const ctx = this._ensureAudio();
    if (!ctx || typeof ctx.createOscillator !== 'function' || typeof ctx.createGain !== 'function') {
      return;
    }

    const presets = {
      click: { freq: 520, dur: 0.05, type: 'sine', gain: 0.05 },
      select: { freq: 660, dur: 0.08, type: 'sine', gain: 0.07 },
      pour: { freq: 420, dur: 0.16, type: 'triangle', gain: 0.08 },
      win: { freq: 880, dur: 0.32, type: 'sine', gain: 0.1 },
      error: { freq: 180, dur: 0.16, type: 'sawtooth', gain: 0.05 },
      toggle: { freq: 740, dur: 0.06, type: 'sine', gain: 0.06 },
    };
    const preset = presets[name] || presets.click;

    try {
      const now = typeof ctx.currentTime === 'number' ? ctx.currentTime : 0;
      this._tone(ctx, preset.freq, preset.type, preset.gain, now, preset.dur);
      if (name === 'win') {
        this._tone(ctx, preset.freq * 1.5, 'sine', preset.gain * 0.8, now + 0.12, 0.34);
      }
    } catch (e) {
      // 静默降级
    }
  }

  vibrate(type) {
    if (this._destroyed) return;
    if (this._settings().vibration === false) return;
    const w = this.wx;
    if (!w || typeof w.vibrateShort !== 'function') return;
    try {
      w.vibrateShort({ type: type || 'light' });
    } catch (e) {
      try {
        w.vibrateShort();
      } catch (e2) {
        // 静默降级
      }
    }
  }

  destroy() {
    this._destroyed = true;
    if (this._audioCtx) {
      try {
        if (typeof this._audioCtx.close === 'function') this._audioCtx.close();
      } catch (e) {
        // 忽略
      }
      this._audioCtx = null;
    }
  }
}

module.exports = Feedback;
module.exports.Feedback = Feedback;
