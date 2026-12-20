/**
 * Adapter: procedural equirectangular HDR-like sky texture used as IBL source.
 * WebGPU's EnvironmentNode prefilters it at runtime (PMREM).
 */
import * as THREE from 'three/webgpu';

export function createSkyEnvironmentTexture() {
    const width = 512;
    const height = 256;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Vertical sky-to-sea gradient (top = zenith, middle = horizon).
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0.0, '#1f5fae');
    grad.addColorStop(0.32, '#4f96d6');
    grad.addColorStop(0.47, '#c9e4f4');
    grad.addColorStop(0.5, '#efe6d4');
    grad.addColorStop(0.56, '#3f7f96');
    grad.addColorStop(1.0, '#123345');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Warm sun glow (gives directional highlights on water and foliage).
    const sunX = width * 0.7;
    const sunY = height * 0.24;
    const sun = ctx.createRadialGradient(sunX, sunY, 1, sunX, sunY, 70);
    sun.addColorStop(0, 'rgba(255,248,230,1)');
    sun.addColorStop(0.15, 'rgba(255,236,200,0.85)');
    sun.addColorStop(0.5, 'rgba(255,220,170,0.22)');
    sun.addColorStop(1, 'rgba(255,220,170,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
}
