/**
 * Adapter: Gregorian chant inside the church.
 * Public-domain recordings (Wikimedia Commons), played as a looping playlist
 * with a slow fade. Starts on the gesture that enters the church.
 */
const TRACKS = [
    '/assets/audio/church/alma.mp3',
    '/assets/audio/church/veni.mp3',
    '/assets/audio/church/gaudeamus.mp3',
];
const VOLUME = 0.55;

export class ChurchAudio {
    constructor() {
        this.audio = null;
        this.inside = false;
        this.enabled = true;
        this.volume = 0;
        this.trackIndex = 0;
    }

    _ensure() {
        if (this.audio) return;
        const el = new Audio();
        el.preload = 'auto';
        el.src = TRACKS[0];
        el.addEventListener('ended', () => {
            this.trackIndex = (this.trackIndex + 1) % TRACKS.length;
            el.src = TRACKS[this.trackIndex];
            if (this.inside && this.enabled) el.play().catch(() => {});
        });
        this.audio = el;
    }

    setInside(on) {
        this.inside = Boolean(on);
        if (!this.inside) return;
        this._ensure();
        if (this.enabled) this.audio.play().catch(() => {});
    }

    setEnabled(on) {
        this.enabled = Boolean(on);
        if (!this.audio || !this.enabled || !this.inside) return;
        this.audio.play().catch(() => {});
    }

    update(dt) {
        if (!this.audio) return;
        const on = this.inside && this.enabled;
        const target = on ? VOLUME : 0;
        this.volume += (target - this.volume) * (1 - Math.exp(-dt * 1.6));
        this.audio.volume = Math.min(1, Math.max(0, this.volume));
        if (!on && this.volume < 0.01 && !this.audio.paused) this.audio.pause();
    }

    dispose() {
        if (!this.audio) return;
        this.audio.pause();
        this.audio.removeAttribute('src');
        this.audio.load();
        this.audio = null;
    }
}
