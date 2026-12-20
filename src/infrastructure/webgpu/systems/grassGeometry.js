/**
 * Adapter: geometry for a grass tuft (a few tapered, double-faced blades).
 * Unit height (1). Instance scale sets the final height.
 * uv.y goes 0 (base) → 1 (tip); normals point up for soft meadow lighting.
 */
import * as THREE from 'three/webgpu';

function bladePoint(side, t, halfWidth, bendZ, height, angle) {
    const lx = side * halfWidth;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [lx * cos - bendZ * sin, t * height, lx * sin + bendZ * cos];
}

export function createGrassTuftGeometry({
    blades = 3,
    segments = 2,
    bladeWidth = 0.085,
    bend = 0.32,
} = {}) {
    const positions = [];
    const normals = [];
    const uvs = [];

    // Per-blade: rotation around Y, height and forward lean.
    const variants = [
        { angle: 0.0, height: 1.0, lean: 0.06 },
        { angle: 2.1, height: 0.82, lean: -0.04 },
        { angle: 4.25, height: 0.9, lean: 0.08 },
    ];

    const tri = (p0, u0, v0, p1, u1, v1, p2, u2, v2) => {
        positions.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
        normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        uvs.push(u0, v0, u1, v1, u2, v2);
    };

    for (let b = 0; b < blades; b++) {
        const { angle, height, lean } = variants[b % variants.length];
        const rows = [];

        for (let s = 0; s <= segments; s++) {
            const t = s / segments;
            const halfW = bladeWidth * 0.5 * (1 - t * 0.86);
            const bendZ = bend * t * t + lean;
            if (s === segments) {
                const point = bladePoint(0, t, 0, bendZ, height, angle);
                rows.push({ l: point, r: point, tip: true, t });
            } else {
                rows.push({
                    l: bladePoint(-1, t, halfW, bendZ, height, angle),
                    r: bladePoint(1, t, halfW, bendZ, height, angle),
                    tip: false,
                    t,
                });
            }
        }

        for (let s = 0; s < segments; s++) {
            const a = rows[s];
            const c = rows[s + 1];
            if (c.tip) {
                tri(a.l, 0, a.t, a.r, 1, a.t, c.l, 0.5, c.t);
                tri(a.r, 1, a.t, a.l, 0, a.t, c.l, 0.5, c.t);
            } else {
                tri(a.l, 0, a.t, a.r, 1, a.t, c.r, 1, c.t);
                tri(a.l, 0, a.t, c.r, 1, c.t, c.l, 0, c.t);
                tri(a.r, 1, a.t, a.l, 0, a.t, c.r, 1, c.t);
                tri(a.l, 0, a.t, c.l, 0, c.t, c.r, 1, c.t);
            }
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeBoundingSphere();
    return geometry;
}
