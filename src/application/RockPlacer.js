/**
 * Application: scatters coastal rocks around the shoreline and beach.
 */
import { mulberry32 } from './Random.js';

export function planRocks(terrain, rockCfg, islandRadius, seed) {
    const rand = mulberry32(seed + 211);
    const rocks = [];
    const maxAttempts = rockCfg.count * 80;

    for (let attempt = 0; attempt < maxAttempts && rocks.length < rockCfg.count; attempt++) {
        const angle = rand() * Math.PI * 2;
        const radius = islandRadius * (0.55 + rand() * 0.62);
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = terrain.heightAt(x, z);

        if (y < rockCfg.minHeight || y > rockCfg.maxHeight) continue;

        // Avoid stacking rocks on the same spot.
        let tooClose = false;
        for (let i = 0; i < rocks.length; i++) {
            const dx = rocks[i].x - x;
            const dz = rocks[i].z - z;
            if (dx * dx + dz * dz < 9) { tooClose = true; break; }
        }
        if (tooClose) continue;

        const scale = rockCfg.minScale + rand() * (rockCfg.maxScale - rockCfg.minScale);
        rocks.push({
            x,
            y: y - 0.3 * scale,
            z,
            scale,
            rotation: rand() * Math.PI * 2,
            tilt: (rand() - 0.5) * 0.5,
            tint: 0.74 + rand() * 0.44,
            stretch: 0.75 + rand() * 0.5,
        });
    }

    return rocks;
}
