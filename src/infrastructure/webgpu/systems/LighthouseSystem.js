/**
 * Adapter: detailed lighthouse: banded tower with grime, stone base, door,
 * lit windows, railed gallery, lantern room and a double rotating night beam.
 * Includes a small interior room with spiral stairs for the inside camera.
 */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function mergeSimple(parts) {
    const clean = parts.map((g) => {
        const out = g.index ? g.toNonIndexed() : g;
        out.deleteAttribute('uv1');
        return out;
    });
    return mergeGeometries(clean, false);
}
import * as THREE from 'three/webgpu';
import {
    color, float, mix, sin, smoothstep, positionLocal, positionWorld,
    mx_noise_float, vec3,
} from 'three/tsl';
import { Palette } from '../../../domain/value-objects/Palette.js';
import { createStoneMaterial, triTexture } from '../materials/BuildingSurface.js';

export class LighthouseSystem {
    constructor(lighthouse, textures = null) {
        this.group = new THREE.Group();
        this.lighthouse = lighthouse;

        const grime = mx_noise_float(positionWorld.mul(0.85)).mul(0.14).add(0.9);

        // Tower: tapered cylinder with red/white bands and weathering.
        const towerGeo = new THREE.CylinderGeometry(1.8, 2.6, 18, 24, 1);
        const towerMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0.02 });
        const bandY = positionLocal.y.add(9.0);
        const band = smoothstep(-0.15, 0.25, sin(bandY.mul((Math.PI * 3.5) / 18)).add(0.1));
        // Stone masonry with the red/white bands painted over it.
        const stonePool = textures?.stoneMap ? triTexture(textures.stoneMap, 0.45).rgb : vec3(0.62, 0.6, 0.56);
        const whiteBand = stonePool.mul(vec3(1.55, 1.5, 1.42));
        const redBand = stonePool.mul(vec3(1.75, 0.36, 0.26));
        towerMat.colorNode = mix(whiteBand, redBand, band).mul(grime);
        if (textures?.stoneRough) {
            towerMat.roughnessNode = triTexture(textures.stoneRough, 0.45).r.clamp(0.35, 1.0);
        }
        this.tower = new THREE.Mesh(towerGeo, towerMat);
        this.tower.position.y = 9;
        this.tower.castShadow = true;
        this.tower.receiveShadow = true;

        // Stone base, door and small lit windows.
        const stoneMat = createStoneMaterial(textures, {
            fallbackColor: 0x85817a,
            tint: [0.82, 0.8, 0.75],
            scale: 0.5,
            roughness: 0.92,
        });
        const baseGeo = new THREE.CylinderGeometry(3.15, 3.7, 2.2, 24);
        this.base = new THREE.Mesh(baseGeo, stoneMat);
        this.base.position.y = 1.1;
        this.base.castShadow = true;
        this.base.receiveShadow = true;

        const doorMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0.05 });
        doorMat.colorNode = color(Palette.house.door).mul(grime);
        const doorGeo = new THREE.BoxGeometry(1.15, 1.95, 0.28);
        this.door = new THREE.Mesh(doorGeo, doorMat);
        this.door.position.set(0, 1.15, 3.45);
        this.door.castShadow = true;

        this.windowMat = new THREE.MeshStandardNodeMaterial({
            roughness: 0.25,
            metalness: 0.1,
            emissive: new THREE.Color(0xffd489),
            emissiveIntensity: 0,
        });
        const windowGeo = new THREE.BoxGeometry(0.5, 0.85, 0.22);
        this.windows = [];
        for (const wy of [7.2, 11.4, 15.2]) {
            const r = 2.6 - 0.8 * (wy / 18);
            const win = new THREE.Mesh(windowGeo, this.windowMat);
            win.position.set(0, wy, r - 0.02);
            this.windows.push(win);
        }

        // Gallery deck, railing and posts.
        const metalMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.45, metalness: 0.65 });
        const deckGeo = new THREE.CylinderGeometry(2.85, 2.5, 0.32, 20);
        const deck = new THREE.Mesh(deckGeo, metalMat);
        deck.position.y = 18.05;
        deck.castShadow = true;
        const railGeo = new THREE.TorusGeometry(2.8, 0.06, 6, 28);
        const rail = new THREE.Mesh(railGeo, metalMat);
        rail.rotation.x = Math.PI / 2;
        rail.position.y = 19.05;
        const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.0, 5);
        const posts = new THREE.InstancedMesh(postGeo, metalMat, 12);
        const postObj = new THREE.Object3D();
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            postObj.position.set(Math.cos(a) * 2.8, 18.55, Math.sin(a) * 2.8);
            postObj.updateMatrix();
            posts.setMatrixAt(i, postObj.matrix);
        }
        posts.instanceMatrix.needsUpdate = true;

        // Lantern room: emissive glass, dark cap and finial.
        const lanternGeo = new THREE.CylinderGeometry(1.35, 1.35, 2.6, 14);
        const lanternMat = new THREE.MeshStandardNodeMaterial({
            roughness: 0.12,
            metalness: 0.1,
            emissive: new THREE.Color(0xfff2c8),
            emissiveIntensity: 0,
            transparent: true,
            opacity: 0.92,
        });
        this.lantern = new THREE.Mesh(lanternGeo, lanternMat);
        this.lantern.position.y = 19.5;
        const capGeo = new THREE.ConeGeometry(1.9, 1.5, 14);
        const cap = new THREE.Mesh(capGeo, metalMat);
        cap.position.y = 21.55;
        cap.castShadow = true;

        // Double beam: two additive cones widening away from the lantern.
        const beamGeo = new THREE.ConeGeometry(7.5, 46, 16, 1, true);
        beamGeo.translate(0, -23, 0);
        beamGeo.rotateZ(Math.PI / 2);
        const beamMat = new THREE.MeshBasicNodeMaterial({
            color: new THREE.Color(0xfff1c4),
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.beamA = new THREE.Mesh(beamGeo, beamMat);
        this.beamB = new THREE.Mesh(beamGeo, beamMat);
        this.beamB.rotation.y = Math.PI;
        this.beamPivot = new THREE.Group();
        this.beamPivot.position.y = 19.5;
        this.beamPivot.add(this.beamA, this.beamB);

        // Warm point light so the beam reads at night.
        this.light = new THREE.PointLight(0xffe2a8, 0, 130, 1.5);
        this.light.position.y = 19.6;

        // --- Interior room at the base (visible when the camera enters) ---
        const innerGeo = new THREE.CylinderGeometry(2.25, 2.45, 5.2, 24, 1, true);
        const innerMat = new THREE.MeshStandardNodeMaterial({ color: 0x6f685d, roughness: 0.95, metalness: 0 });
        innerMat.side = THREE.BackSide;
        const interior = new THREE.Mesh(innerGeo, innerMat);
        interior.position.y = 2.6;
        const innerFloorGeo = new THREE.CylinderGeometry(2.45, 2.45, 0.12, 24);
        const innerFloorMat = new THREE.MeshStandardNodeMaterial({ color: 0x5a4632, roughness: 0.85, metalness: 0 });
        const innerFloor = new THREE.Mesh(innerFloorGeo, innerFloorMat);
        innerFloor.position.y = 0.06;
        // Spiral wooden stairs climbing the inner wall.
        const stepParts = [];
        const STEPS = 14;
        for (let i = 0; i < STEPS; i++) {
            const a = i * 0.42;
            const r = 1.55;
            const geoStep = new THREE.BoxGeometry(0.95, 0.12, 0.42);
            geoStep.rotateY(-a);
            geoStep.translate(Math.cos(a) * r, 0.3 + i * 0.3, Math.sin(a) * r);
            stepParts.push(geoStep);
        }
        const stairsGeo = mergeSimple(stepParts);
        const stairs = new THREE.Mesh(stairsGeo, innerFloorMat);
        // Inner side of the door so the entrance is visible from inside.
        const innerDoorGeo = new THREE.BoxGeometry(1.15, 1.95, 0.14);
        const innerDoor = new THREE.Mesh(innerDoorGeo, doorMat);
        innerDoor.position.set(0, 1.15, 2.28);
        this.interiorLight = new THREE.PointLight(0xffc98a, 10, 12, 1.8);
        this.interiorLight.position.set(0, 3.6, 0);
        this.interiorGroup = new THREE.Group();
        this.interiorGroup.add(interior, innerFloor, stairs, innerDoor, this.interiorLight);

        this.group.add(
            this.tower, this.base, this.door, ...this.windows,
            deck, rail, posts, this.lantern, cap, this.beamPivot, this.light,
            this.interiorGroup,
        );
        this.group.position.set(lighthouse.x, lighthouse.y, lighthouse.z);
        this.group.rotation.y = lighthouse.heading;

        this.geometries = [
            towerGeo, baseGeo, doorGeo, windowGeo, deckGeo, railGeo, postGeo,
            lanternGeo, capGeo, beamGeo, innerGeo, innerFloorGeo, stairsGeo, innerDoorGeo,
        ];
        this.materials = [
            towerMat, stoneMat, doorMat, this.windowMat, metalMat, lanternMat, beamMat,
            innerMat, innerFloorMat,
        ];
    }

    update(t, dayFactor, dt) {
        const night = 1 - dayFactor;
        const flicker = 1 + Math.sin(t * 7.3) * 0.04 + Math.sin(t * 13.1) * 0.02;
        this.lantern.material.emissiveIntensity = night * 3.2 * flicker;
        this.windowMat.emissiveIntensity = night * 1.8;
        this.beamA.material.opacity = night * 0.2;
        this.light.intensity = night * 260 * flicker;
        this.beamPivot.rotation.y = this.lighthouse.beamAngle;
        this.lighthouse.beamAngle += dt * 0.9;
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose());
        this.materials.forEach((m) => m.dispose());
    }
}
