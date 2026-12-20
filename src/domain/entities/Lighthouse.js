/**
 * Domain entity: a lighthouse with a rotating beam that lights up at night.
 */
export class Lighthouse {
    constructor({ x, y, z, heading }) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.heading = heading;
        this.beamAngle = 0;
    }

    /** Advance the rotating beam. */
    update(dt) {
        this.beamAngle += dt * 0.9; // ~9 seconds per revolution.
    }
}