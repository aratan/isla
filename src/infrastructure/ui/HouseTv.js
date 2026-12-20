/**
 * Adapter: YouTube player panel for the house TV. Uses the public YouTube
 * IFrame Player API to play/pause, step back or forward 10 s and show the
 * requested video with its playlist. The panel lives over the canvas; the 3D
 * TV set calls toggle() when clicked.
 */
const VIDEO_ID = 'teyObSFHQdw';
const PLAYLIST_ID = 'PLrz4qRZOr2vfL2IAdlCGENpb1ptid8pc';
const SEEK_STEP = 10;

export class HouseTv {
    constructor() {
        this.panel = document.getElementById('tv-panel');
        this.host = document.getElementById('tv-screen');
        this.playBtn = document.getElementById('tv-play');
        this.backBtn = document.getElementById('tv-back');
        this.fwdBtn = document.getElementById('tv-fwd');
        this.closeBtn = document.getElementById('tv-close');
        this.btn = document.getElementById('btn-tv');

        this.open = false;
        this.player = null;
        this.apiPromise = null;
        this.playing = false;
        this.wantPlay = false;

        this._onToggle = () => this.toggle();
        this._onPlay = () => this.togglePlay();
        this._onBack = () => this.seek(-SEEK_STEP);
        this._onFwd = () => this.seek(SEEK_STEP);
        this._onClose = () => this.hide();

        this.btn?.addEventListener('click', this._onToggle);
        this.playBtn?.addEventListener('click', this._onPlay);
        this.backBtn?.addEventListener('click', this._onBack);
        this.fwdBtn?.addEventListener('click', this._onFwd);
        this.closeBtn?.addEventListener('click', this._onClose);
        this._sync();
    }

    toggle() {
        if (this.open) this.hide();
        else this.show();
    }

    show() {
        this.open = true;
        this.panel?.classList.add('visible');
        this._sync();
        this._loadApi();
        if (this.player) {
            this.wantPlay = true;
            this.player.playVideo();
        }
    }

    hide() {
        this.open = false;
        this.panel?.classList.remove('visible');
        this.wantPlay = false;
        try { this.player?.pauseVideo(); } catch { /* player not ready */ }
        this._sync();
    }

    togglePlay() {
        this.wantPlay = !this.playing;
        if (!this.player) return;
        try {
            if (this.playing) {
                this.wantPlay = false;
                this.player.pauseVideo();
            } else {
                this.wantPlay = true;
                this.player.playVideo();
            }
        } catch { /* player not ready */ }
    }

    seek(delta) {
        if (!this.player) return;
        try {
            const now = this.player.getCurrentTime?.() ?? 0;
            this.player.seekTo(Math.max(0, now + delta), true);
        } catch { /* player not ready */ }
    }

    _sync() {
        if (this.btn) this.btn.textContent = this.open ? 'TV: ocultar' : 'TV: ver';
        if (this.playBtn) this.playBtn.textContent = this.playing ? '⏸ Pausar' : '▶ Reproducir';
    }

    _loadApi() {
        if (this.player) return;
        if (window.YT?.Player) {
            this._createPlayer();
            return;
        }
        if (!this.apiPromise) {
            this.apiPromise = new Promise((resolve) => {
                const prev = window.onYouTubeIframeAPIReady;
                window.onYouTubeIframeAPIReady = () => {
                    prev?.();
                    resolve();
                };
                const script = document.createElement('script');
                script.src = 'https://www.youtube.com/iframe_api';
                script.async = true;
                document.head.appendChild(script);
            });
        }
        this.apiPromise.then(() => {
            if (this.open && !this.player) this._createPlayer();
        });
    }

    _createPlayer() {
        if (!this.host || !window.YT?.Player) return;
        this.player = new window.YT.Player('tv-screen', {
            videoId: VIDEO_ID,
            playerVars: {
                list: PLAYLIST_ID,
                rel: 0,
                playsinline: 1,
                enablejsapi: 1,
                origin: window.location.origin,
            },
            events: {
                onReady: (e) => {
                    if (this.wantPlay) e.target.playVideo();
                },
                onStateChange: (e) => {
                    this.playing = e.data === 1;
                    this._sync();
                },
            },
        });
    }

    dispose() {
        this.btn?.removeEventListener('click', this._onToggle);
        this.playBtn?.removeEventListener('click', this._onPlay);
        this.backBtn?.removeEventListener('click', this._onBack);
        this.fwdBtn?.removeEventListener('click', this._onFwd);
        this.closeBtn?.removeEventListener('click', this._onClose);
        try { this.player?.destroy(); } catch { /* already gone */ }
        this.player = null;
    }
}
