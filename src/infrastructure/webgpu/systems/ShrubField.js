/**
 * Adapter: instanced low shrubs (merged leafy blobs) for the grassy slopes.
 */
import * as THREE from 'three/webgpu';
import {
    color, float, mix, positionLocal, mx_noise_float, instancedBufferAttribute,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Palette } from '../../../domain/value-objects/Palette.js';

const _obj = new THREE.Object3D();

function createShrubGeometry() {
    const blobs = [
        [0, 0.55, 0, 0.72],
        [0.48, 0.42, 0.18, 0.5],
        [-0.42, 0.38, -0.22, 0.48],
        [0.1, 0.35, -0.5, 0.44],
        [-0.12, 0.42, 0.46, 0.42],
    ];
    const parts = blobs.map(([x, y, z, s]) => {
        const g = new THREE.IcosahedronGeometry(s, 1);
        g.scale(1, 0.82, 1);
        g.translate(x, y, z);
        return g;
    });
    const merged = mergeGeometries(parts, false);
    parts.forEach((part) => part.dispose());
    return merged;
}

export class ShrubField {
    constructor(shrubs) {
        const count = shrubs.length;
        this.group = new THREE.Group();
        if (count === 0) return;

        const tints = new Float32Array(count);
        const tintAttr = new THREE.InstancedBufferAttribute(tints, 1);
        const tint = instancedBufferAttribute(tintAttr);

        const material = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.78 });
        const leafNoise = mx_noise_float(positionLocal.mul(1.8)).mul(0.22).add(0.9);
        const shade = mix(float(0.66), float(1.12), positionLocal.y.mul(0.7).clamp(0, 1));
        material.colorNode = color(Palette.flora.frond).mul(tint).mul(leafNoise).mul(shade);

        this.geometry = createShrubGeometry();
        this.material = material;
        this.mesh = new THREE.InstancedMesh(this.geometry, material, count);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.mesh.frustumCulled = false;

        for (let i = 0; i < count; i++) {
            const s = shrubs[i];
            tints[i] = s.tint;
            _obj.position.set(s.x, s.y, s.z);
            _obj.rotation.set(0, s.rotation, 0);
            _obj.scale.set(s.scale, s.scale * (0.75 + (i % 5) * 0.06), s.scale);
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
