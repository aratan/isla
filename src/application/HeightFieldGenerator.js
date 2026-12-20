/**
 * Application: procedural island height field (noise + radial falloff).
 * Pure math, returns a Float32Array grid.
 */
import { fbm, smoothstep } from './Random.js';

function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Generates the height grid. Row index iz maps to world z = -half + iz * step.
 * Height is relative to sea level (0).
 */
export function generateHeightField(terrainCfg, seed) {
    const { size, segments, islandRadius, maxHeight, seabedDepth, coastTaper } = terrainCfg;
    const res = segments + 1;
    const heights = new Float32Array(res * res);
    const half = size / 2;
    const step = size / segments;

    for (let iz = 0; iz < res; iz++) {
        const z = -half + iz * step;
        for (let ix = 0; ix < res; ix++) {
            const x = -half + ix * step;

            // Coastline warping: irregular bays and headlands.
            const warp = (fbm(x * 0.0052 + 11.3, z * 0.0052 - 7.1, seed + 7, 3) - 0.5) * 0.62;
            const detailWarp = (fbm(x * 0.017 - 4.2, z * 0.017 + 9.6, seed + 17, 2) - 0.5) * 0.16;
            const dist = Math.hypot(x, z) / islandRadius + warp + detailWarp;

            // 1 inland (centre), 0 in open sea.
            const inland = 1 - smoothstep(0.18, 1.04, dist);

            // Rolling hills + ridged crests + mid-frequency peaks.
            const hills = fbm(x * 0.0105 + 3.7, z * 0.0105 - 1.9, seed + 21, 5);
            const ridge = 1 - Math.abs(fbm(x * 0.019, z * 0.019, seed + 33, 4) * 2 - 1);
            const peaks = fbm(x * 0.031 + 1.1, z * 0.031 - 5.2, seed + 77, 4);
            // Contrast curve: broad valleys and sharper crests.
            const raw = hills * 0.48 + ridge * 0.22 + peaks * 0.3;
            const relief = clamp01((raw - 0.28) * 1.55);

            let elevation =
                maxHeight * Math.pow(inland, coastTaper) * (0.35 + 0.65 * relief) -
                seabedDepth * (1 - inland) *
                    (0.55 + 0.45 * fbm(x * 0.03, z * 0.03, seed + 51, 2));

            // Flatten the first metres above water: wide, gentle sandy beach.
            if (elevation > 0) {
                const flat = smoothstep(0, 3.4, elevation);
                elevation *= 0.22 + 0.78 * flat;
            }

            heights[iz * res + ix] = elevation;
        }
    }

    return heights;
}
