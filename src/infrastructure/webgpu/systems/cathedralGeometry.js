/**
 * Procedural geometry pieces for the summit cathedral (no materials here).
 * Latin-cross floor plan: long nave with the facade at +Z, a crossing with
 * two transept arms along X, and a shorter chancel at -Z.
 * Local origin is the top of the stone terrace; facade looks toward +Z.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _obj = new THREE.Object3D();

function place(geo, x, y, z, rx = 0, ry = 0, rz = 0) {
    _obj.position.set(x, y, z);
    _obj.rotation.set(rx, ry, rz);
    _obj.scale.set(1, 1, 1);
    _obj.updateMatrix();
    geo.applyMatrix4(_obj.matrix);
    return geo;
}

function merge(parts) {
    const clean = parts.map((g) => {
        const out = g.index ? g.toNonIndexed() : g;
        out.deleteAttribute('uv1');
        return out;
    });
    return mergeGeometries(clean, false);
}

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Main nave: wall centres at x = ±4.85 (inner face ±4.5), length along Z.
const NAVE_X = 4.85;
const FRONT_Z = 9.85;
const BACK_Z = -9.85;
// Crossing and transept arms: centre line z = ARM_Z, outer faces at ARM_Z ± 2.3.
export const CATHEDRAL_DIMS = Object.freeze({
    armZ: -2.6,
    armX: 9.85, // centre of the transept end walls (inner face 9.5)
    armHalfOut: 2.3,
});

const ARM_Z = CATHEDRAL_DIMS.armZ;
const ARM_X = CATHEDRAL_DIMS.armX;
const ARM_Z0 = ARM_Z - CATHEDRAL_DIMS.armHalfOut; // -4.9 outer face of arm side wall
const ARM_Z1 = ARM_Z + CATHEDRAL_DIMS.armHalfOut; // -0.3

const LANCET_Y0 = 3.6;
const LANCET_Y1 = 7.6;
const LANCET_H = LANCET_Y1 - LANCET_Y0;
const LANCET_MID_Y = (LANCET_Y0 + LANCET_Y1) / 2;
const LANCET_HALF_W = 0.7;

/**
 * Nave side wall (along Z at x = ±NAVE_X) from zStart to zEnd, with gothic
 * lancet openings centred at the given z positions.
 */
function buildNaveSideWall(zStart, zEnd, lancetZ) {
    const parts = [];
    const len = zEnd - zStart;
    const midZ = (zStart + zEnd) / 2;
    // Lower and upper solid bands along the whole segment.
    parts.push(place(B(0.7, LANCET_Y0, len), 0, LANCET_Y0 / 2, midZ));
    parts.push(place(B(0.7, 9 - LANCET_Y1, len), 0, (9 + LANCET_Y1) / 2, midZ));
    // Wall between the lancets at window height.
    let prev = zStart;
    for (const z of lancetZ) {
        const a = z - LANCET_HALF_W;
        if (a > prev) parts.push(place(B(0.7, LANCET_H, a - prev), 0, LANCET_MID_Y, (a + prev) / 2));
        prev = z + LANCET_HALF_W;
    }
    if (prev < zEnd) parts.push(place(B(0.7, LANCET_H, zEnd - prev), 0, LANCET_MID_Y, (zEnd + prev) / 2));
    for (const z of lancetZ) {
        // Stone sill under the opening and lead mullions across the glass.
        parts.push(place(B(0.95, 0.2, 1.8), 0, LANCET_Y0 - 0.1, z));
        parts.push(place(B(0.26, LANCET_H, 0.09), 0, LANCET_MID_Y, z));
        parts.push(place(B(0.26, 0.09, 1.4), 0, LANCET_MID_Y, z));
    }
    return parts;
}

export function createCathedralGeometries() {
    // --- Stone structure: walls, facade, gable, towers, buttresses, steps ---
    const stone = [];
    const glass = [];

    // Nave side walls: chancel segment (BACK_Z..ARM_Z0) and front segment (ARM_Z1..FRONT_Z).
    const LANCET_BACK = [-6.6];
    const LANCET_FRONT = [2.2, 6.6];
    for (const sx of [-1, 1]) {
        const wx = sx * NAVE_X;
        for (const p of buildNaveSideWall(BACK_Z, ARM_Z0, LANCET_BACK)) {
            stone.push(place(p, wx, 0, 0));
        }
        for (const p of buildNaveSideWall(ARM_Z1, FRONT_Z, LANCET_FRONT)) {
            stone.push(place(p, wx, 0, 0));
        }
        for (const z of [...LANCET_BACK, ...LANCET_FRONT]) {
            // Glass sits inside the wall thickness, visible from inside and outside.
            glass.push(place(B(0.16, LANCET_H, 1.4), wx, LANCET_MID_Y, z));
        }

        // Transept arm: side walls along X and an end wall with a lancet.
        const sideLen = ARM_X - NAVE_X; // 5.0, from nave wall centre to end-wall centre
        const sideCx = (NAVE_X + ARM_X) / 2;
        for (const zc of [ARM_Z0 + 0.35, ARM_Z1 - 0.35]) {
            stone.push(place(B(sideLen, 9, 0.7), sx * sideCx, 4.5, zc));
        }
        // End wall (along Z at x = ±ARM_X) with a lancet at ARM_Z.
        const ex = sx * ARM_X;
        const rowLen = ARM_Z1 - ARM_Z0; // 4.6
        const rowMid = ARM_Z;
        const holeA = ARM_Z - LANCET_HALF_W; // -3.3
        const holeB = ARM_Z + LANCET_HALF_W; // -1.9
        stone.push(place(B(0.7, LANCET_Y0, rowLen), ex, LANCET_Y0 / 2, rowMid));
        stone.push(place(B(0.7, 9 - LANCET_Y1, rowLen), ex, (9 + LANCET_Y1) / 2, rowMid));
        stone.push(place(B(0.7, LANCET_H, holeA - ARM_Z0), ex, LANCET_MID_Y, (ARM_Z0 + holeA) / 2));
        stone.push(place(B(0.7, LANCET_H, ARM_Z1 - holeB), ex, LANCET_MID_Y, (holeB + ARM_Z1) / 2));
        stone.push(place(B(0.95, 0.2, 1.8), ex, LANCET_Y0 - 0.1, ARM_Z));
        stone.push(place(B(0.26, LANCET_H, 0.09), ex, LANCET_MID_Y, ARM_Z));
        stone.push(place(B(0.26, 0.09, 1.4), ex, LANCET_MID_Y, ARM_Z));
        glass.push(place(B(0.16, LANCET_H, 1.4), ex, LANCET_MID_Y, ARM_Z));

        // Transept gable above the end wall, matching the arm roof slope.
        const armGableShape = new THREE.Shape();
        armGableShape.moveTo(-CATHEDRAL_DIMS.armHalfOut, 0);
        armGableShape.lineTo(CATHEDRAL_DIMS.armHalfOut, 0);
        armGableShape.lineTo(0, 1.655);
        armGableShape.closePath();
        const armGable = new THREE.ExtrudeGeometry(armGableShape, { depth: 0.7, bevelEnabled: false });
        armGable.translate(0, 0, -0.35);
        armGable.rotateY(Math.PI / 2);
        stone.push(place(armGable, ex, 9, ARM_Z));

        // Facade walls, towers, door jambs and buttresses (nave only).
        stone.push(place(B(3.5, 9, 0.7), sx * 3.45, 4.5, FRONT_Z));
        stone.push(place(B(3.6, 17, 3.6), sx * 5.4, 8.5, 8.2));
        stone.push(place(B(4.0, 0.5, 4.0), sx * 5.4, 16.95, 8.2));
        stone.push(place(B(0.35, 6.2, 0.9), sx * 1.87, 3.1, 10.0));
        for (const z of [-7, 3.5, 7]) {
            stone.push(place(B(0.7, 7.5, 1.0), sx * 5.55, 3.75, z));
        }
    }
    // Chancel back wall (altar wall) and facade centre.
    stone.push(place(B(10.4, 9, 0.7), 0, 4.5, BACK_Z));
    stone.push(place(B(3.4, 3, 0.7), 0, 7.5, FRONT_Z));
    stone.push(place(B(4.1, 0.35, 0.9), 0, 6.25, 10.0));

    const shape = new THREE.Shape();
    shape.moveTo(-5.2, 0);
    shape.lineTo(5.2, 0);
    shape.lineTo(0, 3.4);
    shape.closePath();
    const gable = new THREE.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: false });
    gable.translate(0, 0, -0.35);
    stone.push(place(gable, 0, 9, FRONT_Z));

    for (let i = 0; i < 3; i++) {
        stone.push(place(B(7, 0.3, 0.75), 0, -0.15 - i * 0.3, 14.7 + i * 0.7));
    }
    stone.push(place(new THREE.TorusGeometry(1.25, 0.14, 8, 28), 0, 7.5, 10.24));
    const stoneGeo = merge(stone);

    // --- Roofs, spires and tower caps ---
    // Nave gable roof (ridge along Z) plus two transept roofs (ridge along X).
    const angle = Math.atan2(3.5, 5.5);
    const armRoofAngle = Math.atan2(1.655, 2.6);
    const armSlabLen = Math.hypot(2.6, 1.655);
    const armRoofY = 10.65 - 0.8275;
    const armRoofX = (5.2 + 10.7) / 2; // spans from x 5.2 to 10.7 (overhang)
    const armRoofLen = 10.7 - 5.2;
    const roofParts = [
        place(B(6.6, 0.36, 21), 2.75, 10.75, 0, 0, 0, -angle),
        place(B(6.6, 0.36, 21), -2.75, 10.75, 0, 0, 0, angle),
        place(new THREE.ConeGeometry(2.95, 7.5, 8), 5.4, 20.6, 8.2),
        place(new THREE.ConeGeometry(2.95, 7.5, 8), -5.4, 20.6, 8.2),
    ];
    for (const sx of [-1, 1]) {
        roofParts.push(place(B(armRoofLen, 0.36, armSlabLen), sx * armRoofX, armRoofY, ARM_Z + 1.3, armRoofAngle, 0, 0));
        roofParts.push(place(B(armRoofLen, 0.36, armSlabLen), sx * armRoofX, armRoofY, ARM_Z - 1.3, -armRoofAngle, 0, 0));
    }
    const roofGeo = merge(roofParts);

    const darkGeo = merge([
        place(B(1.8, 2.6, 0.25), 5.4, 13.4, 10.06),
        place(B(1.8, 2.6, 0.25), -5.4, 13.4, 10.06),
    ]);

    // --- Stained glass: tower lancets and rose window (nave/transept glass added above) ---
    const glassParts = [...glass];
    for (const sx of [-1, 1]) {
        glassParts.push(place(B(0.9, 3.4, 0.16), sx * 5.4, 5.4, 10.03));
    }
    glassParts.push(place(new THREE.CircleGeometry(1.15, 32), 0, 7.5, 10.26));
    const glassGeo = merge(glassParts);

    // --- Open wooden doors (static, swung outward) ---
    const leafL = B(1.7, 5.7, 0.16).translate(0.85, 0, 0);
    const leafR = B(1.7, 5.7, 0.16).translate(-0.85, 0, 0);
    const woodGeo = merge([
        place(leafL, -1.78, 2.85, 10.1, 0, -1.95, 0),
        place(leafR, 1.78, 2.85, 10.1, 0, 1.95, 0),
    ]);

    // --- Floor covering the whole cross (nave + both transept arms) ---
    const floorParts = [place(B(9.6, 0.2, 19.6), 0, 0.1, 0)];
    for (const sx of [-1, 1]) {
        floorParts.push(place(B(5.4, 0.2, 3.6), sx * 7.1, 0.1, ARM_Z));
    }
    const floorGeo = merge(floorParts);

    // --- Altar platform, table, tabernacle and crosses (gold trim separate) ---
    const altarStoneGeo = merge([
        place(B(6.4, 0.4, 3.2), 0, 0.2, -7.7),
        place(B(3.0, 1.0, 1.1), 0, 0.9, -7.7),
    ]);

    const gold = [
        place(B(3.0, 0.95, 0.08), 0, 0.88, -7.11),
        place(B(0.8, 1.0, 0.5), 0, 0.9, -9.15),
        place(B(0.18, 1.5, 0.14), 0, 2.15, -7.7),
        place(B(0.95, 0.18, 0.14), 0, 2.45, -7.7),
        place(B(0.34, 2.8, 0.3), 0, 13.6, 10.0),
        place(B(1.6, 0.32, 0.3), 0, 14.15, 10.0),
    ];
    for (const sx of [-1, 1]) {
        gold.push(place(B(0.2, 1.6, 0.2), sx * 5.4, 25.05, 8.2));
        gold.push(place(B(0.9, 0.2, 0.2), sx * 5.4, 25.4, 8.2));
    }
    const goldGeo = merge(gold);

    // --- Pew bench (instanced): back toward +Z, worshippers face the altar (-Z) ---
    const bench = merge([
        place(B(2.3, 0.12, 0.5), 0, 0.55, 0),
        place(B(2.3, 0.75, 0.1), 0, 0.98, 0.24),
        place(B(0.12, 0.55, 0.5), -0.95, 0.275, 0),
        place(B(0.12, 0.55, 0.5), 0.95, 0.275, 0),
        place(B(2.2, 0.08, 0.22), 0, 0.16, -0.42),
    ]);

    // --- Interior ceiling closes the gap between wall tops and the roof ---
    const ceilingGeo = merge([
        place(B(9.7, 0.24, 19.7), 0, 8.95, 0),
        place(B(5.3, 0.24, 3.6), 7.15, 8.95, ARM_Z),
        place(B(5.3, 0.24, 3.6), -7.15, 8.95, ARM_Z),
    ]);

    // --- Two hanging chandeliers with candles and flames ---
    const CHANDELIER_Z = [2.4, ARM_Z];
    const RING_Y = 6.6;
    const RING_R = 1.05;
    const CANDLES = 8;
    const chandelierParts = [];
    const chandelierFlames = [];
    for (const z of CHANDELIER_Z) {
        chandelierParts.push(place(new THREE.TorusGeometry(RING_R, 0.075, 8, 24), 0, RING_Y, z, Math.PI / 2, 0, 0));
        chandelierParts.push(place(new THREE.CylinderGeometry(0.03, 0.03, 8.83 - RING_Y, 6), 0, (8.83 + RING_Y) / 2, z));
        for (let k = 0; k < CANDLES; k++) {
            const a = (k / CANDLES) * Math.PI * 2;
            const cx = Math.cos(a) * RING_R;
            const cz = z + Math.sin(a) * RING_R;
            chandelierParts.push(place(new THREE.CylinderGeometry(0.05, 0.075, 0.34, 6), cx, RING_Y + 0.2, cz));
            chandelierFlames.push(place(new THREE.SphereGeometry(0.07, 6, 5), cx, RING_Y + 0.44, cz));
        }
    }
    const chandelierGeo = merge(chandelierParts);
    const chandelierFlameGeo = merge(chandelierFlames);

    const plinth = new THREE.BoxGeometry(1, 1, 1);
    const candle = new THREE.SphereGeometry(0.055, 6, 5);
    const candleStick = new THREE.CylinderGeometry(0.05, 0.09, 0.55, 8);
    candleStick.translate(0, 0.28, 0);

    return {
        plinth, stoneGeo, roofGeo, darkGeo, glassGeo, woodGeo,
        floorGeo, altarStoneGeo, goldGeo, bench, candle, candleStick,
        ceilingGeo, chandelierGeo, chandelierFlameGeo,
    };
}
