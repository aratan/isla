/**
 * Application: picks a flat spot near the house for a natural tide pool.
 * Pure math, no Three.js.
 */
import { mulberry32 } from './Random.js';

export function planPool(terrain, house) {
    if (!house) return null;
    const rand = mulberry32(9917);
    let best = null;

    for (let i = 0; i < 500; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = 9 + rand() * 9;
        const x = house.x + Math.cos(angle) * dist;
        const z = house.z + Math.sin(angle) * dist;
        const y = terrain.heightAt(x, z);
        if (y < 0.9 || y > 6) continue;
        const slope = terrain.slopeAt(x, z);
        if (slope > 0.1) continue;
        // Prefer the lowest, flattest spot closest to the house.
        const score = y * 0.6 + slope * 40 + dist * 0.25;
        if (!best || score < best.score) best = { x, y, z, score };
    }

    if (!best) {
        // Fallback: step outward from the house toward the sea.
        const dx = Math.sin(house.heading);
        const dz = Math.cos(house.heading);
        const x = house.x + dx * 11;
        const z = house.z + dz * 11;
        best = { x, y: terrain.heightAt(x, z), z };
    }

    return { x: best.x, y: best.y, z: best.z, radius: 2.1 };
}
