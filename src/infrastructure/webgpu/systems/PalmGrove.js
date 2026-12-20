/**
 * Adapter: instanced palm trunks and merged frond crowns (2 draw calls).
 */
import * as THREE from 'three/webgpu';
import {
    color, float, mix, uv, vec3, positionLocal, mx_noise_float, instancedBufferAttribute,
    instanceIndex, length, sin, time,
} from 'three/tsl';
import { Palette } from '../../../domain/value-objects/Palette.js';
import {
    createTrunkGeometry, createCrownGeometry, TRUNK_HEIGHT, bendOffset,
} from './palmGeometry.js';

const _obj = new THREE.Object3D();

export class PalmGrove {
    constructor(palms, palmCfg, seed = 7, windStrength = 1) {
        const count = palms.length;
        this.group = new THREE.Group();

        // Per-instance tints as instanced attributes.
        const trunkTints = new Float32Array(count * 3);
        const crownTints = new Float32Array(count * 3);
        const trunkTintAttr = new THREE.InstancedBufferAttribute(trunkTints, 3);
        const crownTintAttr = new THREE.InstancedBufferAttribute(crownTints, 3);

        const trunkTint = instancedBufferAttribute(trunkTintAttr);
        const crownTint = instancedBufferAttribute(crownTintAttr);

        const trunkMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
        const bark = mx_noise_float(positionLocal.mul(1.6)).mul(0.16).add(0.9);
        trunkMat.colorNode = color(Palette.flora.trunk).mul(trunkTint).mul(bark);

        const crownMat = new THREE.MeshStandardNodeMaterial({
            roughness: 0.58,
            metalness: 0,
            side: THREE.DoubleSide,
        });
        const tipShade = mix(float(0.7), float(1.1), uv().y);
        const leafNoise = mx_noise_float(positionLocal.mul(0.8)).mul(0.14).add(0.94);
        crownMat.colorNode = color(Palette.flora.frond).mul(crownTint).mul(tipShade).mul(leafNoise);

        // Wind sway in TSL: each palm gets its own phase from instanceIndex.
        const p = positionLocal;
        const phase = float(instanceIndex).mul(1.37);
        const r = length(p.xz);
        const sway = sin(time.mul(1.25).add(phase).add(p.x.mul(0.25))).mul(0.55)
            .add(sin(time.mul(2.1).add(phase.mul(1.7))).mul(0.25));
        const gust = sway.mul(r).mul(0.055).mul(float(windStrength));
        crownMat.positionNode = vec3(
            p.x.add(gust.mul(0.7)),
            p.y.add(sway.mul(r).mul(0.04).mul(float(windStrength))),
            p.z.add(gust.mul(0.45)),
        );

        const trunkGeo = createTrunkGeometry();
        const crownGeo = createCrownGeometry(palmCfg.frondsPerPalm, seed);

        this.trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
        this.crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, count);
        this.trunkMesh.castShadow = true;
        this.trunkMesh.receiveShadow = true;
        this.crownMesh.castShadow = true;
        this.crownMesh.receiveShadow = true;

        for (let i = 0; i < count; i++) {
            const palm = palms[i];
            const s = palm.scale;
            const a = palm.rotation;

            trunkTints.set([palm.tint[0], palm.tint[1], palm.tint[2]], i * 3);
            crownTints.set([
                palm.tint[0] * (0.9 + (palm.frondPhase % 0.2)),
                palm.tint[1] * (0.92 + (palm.frondPhase % 0.15)),
                palm.tint[2] * 0.9,
            ], i * 3);

            _obj.position.set(palm.x, palm.y, palm.z);
            _obj.rotation.set(0, a, 0);
            _obj.scale.set(s * 0.95, s, s * 0.95);
            _obj.updateMatrix();
            this.trunkMesh.setMatrixAt(i, _obj.matrix);

            const topX = palm.x + Math.cos(a) * bendOffset(1) * s;
            const topZ = palm.z - Math.sin(a) * bendOffset(1) * s;
            _obj.position.set(topX, palm.y + TRUNK_HEIGHT * s - 0.05, topZ);
            _obj.rotation.set(0, a, 0);
            _obj.scale.setScalar(s);
            _obj.updateMatrix();
            this.crownMesh.setMatrixAt(i, _obj.matrix);
        }

        trunkTintAttr.needsUpdate = true;
        crownTintAttr.needsUpdate = true;
        this.trunkMesh.instanceMatrix.needsUpdate = true;
        this.crownMesh.instanceMatrix.needsUpdate = true;

        this.group.add(this.trunkMesh, this.crownMesh);
        this.materials = [trunkMat, crownMat];
        this.geometries = [trunkGeo, crownGeo];
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose());
        this.materials.forEach((m) => m.dispose());
    }
}
