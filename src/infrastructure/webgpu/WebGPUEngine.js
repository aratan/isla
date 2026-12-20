/**
 * Adapter: Three.js WebGPU renderer (auto-falls back to WebGL2 backend).
 */
import * as THREE from 'three/webgpu';

export class WebGPUEngine {
    constructor() {
        const hasWebGPU = typeof navigator !== 'undefined' && navigator.gpu;
        this.renderer = new THREE.WebGPURenderer({
            antialias: true,
            powerPreference: 'high-performance',
            forceWebGL: !hasWebGPU,
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;
        this.renderer.shadowMap.enabled = true;
    }

    async init() {
        await this.renderer.init();
        document.body.appendChild(this.renderer.domElement);
    }

    setAnimationLoop(callback) {
        this.renderer.setAnimationLoop(callback);
    }

    setSize(width, height) {
        this.renderer.setSize(width, height);
    }

    setPixelRatio(ratio) {
        this.renderer.setPixelRatio(ratio);
    }

    getDomElement() {
        return this.renderer.domElement;
    }

    dispose() {
        this.renderer.setAnimationLoop(null);
        this.renderer.dispose();
    }
}
