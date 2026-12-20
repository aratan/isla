/**
 * Adapter: instanced seagull flock. Wing flapping runs in TSL; orbits in JS
 * with pre-allocated temporaries (no allocations per frame).
 */
import * as THREE from 'three/webgpu';
import {
    attribute, color, float, mix, smoothstep, time, vec3, positionLocal,
    instancedBufferAttribute,
} from 'three/tsl';
import { Palette } from '../../../domain/value-objects/Palette.js';
import { smoothstep as fadeStep } from '../../../application/Random.js';

const _dummy = new THREE.Object3D();
_dummy.rotation.order = 'YXZ';

function createGullGeometry() {
    const positions = [];
    const wing = [];
    const indices = [];
    const push = (x, y, z, w) => {
        positions.push(x, y, z);
        wing.push(w);
        return positions.length / 3 - 1;
    };

    // Slender body.
    const nose = push(0, 0, 0.78, 0);
    const tail = push(0, 0.02, -0.86, 0);
    const top = push(0, 0.11, 0.02, 0);
    const bottom = push(0, -0.1, 0.02, 0);
    const left = push(-0.1, 0, 0.02, 0);
    const right = push(0.1, 0, 0.02, 0);
    indices.push(nose, top, right, nose, right, bottom, nose, bottom, left, nose, left, top);
    indices.push(tail, right, top, tail, bottom, right, tail, left, bottom, tail, top, left);

    // Two gull wings: aWing = 0 at root, 1 at wing tip.
    for (const side of [-1, 1]) {
        const rf = push(side * 0.08, 0.04, 0.32, 0.04);
        const rb = push(side * 0.08, 0.04, -0.22, 0.04);
        const mf = push(side * 0.62, 0.06, 0.26, 0.5);
        const mb = push(side * 0.62, 0.06, -0.28, 0.5);
        const tip = push(side * 1.25, 0.02, -0.06, 1.0);
        indices.push(rf, mf, mb, rf, mb, rb, mf, tip, mb);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

export class GullFlock {
    constructor(gulls, palette = Palette) {
        const count = gulls.length;
        this.gulls = gulls;

        const phases = new Float32Array(count);
        gulls.forEach((gull, i) => { phases[i] = gull.flapPhase; });
        const phaseAttr = new THREE.InstancedBufferAttribute(phases, 1);
        const phaseNode = instancedBufferAttribute(phaseAttr);

        const wing = attribute('aWing', 'float');
        const p = positionLocal;
        const flap = time.mul(9.0).add(phaseNode).sin().mul(wing.pow(1.35)).mul(0.82);

        const material = new THREE.MeshStandardNodeMaterial({
            roughness: 0.8,
            metalness: 0,
            side: THREE.DoubleSide,
        });
        material.positionNode = vec3(p.x, p.y.add(flap), p.z);

        const wingGrey = smoothstep(0.02, 0.25, wing).mul(0.55);
        const whiteGrey = mix(color(palette.gull.white), color(palette.gull.grey), wingGrey);
        const tipMask = smoothstep(0.55, 0.95, wing).mul(0.85);
        material.colorNode = mix(whiteGrey, color(palette.gull.tip), tipMask);

        this.geometry = createGullGeometry();
        this.material = material;
        this.mesh = new THREE.InstancedMesh(this.geometry, material, count);
        this.mesh.castShadow = false;
        this.mesh.receiveShadow = false;
        this.mesh.frustumCulled = false;

        this.update(0, 1);
    }

    update(t, day = 1) {
        const { gulls, mesh } = this;
        // Gulls land at night and take off at dawn.
        const activity = fadeStep(0.06, 0.28, day);
        mesh.visible = activity > 0.001;
        if (!mesh.visible) return;
        const scale = 1.35 * activity;
        for (let i = 0; i < gulls.length; i++) {
            const g = gulls[i];
            const angle = g.phase + (g.direction * t * g.speed) / g.radius;
            const x = Math.cos(angle) * g.radius;
            const z = Math.sin(angle) * g.radius * 0.82;
            const y = g.height + Math.sin(t * 0.55 + g.bobPhase) * g.bob;

            const tx = -Math.sin(angle) * g.direction;
            const tz = Math.cos(angle) * 0.82 * g.direction;
            const yaw = Math.atan2(tx, tz);

            _dummy.position.set(x, y, z);
            _dummy.rotation.set(0.08 * Math.sin(t * 0.55 + g.bobPhase), yaw, -g.direction * 0.28);
            _dummy.scale.setScalar(scale);
            _dummy.updateMatrix();
            mesh.setMatrixAt(i, _dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
    }

    dispose() {
        this.geometry.dispose();
        this.material.dispose();
    }
}
