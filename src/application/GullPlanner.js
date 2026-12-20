/**
 * Application: plans gull flight paths around the island.
 */
import { Gull } from '../domain/entities/Gull.js';
import { mulberry32 } from './Random.js';

export function planGulls(gullCfg, seed) {
    const rand = mulberry32(seed + 313);
    const gulls = [];

    for (let i = 0; i < gullCfg.count; i++) {
        gulls.push(new Gull({
            radius: gullCfg.minRadius + rand() * (gullCfg.maxRadius - gullCfg.minRadius),
            height: gullCfg.minHeight + rand() * (gullCfg.maxHeight - gullCfg.minHeight),
            speed: gullCfg.minSpeed + rand() * (gullCfg.maxSpeed - gullCfg.minSpeed),
            phase: rand() * Math.PI * 2,
            direction: rand() < 0.5 ? 1 : -1,
            bob: 0.8 + rand() * 2.2,
            bobPhase: rand() * Math.PI * 2,
            flapPhase: rand() * Math.PI * 2,
        }));
    }

    return gulls;
}
