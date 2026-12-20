/**
 * Domain service: lightweight collision world for walking characters.
 * Pure math, no Three.js. Keeps a walker on the terrain surface, out of the
 * sea and outside solid obstacles (oriented boxes and circles).
 */
export class CollisionWorld {
    /**
     * @param terrain object with heightAt(x, z)
     * @param obstacles array of { type: 'box', x, z, halfW, halfD, rot, height? }
     *                  or { type: 'circle', x, z, r }
     * @param options { seaLevel, minGround, islandRadius }
     */
    constructor(terrain, obstacles = [], options = {}) {
        this.terrain = terrain;
        this.obstacles = obstacles.filter(Boolean);
        this.seaLevel = options.seaLevel ?? 0;
        this.minGround = options.minGround ?? 0.35;
        this.maxRadius = options.islandRadius ?? 150;
    }

    groundAt(x, z) {
        return this.terrain.heightAt(x, z);
    }

    /** True when the point is on dry, walkable land. */
    isWalkable(x, z) {
        if (Math.hypot(x, z) > this.maxRadius * 0.97) return false;
        return this.groundAt(x, z) >= this.seaLevel + this.minGround;
    }

    /**
     * Push a circle (x, z, radius) out of every solid obstacle.
     * Optional y (height) skips obstacles whose top is below y, so a high
     * camera can fly over the roofs.
     */
    resolve(x, z, radius = 0.35, y = undefined) {
        let px = x;
        let pz = z;
        for (const o of this.obstacles) {
            if (y !== undefined && o.top !== undefined && y > o.top) continue;
            if (o.type === 'circle') {
                const dx = px - o.x;
                const dz = pz - o.z;
                const min = o.r + radius;
                const d = Math.hypot(dx, dz);
                if (d < min) {
                    if (d < 1e-5) {
                        px = o.x + min;
                    } else {
                        px = o.x + (dx / d) * min;
                        pz = o.z + (dz / d) * min;
                    }
                }
            } else if (o.type === 'box') {
                const cos = Math.cos(o.rot ?? 0);
                const sin = Math.sin(o.rot ?? 0);
                // World -> obstacle local.
                const dx = px - o.x;
                const dz = pz - o.z;
                const lx = dx * cos - dz * sin;
                const lz = dx * sin + dz * cos;
                const hw = o.halfW + radius;
                const hd = o.halfD + radius;
                if (Math.abs(lx) < hw && Math.abs(lz) < hd) {
                    // Push out along the axis of least penetration.
                    const penX = hw - Math.abs(lx);
                    const penZ = hd - Math.abs(lz);
                    let ox = lx;
                    let oz = lz;
                    if (penX < penZ) ox = Math.sign(lx || 1) * hw;
                    else oz = Math.sign(lz || 1) * hd;
                    // Local -> world.
                    px = o.x + ox * cos + oz * sin;
                    pz = o.z - ox * sin + oz * cos;
                }
            }
        }
        return { x: px, z: pz };
    }

    /**
     * Move from (fromX, fromZ) toward (toX, toZ) keeping the walker on dry land
     * and out of obstacles. Tries the full step, then slides on each axis.
     */
    move(fromX, fromZ, toX, toZ, radius = 0.35, y = undefined) {
        let nx = toX;
        let nz = toZ;
        let res = this.resolve(nx, nz, radius, y);
        if (this.isWalkable(res.x, res.z)) return res;
        // Slide along X only.
        res = this.resolve(toX, fromZ, radius, y);
        if (this.isWalkable(res.x, res.z)) return res;
        // Slide along Z only.
        res = this.resolve(fromX, toZ, radius, y);
        if (this.isWalkable(res.x, res.z)) return res;
        return { x: fromX, z: fromZ };
    }
}
