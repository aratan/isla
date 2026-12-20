/**
 * Adapter: natural rock pool with interactive TSL water ripples and a splash
 * of droplets when clicked. One water draw call plus rim and droplets.
 */
import * as THREE from 'three/webgpu';
import {
    color, float, length, mix, mx_noise_float, positionLocal, sin, smoothstep,
    time, uniform, vec3, exp,
} from 'three/tsl';
import { bumpNormal } from '../materials/bumpNormal.js';
import { Palette } from '../../../domain/value-objects/Palette.js';

const DROPS = 16;
const _dummy = new THREE.Object3D();

export class PoolSystem {
    constructor(pool) {
        this.group = new THREE.Group();
        this.splashAge = Infinity;
        this.uSplash = uniform(0);

        const r = pool.radius;
        const geo = new THREE.CircleGeometry(r, 36);
        geo.rotateX(-Math.PI / 2);

        const waterMat = new THREE.MeshPhysicalNodeMaterial({
            roughness: 0.06,
            metalness: 0,
            clearcoat: 1,
            clearcoatRoughness: 0.04,
            ior: Palette.waterIor,
            transparent: true,
            opacity: 0.86,
        });
        const p = positionLocal;
        const dist = length(p.xz);
        const ring = sin(dist.mul(7.5).sub(time.mul(9.0)))
            .mul(exp(dist.mul(-0.5)))
            .mul(this.uSplash);
        const ambient = mx_noise_float(vec3(p.x.mul(2.2), p.z.mul(2.2), time.mul(0.9))).mul(0.25);
        waterMat.normalNode = bumpNormal(ambient.add(ring.mul(1.8)), float(0.35));
        const crest = smoothstep(0.35, 0.95, ring).abs().add(smoothstep(0.5, 0.9, ambient.abs()).mul(0.2));
        const base = mix(color(0x1b8fa3), color(0x7fd6cf), smoothstep(r, float(0.0), dist));
        waterMat.colorNode = mix(base, color(Palette.water.foam), crest.mul(this.uSplash).mul(0.85));
        waterMat.opacityNode = mix(float(0.86), float(0.98), crest.mul(this.uSplash));

        this.waterGeo = geo;
        this.waterMat = waterMat;
        this.water = new THREE.Mesh(geo, waterMat);
        this.water.position.y = 0.46;

        // Rock rim around the pool.
        const rimGeo = new THREE.TorusGeometry(r + 0.15, 0.48, 9, 30);
        const rimMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
        const grain = mx_noise_float(positionLocal.mul(2.6)).mul(0.22).add(0.9);
        rimMat.colorNode = color(Palette.terrain.rock).mul(grain);
        this.rim = new THREE.Mesh(rimGeo, rimMat);
        this.rim.rotation.x = Math.PI / 2;
        this.rim.scale.y = 0.55;
        this.rim.position.y = 0.22;
        this.rim.castShadow = true;
        this.rim.receiveShadow = true;

        // Splash droplets.
        this.dropGeo = new THREE.SphereGeometry(0.075, 6, 4);
        this.dropMat = new THREE.MeshStandardNodeMaterial({
            color: new THREE.Color(0xd9f6f2),
            roughness: 0.15,
            transparent: true,
            opacity: 0.8,
        });
        this.drops = new THREE.InstancedMesh(this.dropGeo, this.dropMat, DROPS);
        this.drops.frustumCulled = false;
        this.drops.visible = false;
        this.dropData = Array.from({ length: DROPS }, (_, i) => {
            const a = (i / DROPS) * Math.PI * 2 + (i % 3) * 0.3;
            return { angle: a, speed: 1.1 + (i % 4) * 0.35, vy: 2.6 + (i % 5) * 0.35 };
        });

        this.group.add(this.rim, this.water, this.drops);
        this.group.position.set(pool.x, pool.y + 0.02, pool.z);
        this.clickables = [this.water, this.rim];
        this.geometries = [geo, rimGeo, this.dropGeo];
        this.materials = [waterMat, rimMat, this.dropMat];
    }

    splash() {
        this.splashAge = 0;
        this.uSplash.value = 1;
    }

    update(dt, t) {
        if (this.splashAge < 4) {
            this.splashAge += dt;
            this.uSplash.value = Math.max(0, 1 - this.splashAge / 3.2);
        }
        const s = this.splashAge;
        this.drops.visible = s < 1.4;
        if (!this.drops.visible) return;
        const r = this.water.geometry.parameters.radius;
        for (let i = 0; i < DROPS; i++) {
            const d = this.dropData[i];
            const radius = r * 0.25 + d.speed * s;
            const y = 0.5 + d.vy * s - 4.9 * s * s;
            _dummy.position.set(Math.cos(d.angle) * radius, Math.max(0.2, y), Math.sin(d.angle) * radius);
            _dummy.scale.setScalar(y > 0.2 ? 0.8 + 0.5 * Math.sin(i + t * 4) : 0.001);
            _dummy.updateMatrix();
            this.drops.setMatrixAt(i, _dummy.matrix);
        }
        this.drops.instanceMatrix.needsUpdate = true;
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose());
        this.materials.forEach((m) => m.dispose());
    }
}
