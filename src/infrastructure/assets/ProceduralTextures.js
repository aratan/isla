/**
 * Adapter: procedural tileable albedo textures (sand, grass, rock) on canvas.
 */
import * as THREE from 'three/webgpu';

function clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function makeTexture({ base, variation, grain, freqs, seed, size = 512 }) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(size, size);
    const data = image.data;

    const r0 = (base >> 16) & 255;
    const g0 = (base >> 8) & 255;
    const b0 = base & 255;

    let s = seed >>> 0;
    const rand = () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 4294967296;
    };

    for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
            const u = x / size;
            // Integer frequencies keep every octave seamless when the texture repeats.
            const tau = Math.PI * 2;
            const n =
                Math.sin((u * freqs[0] + v * freqs[1]) * tau + seed + Math.sin(v * tau * freqs[3]) * 0.7) * 0.44 +
                Math.sin((u * freqs[2] - v * freqs[3]) * tau + seed * 1.7) * 0.3 +
                Math.sin((u * freqs[4] + v * freqs[5]) * tau + seed * 0.31) * 0.16 +
                Math.sin((u * freqs[6] - v * freqs[7]) * tau + seed * 2.3) * 0.1;

            const shade = 1 + variation * n + (rand() - 0.5) * grain;
            const i = (y * size + x) * 4;
            data[i] = clampByte(r0 * shade);
            data[i + 1] = clampByte(g0 * shade);
            data[i + 2] = clampByte(b0 * shade);
            data[i + 3] = 255;
        }
    }

    ctx.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

export function createTerrainTextures() {
    return {
        sand: makeTexture({
            base: 0xd8c39c,
            variation: 0.07,
            grain: 0.18,
            freqs: [3, 2, 7, 4, 13, 9, 19, 17],
            seed: 11,
        }),
        grass: makeTexture({
            base: 0x55763a,
            variation: 0.13,
            grain: 0.24,
            freqs: [2, 3, 5, 1, 11, 7, 17, 13],
            seed: 37,
        }),
        rock: makeTexture({
            base: 0x7d7468,
            variation: 0.22,
            grain: 0.3,
            freqs: [1, 2, 4, 3, 9, 5, 15, 11],
            seed: 73,
        }),
    };
}

export function disposeTerrainTextures(textures) {
    Object.values(textures).forEach((texture) => texture.dispose());
}
