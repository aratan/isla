/**
 * Application: picks the cathedral site at the highest point of the island.
 * Pure math, no Three.js.
 */
const HALF_W = 11.5;
const HALF_L = 14.5;

function footprintRange(terrain, cx, cz, heading) {
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    let min = Infinity;
    let max = -Infinity;
    for (let ix = -3; ix <= 3; ix++) {
        for (let iz = -4; iz <= 4; iz++) {
            const lx = (ix / 3) * HALF_W;
            const lz = (iz / 4) * HALF_L;
            const x = cx + lx * cos + lz * sin;
            const z = cz - lx * sin + lz * cos;
            const h = terrain.heightAt(x, z);
            if (h < min) min = h;
            if (h > max) max = h;
        }
    }
    return { min, max };
}

export function planCathedral(terrain, islandRadius, cfg, house) {
    const limit = islandRadius * 0.62;
    const step = cfg.gridStep;
    let best = null;

    for (let z = -limit; z <= limit; z += step) {
        for (let x = -limit; x <= limit; x += step) {
            const h = terrain.heightAt(x, z);
            const slope = terrain.slopeAt(x, z);
            if (slope > cfg.maxSlope) continue;
            if (!best || h > best.y) best = { x, y: h, z };
        }
    }
    if (!best) return null;

    // Face the facade toward the house side, or outward from the centre.
    const heading = house
        ? Math.atan2(house.x - best.x, house.z - best.z)
        : Math.atan2(best.x, best.z);

    const range = footprintRange(terrain, best.x, best.z, heading);

    return {
        x: best.x,
        y: range.max + 0.05,
        z: best.z,
        heading,
        plinthDepth: range.max - range.min + 3.2,
    };
}
