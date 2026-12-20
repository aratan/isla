/**
 * Adapter: builds a color map for the grass from the island height field.
 * The image covers the terrain bounds (same mapping as Grassworks color maps).
 * Low moist areas are deep green, high or dry patches drift to yellow-green.
 */
import * as THREE from 'three/webgpu';

function clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function mixChannel(a, b, t) {
    return a + (b - a) * t;
}

export function createGrassColorMap(terrain, seed = 1, size = 256) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(size, size);
    const data = image.data;

    const lush = [74, 143, 30]; // #4a8f1e
    const deep = [44, 94, 22]; // #2c5e16
    const dry = [156, 150, 66]; // #9c9642
    const half = terrain.half;
    const span = terrain.size;
    const s = seed * 0.001;

    for (let py = 0; py < size; py++) {
        const v = 1 - py / size;
        const z = (v - 0.5) * span;
        for (let px = 0; px < size; px++) {
            const u = px / size;
            const x = (u - 0.5) * span;

            const h = terrain.heightAt(x, z);
            const n =
                Math.sin(x * 0.043 + s) * Math.cos(z * 0.051 - s * 0.7) * 0.5 +
                Math.sin((x - z) * 0.019 + s * 1.7) * 0.5;

            const dryness = Math.min(1, Math.max(0, (h - 0.8) / 17)) * 0.55 + Math.max(0, n) * 0.28;
            const moist = Math.min(1, Math.max(0, 0.5 - n * 0.5)) * Math.min(1, Math.max(0, (6 - h) / 8));

            const r = mixChannel(mixChannel(lush[0], deep[0], moist * 0.6), dry[0], dryness);
            const g = mixChannel(mixChannel(lush[1], deep[1], moist * 0.6), dry[1], dryness);
            const b = mixChannel(mixChannel(lush[2], deep[2], moist * 0.6), dry[2], dryness);

            const i = (py * size + px) * 4;
            data[i] = clampByte(r);
            data[i + 1] = clampByte(g);
            data[i + 2] = clampByte(b);
            data[i + 3] = 255;
        }
    }

    ctx.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return texture;
}
