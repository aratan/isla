/**
 * Domain entity: an interactive coastal house on the island.
 * Pure state: position, heading and open/closed interaction state.
 */
export class House {
    constructor({ x, y, z, heading }) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.heading = heading;
        this.open = false;
        this.doorAngle = 0;
    }

    /** Toggle the house: door, warm lights and chimney smoke. */
    toggle() {
        this.open = !this.open;
        return this.open;
    }

    /** Ease the door toward its target angle. */
    update(dt) {
        const target = this.open ? 1.45 : 0;
        const k = 1 - Math.exp(-dt * 4.5);
        this.doorAngle += (target - this.doorAngle) * k;
        return this.doorAngle;
    }
}
