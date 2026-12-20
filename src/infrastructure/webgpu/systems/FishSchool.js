/**
 * Adapter: instanced fish schools swimming in the shallows, with tail wiggle
 * in TSL and occasional leaps above the surface. One draw call.
 */
import * as THREE from 'three/webgpu';
import {
    attribute, color, float, mix, sin, time, vec3, positionLocal,
    instancedBufferAttribute,
} from 'three/tsl';
import { Palette } from '../../../domain/value-objects/Palette.js';

const _dummy = new THREE.Object3D();
_dummy.rotation.order = 'YXZ';

function createFishGeometry() {
    const positions = [];
    const tail = [];
    const indices = [];
    const push = (x, y, z, t) => {
        positions.push(x, y, z);
        tail.push(t);
        return positions.length / 3 - 1;
    };

    const nose = push(0, 0, 0.6, 0);
    const top = push(0, 0.2, 0.06, 0);
    const bottom = push(0, -0.16, 0.06, 0);
    const left = push(-0.13, 0, 0.06, 0);
    const right = push(0.13, 0, 0.06, 0);
    const mid = push(0, 0.02, -0.36, 0.1);
    indices.push(nose, top, right, nose, right, bottom, nose, bottom, left, nose, left, top);
    indices.push(mid, right, top, mid, bottom, right, mid, left, bottom, mid, top, left);

    const tailTop = push(0, 0.3, -0.78, 1);
    const tailBottom = push(0, -0.26, -0.78, 1);
    const tailMid = push(0, 0.02, -0.5, 0.5);
    indices.push(mid, tailMid, tailTop, mid, tailBottom, tailMid, mid, tailTop, tailBottom);
    // Small dorsal fin.
    const dorsal = push(0, 0.42, -0.12, 0.25);
    indices.push(top, dorsal, mid);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aTail', new THREE.Float32BufferAttribute(tail, 1));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

export class FishSchool {
    constructor(schools, palette = Palette) {
        const fish = [];
        schools.forEach((school) => {
            school.fish.forEach((f) => fish.push({ ...f, cx: school.x, cz: school.z, depth: school.depth }));
        });
        this.fish = fish;
        const count = fish.length;
        this.group = new THREE.Group();
        if (count === 0) return;

        const phaseArr = new Float32Array(count);
        const tintArr = new Float32Array(count);
        fish.forEach((f, i) => {
            phaseArr[i] = f.tailPhase;
            tintArr[i] = f.tint;
        });
        this.phaseAttr = new THREE.InstancedBufferAttribute(phaseArr, 1);
        this.tintAttr = new THREE.InstancedBufferAttribute(tintArr, 1);
        const phaseNode = instancedBufferAttribute(this.phaseAttr);
        const tintNode = instancedBufferAttribute(this.tintAttr);

        const aTail = attribute('aTail', 'float');
        const p = positionLocal;
        const wiggle = sin(time.mul(9.0).add(phaseNode)).mul(aTail).mul(0.22);
        const material = new THREE.MeshStandardNodeMaterial({
            roughness: 0.32,
            metalness: 0.45,
            side: THREE.DoubleSide,
        });
        material.positionNode = vec3(p.x.add(wiggle), p.y, p.z);

        const belly = mix(color(palette.fish.belly), color(palette.fish.warm), tintNode.mul(0.5));
        const back = mix(color(palette.fish.back), color(palette.fish.warm), tintNode.mul(0.35));
        const topShade = float(p.y.add(0.2)).div(0.4).clamp(0, 1);
        material.colorNode = mix(belly, back, topShade);

        this.geometry = createFishGeometry();
        this.material = material;
        this.mesh = new THREE.InstancedMesh(this.geometry, material, count);
        this.mesh.frustumCulled = false;
        this.mesh.castShadow = false;
        this.mesh.receiveShadow = false;
        this.group.add(this.mesh);
        this.update(0, 1);
    }

    update(t, day = 1) {
        const { fish, mesh } = this;
        if (!mesh) return;
        const sea = 0;
        for (let i = 0; i < fish.length; i++) {
            const f = fish[i];
            const angle = f.phase + (f.direction * t * f.speed) / Math.max(0.5, f.orbit);
            const x = f.cx + Math.cos(angle) * f.orbit;
            const z = f.cz + Math.sin(angle) * f.orbit * 0.85;
            let y = sea - f.depth - Math.sin(t * 1.4 + f.phase) * 0.06;

            const tx = -Math.sin(angle) * f.direction;
            const tz = Math.cos(angle) * 0.85 * f.direction;
            let yaw = Math.atan2(tx, tz);
            let pitch = 0;

            if (f.jumper) {
                const local = (((t + f.jumpPhase * f.jumpPeriod) % f.jumpPeriod) + f.jumpPeriod) % f.jumpPeriod / f.jumpPeriod;
                if (local < 0.16) {
                    const k = local / 0.16;
                    y = sea + Math.sin(k * Math.PI) * f.jumpHeight - 0.1;
                    pitch = -Math.cos(k * Math.PI) * 0.95;
                }
            }

            _dummy.position.set(x, y, z);
            _dummy.rotation.set(pitch, yaw, Math.sin(t * 6 + f.phase) * 0.12);
            _dummy.scale.setScalar(f.size * (0.85 + 0.15 * day));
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
