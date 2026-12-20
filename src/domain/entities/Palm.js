/**
 * Entity: one palm tree placed on the island.
 */
export class Palm {
    constructor({ x, y, z, scale, rotation, tint, frondPhase }) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.scale = scale;
        this.rotation = rotation;
        this.tint = tint;
        this.frondPhase = frondPhase;
    }
}
