/**
 * Entity: one gull circling the island.
 */
export class Gull {
    constructor({ radius, height, speed, phase, direction, bob, bobPhase, flapPhase }) {
        this.radius = radius;
        this.height = height;
        this.speed = speed;
        this.phase = phase;
        this.direction = direction;
        this.bob = bob;
        this.bobPhase = bobPhase;
        this.flapPhase = flapPhase;
    }
}
