/**
 * Application: scatters low shrubs across grassy slopes of the island.
 */
import { mulberry32 } from './Random.js';

export function planShrubs(terrain, shrubCfg, islandRadius, seed) {
    const rand = mulberry32(seed + 307);
    const shrubs = [];
    const maxAttempts = shrubCfg.count * 60;

    for (let attempt = 0; attempt < maxAttempts && shrubs.length < shrubCfg.count; attempt++) {
        const angle = rand() * Math.PI * 2;
        const radius = Math.sqrt(rand()) * islandRadius * 0.88;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = terrain.heightAt(x, z);

        if (y < shrubCfg.minHeight || y > shrubCfg.maxHeight) continue;
        if (terrain.slopeAt(x, z) > shrubCfg.maxSlope) continue;

        let tooClose = false;
        for (let i = 0; i < shrubs.length; i++) {
            const dx = shrubs[i].x - x;
            const dz = shrubs[i].z - z;
            if (dx * dx + dz * dz < 6.5) { tooClose = true; break; }
        }
        if (tooClose) continue;

        shrubs.push({
            x,
            y: y - 0.15,
            z,
            scale: shrubCfg.minScale + rand() * (shrubCfg.maxScale - shrubCfg.minScale),
            rotation: rand() * Math.PI * 2,
            tint: 0.78 + rand() * 0.42,
        });
    }

    return shrubs;
}
