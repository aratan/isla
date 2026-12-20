/**
 * Application: scatters palm trees on valid terrain (beach and lower slopes).
 */
import { Palm } from '../domain/entities/Palm.js';
import { mulberry32 } from './Random.js';

export function planPalms(terrain, palmCfg, islandRadius, seed) {
    const rand = mulberry32(seed + 101);
    const palms = [];
    const maxAttempts = palmCfg.count * 40;

    for (let attempt = 0; attempt < maxAttempts && palms.length < palmCfg.count; attempt++) {
        const angle = rand() * Math.PI * 2;
        const radius = Math.sqrt(rand()) * islandRadius * 0.92;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = terrain.heightAt(x, z);

        if (y < palmCfg.minHeight || y > palmCfg.maxHeight) continue;
        if (terrain.slopeAt(x, z) > palmCfg.maxSlope) continue;

        // Keep a little separation between trunks.
        let tooClose = false;
        for (let i = 0; i < palms.length; i++) {
            const dx = palms[i].x - x;
            const dz = palms[i].z - z;
            if (dx * dx + dz * dz < 16) { tooClose = true; break; }
        }
        if (tooClose) continue;

        const tint = [
            0.82 + rand() * 0.36,
            0.86 + rand() * 0.3,
            0.78 + rand() * 0.32,
        ];

        palms.push(new Palm({
            x,
            y: y - 0.2,
            z,
            scale: palmCfg.minTrunk + rand() * (palmCfg.maxTrunk - palmCfg.minTrunk),
            rotation: rand() * Math.PI * 2,
            tint,
            frondPhase: rand() * Math.PI * 2,
        }));
    }

    return palms;
}
