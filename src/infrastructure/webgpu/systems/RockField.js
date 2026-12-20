/**
 * Adapter: instanced coastal rocks with procedural shape, tint and shading.
 */
import * as THREE from 'three/webgpu';
import {
    color, float, mix, smoothstep, positionWorld, normalWorld, mx_noise_float,
    instancedBufferAttribute,
} from 'three/tsl';
import { Palette } from '../../../domain/value-objects/Palette.js';

const _obj = new THREE.Object3D();

function createRockGeometry(seed) {
    const geometry = new THREE.IcosahedronGeometry(1, 2);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const n = Math.sin(x * 3.1 + seed) + Math.sin(z * 4.3 + seed * 1.7) + Math.sin(y * 5.7 + seed * 2.3);
        const s = 1 + n * 0.085;
        // Flatten the underside so rocks sit in the ground.
        const yy = y < -0.35 ? -0.35 + (y + 0.35) * 0.35 : y;
        pos.setXYZ(i, x * s, yy * s * 0.85, z * s);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    return geometry;
}

export class RockField {
    constructor(rocks, seed = 7) {
        const count = rocks.length;
        this.group = new THREE.Group();
        if (count === 0) return;

        const tints = new Float32Array(count);
        const tintAttr = new THREE.InstancedBufferAttribute(tints, 1);
        const tint = instancedBufferAttribute(tintAttr);

        const material = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.86 });
        const grain = mx_noise_float(positionWorld.mul(0.42)).mul(0.22).add(0.9);
        const top = smoothstep(0.05, 0.85, normalWorld.y);
        material.colorNode = color(Palette.terrain.rock)
            .mul(tint)
            .mul(grain)
            .mul(mix(float(0.68), float(1.14), top));

        this.geometry = createRockGeometry(seed);
        this.material = material;
        this.mesh = new THREE.InstancedMesh(this.geometry, material, count);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.mesh.frustumCulled = false;

        for (let i = 0; i < count; i++) {
            const r = rocks[i];
            tints[i] = r.tint;
            _obj.position.set(r.x, r.y, r.z);
            _obj.rotation.set(r.tilt, r.rotation, r.tilt * 0.6);
            _obj.scale.set(r.scale, r.scale * r.stretch, r.scale * (1.15 - r.stretch * 0.3));
            _obj.updateMatrix();
            this.mesh.setMatrixAt(i, _obj.matrix);
        }

        tintAttr.needsUpdate = true;
        this.mesh.instanceMatrix.needsUpdate = true;
        this.group.add(this.mesh);
    }

    dispose() {
        this.geometry?.dispose();
        this.material?.dispose();
    }
}
