/**
 * Adapter: procedural ambient sound with Web Audio (no audio files).
 * Surf, foam hiss, wind, night crickets and occasional daytime gull calls.
 * Must be started from a user gesture because of browser autoplay rules.
 */
export class AmbientAudio {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.nextGull = 0;
    }

    start() {
        if (this.ctx) {
            this.ctx.resume?.();
            return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        this.ctx = ctx;

        this.master = ctx.createGain();
        this.master.gain.value = this.enabled ? 0.6 : 0;
        this.master.connect(ctx.destination);

        // Shared noise buffers: brown-ish for surf, white for hiss and wind.
        const brown = this._noise(ctx, 4, true);
        const white = this._noise(ctx, 3, false);

        this.surfGain = this._layer(ctx, brown, 'lowpass', 520, 0.7, 0.16);
        this.hissGain = this._layer(ctx, white, 'bandpass', 1900, 0.6, 0.03);
        this.windGain = this._layer(ctx, white, 'bandpass', 420, 0.4, 0.008);

        // Night crickets: high sine trilled by the update loop.
        this.cricket = ctx.createOscillator();
        this.cricket.type = 'sine';
        this.cricket.frequency.value = 4300;
        this.cricketGain = ctx.createGain();
        this.cricketGain.gain.value = 0;
        this.cricket.connect(this.cricketGain).connect(this.master);
        this.cricket.start();
    }

    _noise(ctx, seconds, brownish) {
        const len = Math.floor(ctx.sampleRate * seconds);
        const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            if (brownish) {
                last = (last + 0.02 * w) / 1.02;
                data[i] = last * 3.5;
            } else {
                data[i] = w * 0.6;
            }
        }
        return buffer;
    }

    _layer(ctx, buffer, filterType, freq, q, gainValue) {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.value = freq;
        filter.Q.value = q;
        const gain = ctx.createGain();
        gain.gain.value = gainValue;
        src.connect(filter).connect(gain).connect(this.master);
        src.start();
        return gain;
    }

    _gullCall(now) {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        osc.type = 'sawtooth';
        filter.type = 'bandpass';
        filter.frequency.value = 1300;
        filter.Q.value = 1.2;
        osc.frequency.setValueAtTime(1500, now);
        osc.frequency.exponentialRampToValueAtTime(850, now + 0.16);
        osc.frequency.exponentialRampToValueAtTime(1250, now + 0.3);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.48);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.05, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
        osc.connect(filter).connect(gain).connect(this.master);
        osc.start(now);
        osc.stop(now + 0.52);
    }

    setEnabled(on) {
        this.enabled = Boolean(on);
        if (this.enabled) this.start();
        if (this.ctx) {
            this.master.gain.setTargetAtTime(this.enabled ? 0.6 : 0, this.ctx.currentTime, 0.12);
        }
    }

    update(t, day) {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const surf = 0.15 + 0.08 * Math.sin(t * 0.55) + 0.035 * Math.sin(t * 1.3 + 1.0);
        this.surfGain.gain.value = surf * (0.75 + 0.25 * day);
        this.hissGain.gain.value = (0.028 + 0.022 * Math.sin(t * 0.55 + 0.6)) * (0.6 + 0.4 * day);
        this.windGain.gain.value = 0.007 + 0.004 * Math.sin(t * 0.21 + 2.0);
        const night = 1 - day;
        this.cricketGain.gain.value = night * 0.012 * (0.5 + 0.5 * Math.sin(t * 38.0));
        if (day > 0.5 && now > this.nextGull) {
            this._gullCall(now);
            this.nextGull = now + 5 + Math.random() * 8;
        }
    }

    dispose() {
        this.ctx?.close?.();
        this.ctx = null;
    }
}
