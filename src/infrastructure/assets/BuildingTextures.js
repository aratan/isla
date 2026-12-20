/**
 * Adapter: loads downloaded Poly Haven CC0 PBR textures for buildings:
 * stone wall (church, house, lighthouse) and wooden planks (church benches).
 * Returns null entries on failure so materials fall back to flat colors.
 */
import * as THREE from 'three/webgpu';

const BASE = '/assets/textures';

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

export async function loadBuildingTextures() {
    const loader = new THREE.TextureLoader();
    const [stoneMap, stoneNormal, stoneRough, woodMap, woodNormal, woodRough] = await Promise.all([
        load(loader, `${BASE}/stone_wall_04_diff_1k.jpg`, true),
        load(loader, `${BASE}/stone_wall_04_nor_gl_1k.jpg`, false),
        load(loader, `${BASE}/stone_wall_04_rough_1k.jpg`, false),
        load(loader, `${BASE}/wood_planks_diff_1k.jpg`, true),
        load(loader, `${BASE}/wood_planks_nor_gl_1k.jpg`, false),
        load(loader, `${BASE}/wood_planks_rough_1k.jpg`, false),
    ]);
    return { stoneMap, stoneNormal, stoneRough, woodMap, woodNormal, woodRough };
}
