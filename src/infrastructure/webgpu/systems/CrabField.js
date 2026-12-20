/**
 * Adapter: instanced beach crabs that scuttle sideways along the shoreline.
 * One draw call, geometry merged once.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { color, mix, float, positionLocal, mx_noise_float, instancedBufferAttribute } from 'three/tsl';
import { Palette } from '../../../domain/value-objects/Palette.js';

const _dummy = new THREE.Object3D();
_dummy.rotation.order = 'YXZ';
const _m = new THREE.Matrix4();

function placed(geo, px, py, pz, rx, ry, rz, sx, sy, sz) {
    _dummy.position.set(px, py, pz);
    _dummy.rotation.set(rx, ry, rz);
    _dummy.scale.set(sx, sy, sz);
    _dummy.updateMatrix();
    _m.copy(_dummy.matrix);
    geo.applyMatrix4(_m);
    return geo;
}

function createCrabGeometry() {
    const parts = [];
    // Shell.
    parts.push(placed(new THREE.SphereGeometry(0.5, 10, 7), 0, 0.34, 0, 0, 0, 0, 0.95, 0.42, 0.72));
    // Claws (front, sideways-forward).
    parts.push(placed(new THREE.SphereGeometry(0.16, 7, 5), 0.46, 0.34, 0.42, 0, 0.4, 0, 0.85, 0.7, 1.35));
    parts.push(placed(new THREE.SphereGeometry(0.16, 7, 5), -0.46, 0.34, 0.42, 0, -0.4, 0, 0.85, 0.7, 1.35));
    // Eyes.
    parts.push(placed(new THREE.SphereGeometry(0.06, 5, 4), 0.14, 0.5, 0.34, 0, 0, 0, 1, 1, 1));
    parts.push(placed(new THREE.SphereGeometry(0.06, 5, 4), -0.14, 0.5, 0.34, 0, 0, 0, 1, 1, 1));
    // Legs: three per side, angled down to the sand.
    for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
            const z = -0.18 + i * 0.2;
            parts.push(placed(
                new THREE.BoxGeometry(0.52, 0.055, 0.055),
                side * 0.55, 0.13, z, 0, 0, side * -0.55, 1, 1, 1,
            ));
        }
    }
    const merged = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    merged.computeVertexNormals();
    return merged;
}

export class CrabField {
    constructor(crabs, terrain) {
        this.crabs = crabs;
        this.terrain = terrain;
        this.group = new THREE.Group();
        const count = crabs.length;
        if (count === 0) return;

        const tints = new Float32Array(count);
        const tintAttr = new THREE.InstancedBufferAttribute(tints, 1);
        crabs.forEach((c, i) => { tints[i] = c.tint; });
        const tint = instancedBufferAttribute(tintAttr);

        const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.52, metalness: 0.05 });
        const grain = mx_noise_float(positionLocal.mul(5.0)).mul(0.2).add(0.92);
        material.colorNode = mix(color(Palette.crab.shell), color(Palette.crab.light), tint)
            .mul(grain)
            .mul(mix(float(0.7), float(1.08), float(positionLocal.y).mul(2.0).clamp(0, 1)));

        this.geometry = createCrabGeometry();
        this.material = material;
        this.tintAttr = tintAttr;
        this.mesh = new THREE.InstancedMesh(this.geometry, material, count);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.mesh.frustumCulled = false;
        this.group.add(this.mesh);
        this.update(0, 1);
    }

    update(t, day = 1) {
        const { crabs, mesh, terrain } = this;
        if (!mesh) return;
        for (let i = 0; i < crabs.length; i++) {
            const c = crabs[i];
            // Pause-and-dart sideways motion along the shore tangent.
            const cycle = Math.sin(t * c.speed + c.phase);
            const dart = cycle + Math.sin(cycle * 3 + c.clawPhase) * 0.18;
            const s = dart * c.range;
            const px = c.x + c.tx * s;
            const pz = c.z + c.tz * s;
            const py = terrain.heightAt(px, pz) + 0.01;
            _dummy.position.set(px, py, pz);
            const wiggle = Math.sin(t * 14 + c.clawPhase) * 0.05 * (0.5 + 0.5 * Math.sin(t * c.speed * 2 + c.phase));
            _dummy.rotation.set(0, c.heading, wiggle);
            _dummy.scale.setScalar(c.scale * 0.62 * (0.85 + 0.15 * day));
            _dummy.updateMatrix();
            mesh.setMatrixAt(i, _dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
    }

    dispose() {
        this.geometry?.dispose();
        this.material?.dispose();
    }
}
