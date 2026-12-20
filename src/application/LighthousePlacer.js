/**
 * Application: picks a lighthouse site on a coastal headland.
 * Pure math, no Three.js.
 */
import { mulberry32 } from './Random.js';

/**
 * Finds a point near the coast with decent elevation and gentle slope,
 * facing the sea. Returns null if nothing suitable exists.
 */
export function planLighthouse(terrain, islandRadius, seed) {
    const rand = mulberry32(seed + 917);
    const candidates = [];

    // Sample the coast band and pick the highest, flattest spot.
    for (let i = 0; i < 400; i++) {
        const angle = rand() * Math.PI * 2;
        const radius = islandRadius * (0.42 + rand() * 0.5);
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = terrain.heightAt(x, z);
        const slope = terrain.slopeAt(x, z);

        // Want: above the beach, below the peaks, not on a cliff.
        if (y < 6 || y > 22 || slope > 0.28) continue;
        candidates.push({ x, y, z, score: y * (1 - slope) });
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];

    return {
        x: best.x,
        y: best.y,
        z: best.z,
        // Face the beam toward the sea (outward from island centre).
        heading: Math.atan2(best.z, best.x),
    };
}