/**
 * TSL helpers: world-space triplanar stone and wood materials for buildings.
 * Textures repeat by world meters, so merged geometry needs no UV tuning.
 */
import * as THREE from 'three/webgpu';
import {
    color, float, positionWorld, mx_noise_float, triplanarTexture, texture, vec3,
} from 'three/tsl';

export function triTexture(tex, scale) {
    return triplanarTexture(texture(tex), null, null, float(scale));
}

function buildSurface(textures, kind, { fallbackColor, tint = [1, 1, 1], scale, roughness }) {
    const mat = new THREE.MeshStandardNodeMaterial({ roughness, metalness: 0 });
    const grime = mx_noise_float(positionWorld.mul(0.85)).mul(0.14).add(0.9);
    const map = textures?.[`${kind}Map`];
    const roughMap = textures?.[`${kind}Rough`];
    if (map) {
        mat.colorNode = triTexture(map, scale).rgb.mul(vec3(...tint)).mul(grime);
    } else {
        mat.colorNode = color(fallbackColor).mul(vec3(...tint)).mul(grime);
    }
    if (roughMap) {
        mat.roughnessNode = triTexture(roughMap, scale).r.clamp(0.35, 1.0);
    }
    return mat;
}

export function createStoneMaterial(textures, options) {
    return buildSurface(textures, 'stone', { scale: 0.42, roughness: 0.9, ...options });
}

export function createWoodMaterial(textures, options) {
    return buildSurface(textures, 'wood', { scale: 0.9, roughness: 0.72, ...options });
}
