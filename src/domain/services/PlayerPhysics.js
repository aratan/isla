/**
 * Domain service: simple player body with gravity and collisions.
 * Pure math, no Three.js. Holds the feet position, falls under gravity onto
 * the ground and slides along walls through the CollisionWorld.
 */
export class PlayerPhysics {
    /**
     * @param collision optional CollisionWorld-like object (resolve/move/isWalkable)
     * @param options { eyeHeight, radius, gravity, jumpSpeed }
     */
    constructor(collision, { eyeHeight = 1.7, radius = 0.45, gravity = 26, jumpSpeed = 8.5 } = {}) {
        this.collision = collision;
        this.eyeHeight = eyeHeight;
        this.radius = radius;
        this.gravity = gravity;
        this.jumpSpeed = jumpSpeed;
        this.x = 0;
        this.y = 0;
        this.z = 0;
        this.vy = 0;
        this.grounded = false;
    }

    /** Teleport the feet to (x, y, z) and reset vertical motion. */
    setPosition(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.vy = 0;
        this.grounded = false;
    }

    /**
     * Advance one physics step.
     * @param dt seconds
     * @param input { moveX, moveZ, jump, groundAt, collide, bounds }
     *   moveX/moveZ: desired horizontal step in metres
     *   groundAt(x, z): floor height under the feet
     *   collide: use the CollisionWorld for horizontal moves (default true)
     *   bounds(x, z): optional clamp applied after the horizontal move
     * @returns { dx, dy, dz } displacement applied to the feet
     */
    step(dt, { moveX = 0, moveZ = 0, jump = false, groundAt, collide = true, bounds = null } = {}) {
        const prevX = this.x;
        const prevY = this.y;
        const prevZ = this.z;

        let nx = this.x;
        let nz = this.z;
        if (moveX !== 0 || moveZ !== 0) {
            if (collide && this.collision) {
                const res = this.collision.move(this.x, this.z, this.x + moveX, this.z + moveZ, this.radius);
                nx = res.x;
                nz = res.z;
            } else {
                nx = this.x + moveX;
                nz = this.z + moveZ;
            }
            if (bounds) {
                const b = bounds(nx, nz);
                nx = b.x;
                nz = b.z;
            }
        }

        const ground = groundAt ? groundAt(nx, nz) : this.y;
        const wasGrounded = this.grounded;

        if (jump && wasGrounded) {
            this.vy = this.jumpSpeed;
            this.grounded = false;
        }
        this.vy -= this.gravity * dt;
        let ny = this.y + this.vy * dt;

        if (ny <= ground) {
            // Hit the floor.
            ny = ground;
            this.vy = 0;
            this.grounded = true;
        } else if (wasGrounded && this.vy <= 0 && ny - ground <= 0.45) {
            // Walked down a small slope: stay glued to the ground.
            ny = ground;
            this.vy = 0;
            this.grounded = true;
        } else {
            this.grounded = false;
        }

        this.x = nx;
        this.y = ny;
        this.z = nz;
        return { dx: this.x - prevX, dy: this.y - prevY, dz: this.z - prevZ };
    }
}
