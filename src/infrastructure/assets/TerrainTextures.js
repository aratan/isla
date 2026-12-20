/**
 * Adapter: loads downloaded Poly Haven PBR textures (albedo, normal, roughness)
 * for terrain triplanar mapping. Falls back to procedural textures on failure.
 */
import * as THREE from 'three/webgpu';
import { createTerrainTextures } from './ProceduralTextures.js';

const BASE = '/assets/textures';
const SETS = {
    sand: 'aerial_beach_01',
    grass: 'aerial_grass_rock',
    rock: 'rock_face_03',
};

function load(loader, url, srgb) {
    return new Promise((resolve) => {
        loader.load(
            url,
            (tex) => {
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.RepeatWrapping;
                tex.anisotropy = 8;
                if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
                resolve(tex);
            },
            undefined,
            () => resolve(null),
        );
    });
}

export async function loadTerrainTextures() {
    const loader = new THREE.TextureLoader();
    const out = {};
    const keys = Object.keys(SETS);
    const results = await Promise.all(keys.map(async (key) => {
        const name = SETS[key];
        const [map, normal, rough] = await Promise.all([
            load(loader, `${BASE}/${name}_diff_1k.jpg`, true),
            load(loader, `${BASE}/${name}_nor_gl_1k.jpg`, false),
            load(loader, `${BASE}/${name}_rough_1k.jpg`, false),
        ]);
        return { key, map, normal, rough };
    }));

    const fallback = createTerrainTextures();
    results.forEach(({ key, map, normal, rough }) => {
        out[key] = map || fallback[key];
        out[`${key}Normal`] = normal;
        out[`${key}Rough`] = rough;
    });
    // Keep unused procedural textures alive only when used; dispose the rest.
    keys.forEach((k) => { if (out[k] !== fallback[k]) fallback[k].dispose(); });
    return out;
}

export async function loadDayEnvironment(url = '/assets/hdri/sky_day_1k.hdr') {
    const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js');
    const loader = new HDRLoader();
    return new Promise((resolve) => {
        loader.load(
            url,
            (tex) => {
                tex.mapping = THREE.EquirectangularReflectionMapping;
                resolve(tex);
            },
            undefined,
            () => resolve(null),
        );
    });
}
