/**
 * Application: scatters crabs along the sandy beach band.
 * Pure math, no Three.js.
 */
import { mulberry32 } from './Random.js';

export function planCrabs(terrain, crabCfg, islandRadius, seed) {
    const rand = mulberry32(seed + 1601);
    const crabs = [];
    const maxAttempts = crabCfg.count * 90;

    for (let attempt = 0; attempt < maxAttempts && crabs.length < crabCfg.count; attempt++) {
        const angle = rand() * Math.PI * 2;
        const radius = islandRadius * (0.5 + rand() * 0.24);
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = terrain.heightAt(x, z);

        if (y < crabCfg.minHeight || y > crabCfg.maxHeight) continue;
        if (terrain.slopeAt(x, z) > crabCfg.maxSlope) continue;

        let tooClose = false;
        for (let i = 0; i < crabs.length; i++) {
            const dx = crabs[i].x - x;
            const dz = crabs[i].z - z;
            if (dx * dx + dz * dz < 9) { tooClose = true; break; }
        }
        if (tooClose) continue;

        // Shore tangent (counter-clockwise around the island) for sideways walks.
        const len = Math.hypot(x, z) || 1;
        const tx = -z / len;
        const tz = x / len;

        crabs.push({
            x,
            z,
            heading: Math.atan2(x, z),
            tx,
            tz,
            scale: crabCfg.minScale + rand() * (crabCfg.maxScale - crabCfg.minScale),
            speed: crabCfg.minSpeed + rand() * (crabCfg.maxSpeed - crabCfg.minSpeed),
            phase: rand() * Math.PI * 2,
            range: 1.2 + rand() * 2.8,
            tint: rand(),
            clawPhase: rand() * Math.PI * 2,
        });
    }

    return crabs;
}
