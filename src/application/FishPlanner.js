/**
 * Application: plans fish schools in the shallow water around the island.
 * Pure math, no Three.js.
 */
import { mulberry32 } from './Random.js';

export function planFish(terrain, fishCfg, islandRadius, seed) {
    const rand = mulberry32(seed + 2027);
    const seaLevel = terrain.seaLevel;
    const schools = [];
    let jumpsLeft = fishCfg.jumpers;

    for (let s = 0; s < fishCfg.schools; s++) {
        let center = null;
        for (let attempt = 0; attempt < 300 && !center; attempt++) {
            const angle = rand() * Math.PI * 2;
            const radius = Math.min(
                fishCfg.maxRadius,
                Math.max(fishCfg.minRadius, islandRadius * (0.54 + rand() * 0.42)),
            );
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;
            const depth = seaLevel - terrain.heightAt(x, z);
            if (depth < fishCfg.minDepth || depth > fishCfg.maxDepth) continue;
            center = { x, z, depth };
        }
        if (!center) continue;

        const school = {
            x: center.x,
            z: center.z,
            depth: Math.min(center.depth, 3.2),
            fish: [],
        };
        const n = Math.round(fishCfg.minPerSchool + rand() * (fishCfg.maxPerSchool - fishCfg.minPerSchool));
        for (let i = 0; i < n; i++) {
            const jumper = jumpsLeft > 0 && rand() < 0.12;
            if (jumper) jumpsLeft--;
            school.fish.push({
                orbit: 1.1 + rand() * 3.4,
                phase: rand() * Math.PI * 2,
                speed: fishCfg.minSpeed + rand() * (fishCfg.maxSpeed - fishCfg.minSpeed),
                direction: rand() < 0.5 ? 1 : -1,
                depth: 0.16 + rand() * 0.55,
                size: 0.75 + rand() * 0.9,
                tint: rand(),
                tailPhase: rand() * Math.PI * 2,
                jumper,
                jumpPhase: rand(),
                jumpPeriod: 3.5 + rand() * 4.5,
                jumpHeight: 1.0 + rand() * 1.3,
            });
        }
        schools.push(school);
    }

    return schools;
}
