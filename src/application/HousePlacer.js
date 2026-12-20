/**
 * Application: picks the house site on the coast opposite the lighthouse.
 * Pure math, no Three.js.
 */
import { mulberry32 } from './Random.js';

function angleDelta(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
}

export function planHouse(terrain, islandRadius, seed, houseCfg, lighthouse) {
    const rand = mulberry32(seed + 1451);
    const lhAngle = lighthouse ? Math.atan2(lighthouse.z, lighthouse.x) : -Math.PI / 2;
    const opposite = lhAngle + Math.PI;
    const candidates = [];

    for (let i = 0; i < 700; i++) {
        // Fan around the opposite side of the island, with some spread.
        const angle = opposite + (rand() - 0.5) * 1.7;
        const radius = islandRadius * (0.42 + rand() * 0.46);
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = terrain.heightAt(x, z);
        const slope = terrain.slopeAt(x, z);

        if (y < houseCfg.minHeight || y > houseCfg.maxHeight) continue;
        if (slope > houseCfg.maxSlope) continue;

        if (lighthouse) {
            const dx = x - lighthouse.x;
            const dz = z - lighthouse.z;
            if (Math.hypot(dx, dz) < houseCfg.minDistanceFromLighthouse) continue;
        }

        const dev = angleDelta(angle, opposite);
        candidates.push({ x, y, z, score: y * (1 - slope) * 1.6 - dev * 6 });
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];

    return {
        x: best.x,
        y: best.y,
        z: best.z,
        // Local +Z faces outward toward the sea.
        heading: Math.atan2(best.x, best.z),
    };
}
