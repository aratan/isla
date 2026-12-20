/**
 * Procedural geometry pieces for the coastal house (no materials here).
 * Walls are built from pieces around real openings (door and windows) so the
 * interior is visible when the door opens or at night through the windows.
 * A lower side annex on -X holds the bedroom (with a bed).
 * Geometry uses house-local coordinates: y = 0 is the house base.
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

export const HOUSE_DIMS = Object.freeze({
    foundationY: 0.25,
    wallY: 0, // walls geometry already uses house-local Y
    wallH: 2.8,
    wallW: 5.8,
    wallD: 4.4,
    roofY: 4.45,
    chimneyX: -1.6,
    chimneyY: 5.25,
    chimneyZ: -0.6,
    chimneyTop: 6.15,
    doorX: -0.62,
    doorY: 1.55,
    doorZ: 2.26,
    doorW: 1.05,
    doorH: 2.05,
    frontWindowX: 1.7,
    windowY: 2.25,
    sideX: 2.91,
    // Bedroom annex on the -X side (wall centres / interior bounds).
    annexCx: -4.2, // centre of the annex along X (interior -5.5 .. -2.9)
    annexEndX: -5.61, // centre of the annex end wall
    annexFrontZ: 1.31, // centre of the annex front wall
    annexZ0: -2.2,
    annexZ1: 1.42,
    annexWallTop: 3.3,
    annexRidgeY: 4.41,
    bedX: -4.75,
    bedZ: -1.05,
});

const WALL_HALF_W = 2.9;
const WALL_HALF_D = 2.2;
const WALL_THICK = 0.22;
const WALL_Y0 = 0.5;
const WALL_TOP = 3.3;
const FLOOR_TOP = 0.58;

// Openings in wall-local coordinates (u = along the wall, centered at 0).
const DOOR_HOLE = { u0: -0.64, u1: 0.45, y0: WALL_Y0, y1: 2.6 };
const FRONT_WINDOW_HOLES = [
    { u0: 1.22, u1: 2.18, y0: 1.75, y1: 2.75 },
    { u0: -2.18, u1: -1.22, y0: 1.75, y1: 2.75 },
];
const SIDE_WINDOW_HOLE = { u0: -0.78, u1: 0.18, y0: 1.75, y1: 2.75 };
// Doorway from the main room into the bedroom annex (on the -X wall).
const ANNEX_DOOR_HOLE = { u0: -0.9, u1: 0.1, y0: WALL_Y0, y1: 2.6 };

/** Wall slab pieces with rectangular holes. Local: x along wall, y up, z thickness. */
function buildWallPieces(width, y0, y1, holes) {
    const sorted = [...holes].sort((a, b) => a.u0 - b.u0);
    const pieces = [];
    const add = (u0, u1, py0, py1) => {
        if (u1 - u0 < 0.001 || py1 - py0 < 0.001) return;
        pieces.push(
            B(u1 - u0, py1 - py0, WALL_THICK).translate((u0 + u1) / 2, (py0 + py1) / 2, 0),
        );
    };

    let cursor = -width / 2;
    for (const hole of sorted) {
        if (hole.u0 > cursor) add(cursor, hole.u0, y0, y1);
        if (hole.y0 > y0) add(hole.u0, hole.u1, y0, hole.y0);
        if (hole.y1 < y1) add(hole.u0, hole.u1, hole.y1, y1);
        cursor = Math.max(cursor, hole.u1);
    }
    add(cursor, width / 2, y0, y1);
    return pieces;
}

export function createHouseGeometries() {
    const d = HOUSE_DIMS;
    // Main foundation plus the annex slab (both centered on y = 0; system adds position.y).
    const foundation = merge([
        place(B(6.4, 0.5, 5.0), 0, 0, 0),
        place(B(3.5, 0.5, 4.1), d.annexCx, 0, -0.45),
    ]);

    // --- Walls with real openings ---
    const frontWidth = 2 * WALL_HALF_W - 2 * WALL_THICK;
    const sideLength = 2 * WALL_HALF_D;
    const frontZ = WALL_HALF_D - WALL_THICK / 2;
    const sideX = WALL_HALF_W - WALL_THICK / 2;
    const wallParts = [];

    for (const g of buildWallPieces(frontWidth, WALL_Y0, WALL_TOP, [DOOR_HOLE, ...FRONT_WINDOW_HOLES])) {
        wallParts.push(place(g, 0, 0, frontZ));
    }
    for (const g of buildWallPieces(frontWidth, WALL_Y0, WALL_TOP, [])) {
        wallParts.push(place(g, 0, 0, -frontZ));
    }
    // Right wall (+X) keeps its window; left wall (-X) opens a doorway into the annex.
    for (const g of buildWallPieces(sideLength, WALL_Y0, WALL_TOP, [SIDE_WINDOW_HOLE])) {
        wallParts.push(place(g, sideX, 0, 0, 0, Math.PI / 2, 0));
    }
    for (const g of buildWallPieces(sideLength, WALL_Y0, WALL_TOP, [ANNEX_DOOR_HOLE])) {
        wallParts.push(place(g, -sideX, 0, 0, 0, -Math.PI / 2, 0));
    }

    // --- Bedroom annex walls (on -X) ---
    const ax = d.annexCx;
    // Back wall aligned with the main back wall.
    wallParts.push(place(B(3.14, WALL_TOP - WALL_Y0, WALL_THICK), ax - 0.12, (WALL_Y0 + WALL_TOP) / 2, -frontZ));
    // End wall (far left).
    wallParts.push(place(
        B(WALL_THICK, WALL_TOP - WALL_Y0, d.annexZ1 - d.annexZ0),
        d.annexEndX, (WALL_Y0 + WALL_TOP) / 2, (d.annexZ0 + d.annexZ1) / 2,
    ));
    // Front wall of the bedroom: one large rectangular glass wall.
    const annexGlassHole = { u0: -1.1, u1: 1.1, y0: 1.0, y1: 2.65 };
    for (const g of buildWallPieces(3.14, WALL_Y0, WALL_TOP, [annexGlassHole])) {
        wallParts.push(place(g, ax - 0.12, 0, d.annexFrontZ));
    }
    // Wooden frame and mullions around the glass wall.
    const gx = ax - 0.12;
    const gz = d.annexFrontZ;
    const annexGlassFrame = merge([
        place(B(2.34, 0.1, 0.18), gx, 1.0, gz),
        place(B(2.34, 0.1, 0.18), gx, 2.65, gz),
        place(B(0.1, 1.75, 0.18), gx - 1.15, 1.825, gz),
        place(B(0.1, 1.75, 0.18), gx + 1.15, 1.825, gz),
        place(B(0.07, 1.65, 0.1), gx, 1.825, gz),
    ]);
    const annexGlass = B(2.2, 1.65, 0.06).translate(gx, 1.825, gz);
    // Gable triangles above the annex front and back walls.
    const annexGableShape = new THREE.Shape();
    annexGableShape.moveTo(-1.57, 0);
    annexGableShape.lineTo(1.57, 0);
    annexGableShape.lineTo(0, d.annexRidgeY - d.annexWallTop);
    annexGableShape.closePath();
    for (const gz of [d.annexFrontZ, -frontZ]) {
        const g = new THREE.ExtrudeGeometry(annexGableShape, { depth: WALL_THICK, bevelEnabled: false });
        g.translate(0, 0, -WALL_THICK / 2);
        wallParts.push(place(g, ax - 0.12, WALL_TOP, gz));
    }
    const walls = merge(wallParts);

    // Hipped 4-sided roof, stretched to the wall footprint.
    const roof = new THREE.ConeGeometry(4.6, 2.35, 4, 1);
    roof.rotateY(Math.PI / 4);
    roof.scale(1, 1, 0.8);

    // Annex gable roof (ridge along Z, lower than the main roof).
    const annexAngle = Math.atan2(1.11, 1.75);
    const annexSlab = Math.hypot(1.75, 1.11);
    const annexRoofX = ax - 0.12;
    const annexRoofY = d.annexRidgeY - 0.555;
    const annexRoof = merge([
        place(B(annexSlab, 0.28, 3.95), annexRoofX + 0.875, annexRoofY, (d.annexZ0 + d.annexZ1) / 2 - 0.1, 0, 0, -annexAngle),
        place(B(annexSlab, 0.28, 3.95), annexRoofX - 0.875, annexRoofY, (d.annexZ0 + d.annexZ1) / 2 - 0.1, 0, 0, annexAngle),
    ]);

    // Chimney with cap.
    const chimney = merge([
        place(B(0.72, 1.9, 0.72), 0, 0, 0),
        place(B(0.92, 0.14, 0.92), 0, 1.0, 0),
        place(B(0.3, 0.28, 0.3), 0, 1.2, 0),
    ]);

    // Door hinged at its left edge (pivot at x = 0).
    const door = B(d.doorW, d.doorH, 0.12).translate(d.doorW / 2, 0, 0);

    // Door frame: two jambs + lintel around the opening (no panel behind the door).
    const frameDepth = 0.32;
    const frameW = 0.14;
    const holeCx = (DOOR_HOLE.u0 + DOOR_HOLE.u1) / 2;
    const jambH = DOOR_HOLE.y1 - WALL_Y0;
    const doorFrame = merge([
        place(B(frameW, jambH, frameDepth), DOOR_HOLE.u0 - frameW / 2, WALL_Y0 + jambH / 2, frontZ),
        place(B(frameW, jambH, frameDepth), DOOR_HOLE.u1 + frameW / 2, WALL_Y0 + jambH / 2, frontZ),
        place(B(DOOR_HOLE.u1 - DOOR_HOLE.u0 + frameW * 2, frameW, frameDepth), holeCx, DOOR_HOLE.y1 + frameW / 2, frontZ),
    ]);

    const pane = B(0.86, 0.98, 0.08);
    const frame = B(1.06, 1.18, 0.07);
    const mullion = merge([
        place(B(0.05, 0.98, 0.06), 0, 0, 0),
        place(B(0.86, 0.05, 0.06), 0, 0, 0),
    ]);
    const sill = B(1.2, 0.08, 0.22);

    // Door step, interior floor (main room + annex) and main-room table.
    const step = B(1.7, 0.3, 0.7);
    const interiorFloor = merge([
        place(B(5.3, 0.08, 4.0), 0, 0.54, 0),
        place(B(2.72, 0.08, 3.48), ax, 0.54, -0.5),
    ]);
    const interiorTable = merge([
        place(B(1.3, 0.08, 0.75), 0, 0.95, 0),
        place(B(0.08, 0.95, 0.08), -0.55, 0.475, -0.28),
        place(B(0.08, 0.95, 0.08), 0.55, 0.475, -0.28),
        place(B(0.08, 0.95, 0.08), -0.55, 0.475, 0.28),
        place(B(0.08, 0.95, 0.08), 0.55, 0.475, 0.28),
    ]);

    // --- Bed in the annex (headboard against the back wall) ---
    const bx = d.bedX;
    const bz = d.bedZ;
    const bedWood = merge([
        place(B(1.34, 0.34, 2.0), bx, FLOOR_TOP + 0.17, bz), // frame
        place(B(1.4, 0.95, 0.12), bx, FLOOR_TOP + 0.475, -2.08), // headboard
        place(B(1.4, 0.42, 0.1), bx, FLOOR_TOP + 0.21, -0.03), // footboard
    ]);
    const bedFabric = merge([
        place(B(1.22, 0.22, 1.88), bx, FLOOR_TOP + 0.34 + 0.11, bz), // mattress
        place(B(0.82, 0.16, 0.38), bx, FLOOR_TOP + 0.34 + 0.22 + 0.08, bz - 0.72), // pillow
    ]);
    const bedBlanket = B(1.26, 0.08, 1.22).translate(bx, FLOOR_TOP + 0.34 + 0.22 + 0.04, bz + 0.32);

    // --- Porch at the entrance: stone plinth, wood deck, two posts and a sloped roof ---
    const porchCx = -0.1; // centred on the doorway
    const porchDeck = B(3.6, 0.14, 1.5).translate(porchCx, 0.53, 2.95);
    const porchBase = B(3.6, 0.46, 1.5).translate(porchCx, 0.23, 2.95);
    const porchPosts = merge([
        place(B(0.14, 2.45, 0.14), porchCx - 1.65, 1.825, 3.55),
        place(B(0.14, 2.45, 0.14), porchCx + 1.65, 1.825, 3.55),
    ]);
    const porchRoof = place(B(3.9, 0.14, 1.8), porchCx, 3.16, 3.02, 0.16, 0, 0);

    // Interior ceilings so the rooms stay closed when the camera is inside.
    const ceilings = merge([
        place(B(5.3, 0.08, 4.0), 0, 3.32, 0),
        place(B(2.72, 0.08, 3.48), ax, 3.32, -0.5),
    ]);

    // --- TV set beside the entrance, against the right wall next to the door ---
    const tvFrame = B(0.1, 0.74, 1.24).translate(2.6, 1.78, 1.36);
    const tvScreen = new THREE.PlaneGeometry(1.1, 0.62);
    tvScreen.rotateY(-Math.PI / 2);
    tvScreen.translate(2.545, 1.78, 1.36);
    const tvStand = B(0.5, 0.55, 1.32).translate(2.42, FLOOR_TOP + 0.275, 1.36);

    const smoke = new THREE.SphereGeometry(0.3, 8, 6);

    return {
        foundation, walls, roof, annexRoof, chimney, door, doorFrame, pane, frame,
        mullion, sill, step, interiorFloor, interiorTable,
        bedWood, bedFabric, bedBlanket, tvFrame, tvScreen, tvStand,
        annexGlass, annexGlassFrame, porchDeck, porchBase, porchPosts, porchRoof,
        ceilings, smoke,
    };
}
