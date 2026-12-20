/**
 * Adapter: minimal on-screen controls (pause, time of day, sound, camera).
 * Wires DOM events to callbacks and reflects state in button labels.
 */
export class OverlayControls {
    constructor(handlers) {
        this.handlers = handlers;
        this.dragging = false;

        this.pauseBtn = document.getElementById('btn-pause');
        this.soundBtn = document.getElementById('btn-sound');
        this.cameraBtn = document.getElementById('btn-camera');
        this.houseBtn = document.getElementById('btn-house');
        this.churchBtn = document.getElementById('btn-church');
        this.poolBtn = document.getElementById('btn-pool');
        this.enterHouseBtn = document.getElementById('btn-enter-house');
        this.enterLighthouseBtn = document.getElementById('btn-enter-lighthouse');
        this.slider = document.getElementById('time-slider');

        this._onPause = () => handlers.onTogglePause();
        this._onSound = () => handlers.onToggleSound();
        this._onCamera = () => handlers.onToggleCamera();
        this._onHouse = () => handlers.onToggleHouse?.();
        this._onChurch = () => handlers.onToggleChurch?.();
        this._onPool = () => handlers.onSplashPool?.();
        this._onEnterHouse = () => handlers.onToggleEnterHouse?.();
        this._onEnterLighthouse = () => handlers.onToggleEnterLighthouse?.();
        this._onInput = () => handlers.onTimeChange(parseFloat(this.slider.value));
        this._onDown = () => { this.dragging = true; };
        this._onUp = () => { this.dragging = false; };

        this.pauseBtn?.addEventListener('click', this._onPause);
        this.soundBtn?.addEventListener('click', this._onSound);
        this.cameraBtn?.addEventListener('click', this._onCamera);
        this.houseBtn?.addEventListener('click', this._onHouse);
        this.churchBtn?.addEventListener('click', this._onChurch);
        this.poolBtn?.addEventListener('click', this._onPool);
        this.enterHouseBtn?.addEventListener('click', this._onEnterHouse);
        this.enterLighthouseBtn?.addEventListener('click', this._onEnterLighthouse);
        this.slider?.addEventListener('input', this._onInput);
        this.slider?.addEventListener('pointerdown', this._onDown);
        addEventListener('pointerup', this._onUp);
    }

    setPaused(paused) {
        if (this.pauseBtn) this.pauseBtn.textContent = paused ? 'Reanudar' : 'Pausa';
    }

    setSound(on) {
        if (this.soundBtn) this.soundBtn.textContent = on ? 'Sonido: sí' : 'Sonido: no';
    }

    setCamera(auto) {
        if (this.cameraBtn) this.cameraBtn.textContent = auto ? 'Cámara: paseo' : 'Cámara: libre';
    }

    setHouse(open) {
        if (this.houseBtn) this.houseBtn.textContent = open ? 'Casa: abierta' : 'Casa: cerrada';
    }

    setChurch(inside) {
        if (this.churchBtn) this.churchBtn.textContent = inside ? 'Iglesia: salir' : 'Iglesia: entrar';
    }

    setInsideHouse(inside) {
        if (this.enterHouseBtn) this.enterHouseBtn.textContent = inside ? 'Casa: salir' : 'Casa: entrar';
    }

    setInsideLighthouse(inside) {
        if (this.enterLighthouseBtn) this.enterLighthouseBtn.textContent = inside ? 'Faro: salir' : 'Faro: entrar';
    }

    setTime(fraction) {
        if (this.slider && !this.dragging) this.slider.value = String(fraction);
    }

    dispose() {
        this.pauseBtn?.removeEventListener('click', this._onPause);
        this.soundBtn?.removeEventListener('click', this._onSound);
        this.cameraBtn?.removeEventListener('click', this._onCamera);
        this.houseBtn?.removeEventListener('click', this._onHouse);
        this.churchBtn?.removeEventListener('click', this._onChurch);
        this.poolBtn?.removeEventListener('click', this._onPool);
        this.enterHouseBtn?.removeEventListener('click', this._onEnterHouse);
        this.enterLighthouseBtn?.removeEventListener('click', this._onEnterLighthouse);
        this.slider?.removeEventListener('input', this._onInput);
        this.slider?.removeEventListener('pointerdown', this._onDown);
        removeEventListener('pointerup', this._onUp);
    }
}
