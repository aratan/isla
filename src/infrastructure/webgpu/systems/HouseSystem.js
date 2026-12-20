/**
 * Adapter: interactive coastal house. Opens the door, turns on warm interior
 * light and releases chimney smoke when toggled. Shows the bedroom annex with
 * a bed and a TV set beside the entrance.
 */
import * as THREE from 'three/webgpu';
import { color, positionWorld, mx_noise_float } from 'three/tsl';
import { Palette } from '../../../domain/value-objects/Palette.js';
import { HOUSE_DIMS, createHouseGeometries } from './houseGeometry.js';
import { createStoneMaterial } from '../materials/BuildingSurface.js';

const SMOKE_COUNT = 12;
const _smokeObj = new THREE.Object3D();

export class HouseSystem {
    constructor(house, textures = null) {
        this.house = house;
        this.group = new THREE.Group();
        this.openAmount = 0;
        const d = HOUSE_DIMS;
        const geo = createHouseGeometries();

        const grime = mx_noise_float(positionWorld.mul(1.1)).mul(0.1).add(0.93);

        // Stone exterior: walls, foundation, chimney, sills and step.
        const wallMat = createStoneMaterial(textures, {
            fallbackColor: Palette.house.wall,
            tint: [1.02, 0.98, 0.9],
            scale: 0.42,
            roughness: 0.9,
        });
        const stoneMat = createStoneMaterial(textures, {
            fallbackColor: Palette.house.stone,
            tint: [0.86, 0.83, 0.78],
            scale: 0.5,
            roughness: 0.92,
        });
        const roofMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0 });
        roofMat.colorNode = color(Palette.house.roof).mul(grime).mul(mx_noise_float(positionWorld.mul(2.2)).mul(0.18).add(0.88));
        const woodMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0 });
        woodMat.colorNode = color(Palette.house.wood).mul(grime);
        const doorMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.65, metalness: 0.05 });
        doorMat.colorNode = color(Palette.house.door).mul(grime);
        const fabricMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
        fabricMat.colorNode = color(0xf1ead9).mul(grime);
        const blanketMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
        blanketMat.colorNode = color(0x9c3b32).mul(grime);
        const tvBodyMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.4, metalness: 0.25, color: 0x16181c });
        this.glassWallMat = new THREE.MeshStandardNodeMaterial({
            color: 0xbfe3ee,
            roughness: 0.08,
            metalness: 0.05,
            transparent: true,
            opacity: 0.32,
            side: THREE.DoubleSide,
            emissive: new THREE.Color(Palette.house.warm),
            emissiveIntensity: 0,
        });
        this.tvScreenMat = new THREE.MeshStandardNodeMaterial({
            roughness: 0.25,
            metalness: 0,
            color: 0x0c1420,
            emissive: new THREE.Color(0x5aa8ff),
            emissiveIntensity: 0.9,
        });
        this.paneMat = new THREE.MeshStandardNodeMaterial({
            roughness: 0.18,
            metalness: 0.05,
            emissive: new THREE.Color(Palette.house.warm),
            emissiveIntensity: 0,
        });

        const foundation = new THREE.Mesh(geo.foundation, stoneMat);
        foundation.position.y = d.foundationY;
        foundation.receiveShadow = true;
        const walls = new THREE.Mesh(geo.walls, wallMat);
        walls.position.y = d.wallY;
        walls.castShadow = true;
        walls.receiveShadow = true;
        const roof = new THREE.Mesh(geo.roof, roofMat);
        roof.position.y = d.roofY;
        roof.castShadow = true;
        roof.receiveShadow = true;
        const annexRoof = new THREE.Mesh(geo.annexRoof, roofMat);
        annexRoof.castShadow = true;
        annexRoof.receiveShadow = true;
        const chimney = new THREE.Mesh(geo.chimney, stoneMat);
        chimney.position.set(d.chimneyX, d.chimneyY, d.chimneyZ);
        chimney.castShadow = true;

        const doorFrame = new THREE.Mesh(geo.doorFrame, woodMat);
        doorFrame.castShadow = true;
        doorFrame.receiveShadow = true;
        this.doorPivot = new THREE.Group();
        this.doorPivot.position.set(d.doorX, d.doorY, d.doorZ);
        this.door = new THREE.Mesh(geo.door, doorMat);
        this.door.castShadow = true;
        this.doorPivot.add(this.door);

        this.panes = [];
        const addWindow = (x, y, z, ry) => {
            const frame = new THREE.Mesh(geo.frame, woodMat);
            frame.position.set(x, y, z);
            frame.rotation.y = ry;
            const pane = new THREE.Mesh(geo.pane, this.paneMat);
            pane.position.set(x, y, z);
            pane.rotation.y = ry;
            pane.translateZ(0.03);
            const mullion = new THREE.Mesh(geo.mullion, woodMat);
            mullion.position.set(x, y, z);
            mullion.rotation.y = ry;
            mullion.translateZ(0.08);
            const sill = new THREE.Mesh(geo.sill, stoneMat);
            sill.position.set(x, y - 0.63, z);
            sill.rotation.y = ry;
            sill.castShadow = true;
            sill.receiveShadow = true;
            this.panes.push(frame, pane, mullion, sill);
        };
        addWindow(d.frontWindowX, d.windowY, d.wallD / 2 + 0.04, 0);
        addWindow(-d.frontWindowX, d.windowY, d.wallD / 2 + 0.04, 0);
        addWindow(d.sideX + 0.04, d.windowY, 0.3, Math.PI / 2);
        // Large rectangular glass wall of the bedroom.
        const annexGlass = new THREE.Mesh(geo.annexGlass, this.glassWallMat);
        const annexGlassFrame = new THREE.Mesh(geo.annexGlassFrame, woodMat);
        annexGlassFrame.castShadow = true;
        annexGlassFrame.receiveShadow = true;

        this.light = new THREE.PointLight(0xffb865, 0, 26, 1.8);
        this.light.position.set(0, 2.0, 0.4);

        const step = new THREE.Mesh(geo.step, stoneMat);
        step.position.set(-0.1, 0.25, 3.98);
        step.castShadow = true;
        step.receiveShadow = true;
        // Porch at the entrance.
        const porchDeck = new THREE.Mesh(geo.porchDeck, woodMat);
        porchDeck.receiveShadow = true;
        const porchBase = new THREE.Mesh(geo.porchBase, stoneMat);
        porchBase.castShadow = true;
        porchBase.receiveShadow = true;
        const porchPosts = new THREE.Mesh(geo.porchPosts, woodMat);
        porchPosts.castShadow = true;
        const porchRoof = new THREE.Mesh(geo.porchRoof, roofMat);
        porchRoof.castShadow = true;
        porchRoof.receiveShadow = true;
        const ceilings = new THREE.Mesh(geo.ceilings, woodMat);
        ceilings.receiveShadow = true;
        const interiorFloor = new THREE.Mesh(geo.interiorFloor, woodMat);
        interiorFloor.position.set(0, 0, 0);
        interiorFloor.receiveShadow = true;
        const interiorTable = new THREE.Mesh(geo.interiorTable, woodMat);
        interiorTable.position.set(0.15, 0.58, -0.6);
        interiorTable.castShadow = true;
        interiorTable.receiveShadow = true;

        // Bed in the annex bedroom.
        const bedWood = new THREE.Mesh(geo.bedWood, woodMat);
        const bedFabric = new THREE.Mesh(geo.bedFabric, fabricMat);
        const bedBlanket = new THREE.Mesh(geo.bedBlanket, blanketMat);
        for (const m of [bedWood, bedFabric, bedBlanket]) {
            m.castShadow = true;
            m.receiveShadow = true;
        }

        // TV set beside the entrance (click it to open the video player).
        const tvFrame = new THREE.Mesh(geo.tvFrame, tvBodyMat);
        const tvScreen = new THREE.Mesh(geo.tvScreen, this.tvScreenMat);
        const tvStand = new THREE.Mesh(geo.tvStand, woodMat);
        tvFrame.castShadow = true;
        tvStand.castShadow = true;
        tvStand.receiveShadow = true;
        this.tvClickables = [tvFrame, tvScreen, tvStand];

        this.smokeMat = new THREE.MeshStandardNodeMaterial({
            color: new THREE.Color(0xd9d9d6),
            roughness: 1,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
        });
        this.smoke = new THREE.InstancedMesh(geo.smoke, this.smokeMat, SMOKE_COUNT);
        this.smoke.frustumCulled = false;
        this.smoke.visible = false;

        this.group.add(
            foundation, walls, roof, annexRoof, chimney, doorFrame, this.doorPivot,
            ...this.panes, step, interiorFloor, interiorTable,
            bedWood, bedFabric, bedBlanket, tvFrame, tvScreen, tvStand,
            annexGlass, annexGlassFrame, porchDeck, porchBase, porchPosts, porchRoof, ceilings,
            this.light, this.smoke,
        );
        this.group.position.set(house.x, house.y - 0.05, house.z);
        this.group.rotation.y = house.heading;

        const meshes = this.group.children.filter((c) => c.isMesh && c !== this.smoke);
        meshes.forEach((m) => { m.userData.house = true; });
        this.clickables = meshes;

        this.geometries = Object.values(geo);
        this.materials = [
            wallMat, stoneMat, roofMat, woodMat, doorMat, fabricMat, blanketMat,
            tvBodyMat, this.tvScreenMat, this.glassWallMat, this.paneMat, this.smokeMat,
        ];
    }

    toggle() {
        return this.house.toggle();
    }

    update(t, dt) {
        this.house.update(dt);
        const target = this.house.open ? 1 : 0;
        const k = 1 - Math.exp(-dt * 4);
        this.openAmount += (target - this.openAmount) * k;

        this.doorPivot.rotation.y = -this.house.doorAngle;
        const flicker = 1 + Math.sin(t * 9.0) * 0.05 + Math.sin(t * 15.7) * 0.03;
        this.paneMat.emissiveIntensity = this.openAmount * 2.6 * flicker;
        this.light.intensity = this.openAmount * 34 * flicker;
        this.tvScreenMat.emissiveIntensity = 0.7 + Math.sin(t * 2.3) * 0.12 + Math.sin(t * 5.1) * 0.06;
        this.glassWallMat.emissiveIntensity = this.openAmount * 0.5 * flicker;

        this.smoke.visible = this.openAmount > 0.02;
        if (!this.smoke.visible) return;
        const d = HOUSE_DIMS;
        for (let i = 0; i < SMOKE_COUNT; i++) {
            const life = (((t * 0.2 + i / SMOKE_COUNT) % 1) + 1) % 1;
            _smokeObj.position.set(
                d.chimneyX - life * 0.9 + Math.sin(life * 6 + i) * 0.28,
                d.chimneyTop + life * 4.6,
                d.chimneyZ + Math.cos(life * 5 + i * 1.7) * 0.22,
            );
            _smokeObj.rotation.set(i, life * 2, i * 0.7);
            _smokeObj.scale.setScalar((0.45 + life * 1.7) * (0.35 + this.openAmount * 0.65));
            _smokeObj.updateMatrix();
            this.smoke.setMatrixAt(i, _smokeObj.matrix);
        }
        this.smoke.instanceMatrix.needsUpdate = true;
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose());
        this.materials.forEach((m) => m.dispose());
    }
}
