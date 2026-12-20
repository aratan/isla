/**
 * Adapter: voice and chat panel for the woman. Microphone input uses the
 * browser SpeechRecognition API (es-ES) when available, with a text field
 * fallback. Replies are spoken with speechSynthesis (TTS). The actual decision
 * is delegated to the callback supplied by the composition root.
 */
const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;

export class WomanVoice {
    constructor({ onSubmit, onPartial } = {}) {
        this.onSubmit = onSubmit;
        this.onPartial = onPartial;

        this.statusEl = document.getElementById('woman-status');
        this.sayEl = document.getElementById('woman-say');
        this.talkBtn = document.getElementById('btn-talk');
        this.input = document.getElementById('woman-input');
        this.sendBtn = document.getElementById('woman-send');

        this.recognition = null;
        this.listening = false;
        this.busy = false;
        this.speaking = false;

        this._onTalk = () => this.toggleListen();
        this._onSend = () => this._sendTyped();
        this._onKey = (e) => { if (e.key === 'Enter') this._sendTyped(); };

        this.talkBtn?.addEventListener('click', this._onTalk);
        this.sendBtn?.addEventListener('click', this._onSend);
        this.input?.addEventListener('keydown', this._onKey);

        if (!SpeechRecognitionCtor) {
            if (this.talkBtn) {
                this.talkBtn.disabled = true;
                this.talkBtn.title = 'Tu navegador no tiene reconocimiento de voz; escribe el texto.';
            }
        }
    }

    setStatus(text) {
        if (this.statusEl) this.statusEl.textContent = text;
    }

    setSay(text) {
        if (this.sayEl) this.sayEl.textContent = text || '';
    }

    setBusy(busy) {
        this.busy = busy;
        if (this.talkBtn) this.talkBtn.disabled = busy || !SpeechRecognitionCtor;
    }

    _sendTyped() {
        const text = (this.input?.value || '').trim();
        if (!text || this.busy) return;
        if (this.input) this.input.value = '';
        this.onSubmit?.(text);
    }

    toggleListen() {
        if (!SpeechRecognitionCtor || this.busy) return;
        if (this.listening) {
            this.recognition?.stop();
            return;
        }
        const rec = new SpeechRecognitionCtor();
        rec.lang = 'es-ES';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        this.recognition = rec;
        rec.onstart = () => {
            this.listening = true;
            this.talkBtn?.classList.add('listening');
            this.setStatus('Mujer: escuchando…');
        };
        rec.onresult = (event) => {
            let finalText = '';
            let partial = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const r = event.results[i];
                if (r.isFinal) finalText += r[0].transcript;
                else partial += r[0].transcript;
            }
            if (partial) this.onPartial?.(partial);
            if (finalText.trim()) {
                const text = finalText.trim();
                this.onPartial?.('');
                this.onSubmit?.(text);
            }
        };
        rec.onerror = () => {
            this.setStatus('Mujer: no se pudo usar el micrófono');
        };
        rec.onend = () => {
            this.listening = false;
            this.talkBtn?.classList.remove('listening');
        };
        try {
            rec.start();
        } catch {
            this.listening = false;
        }
    }

    /** Speak a reply with the browser TTS. Calls onEnd when finished. */
    speak(text, onEnd) {
        if (!text || !('speechSynthesis' in window)) {
            onEnd?.();
            return;
        }
        try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text);
            u.lang = 'es-ES';
            u.rate = 1.0;
            u.pitch = 1.15;
            const voices = window.speechSynthesis.getVoices();
            const es = voices.find((v) => /^es/i.test(v.lang) && /female|mujer|monica|mónica|paulina|helena/i.test(v.name))
                || voices.find((v) => /^es/i.test(v.lang));
            if (es) u.voice = es;
            this.speaking = true;
            u.onend = () => { this.speaking = false; onEnd?.(); };
            u.onerror = () => { this.speaking = false; onEnd?.(); };
            window.speechSynthesis.speak(u);
        } catch {
            onEnd?.();
        }
    }

    dispose() {
        this.talkBtn?.removeEventListener('click', this._onTalk);
        this.sendBtn?.removeEventListener('click', this._onSend);
        this.input?.removeEventListener('keydown', this._onKey);
        try { this.recognition?.abort?.(); } catch { /* ignore */ }
        try { window.speechSynthesis?.cancel?.(); } catch { /* ignore */ }
    }
}
