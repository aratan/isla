/**
 * Adapter: Catholic cathedral on the island summit with twin bell towers,
 * crosses, stained-glass windows, altar and prayer benches.
 */
import * as THREE from 'three/webgpu';
import { color, positionWorld, mx_noise_float } from 'three/tsl';
import { Palette } from '../../../domain/value-objects/Palette.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCathedralGeometries, CATHEDRAL_DIMS } from './cathedralGeometry.js';
import { createStainedGlassMaterial } from '../materials/StainedGlassMaterial.js';
import { createStoneMaterial, createWoodMaterial } from '../materials/BuildingSurface.js';

const _bench = new THREE.Object3D();
// Rows stay in the front arm of the nave, in front of the crossing.
const BENCH_ROWS = [4.6, 3.2, 1.8, 0.4];
const BENCH_COLS = [-2.5, 2.5];

export class CathedralSystem {
    constructor(spec, textures = null) {
        this.group = new THREE.Group();
        const geo = createCathedralGeometries();
        const grime = mx_noise_float(positionWorld.mul(0.85)).mul(0.14).add(0.9);

        const stoneMat = createStoneMaterial(textures, {
            fallbackColor: Palette.cathedral.stone,
            tint: [1.02, 0.98, 0.88],
            scale: 0.36,
            roughness: 0.88,
        });
        const floorMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0 });
        floorMat.colorNode = color(Palette.cathedral.stoneDark).mul(grime);
        const roofMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
        roofMat.colorNode = color(Palette.cathedral.roof).mul(grime)
            .mul(mx_noise_float(positionWorld.mul(2.4)).mul(0.2).add(0.86));
        const darkMat = new THREE.MeshStandardNodeMaterial({ color: 0x141210, roughness: 0.95 });
        // Wooden doors, ceiling and prayer benches share the plank texture.
        const woodMat = createWoodMaterial(textures, {
            fallbackColor: Palette.cathedral.wood,
            tint: [0.95, 0.82, 0.68],
            scale: 0.8,
            roughness: 0.72,
        });
        const goldMat = new THREE.MeshStandardNodeMaterial({
            color: Palette.cathedral.gold, roughness: 0.28, metalness: 0.85,
        });
        this.glassMat = createStainedGlassMaterial();
        this.flameMat = new THREE.MeshStandardNodeMaterial({
            color: 0xffb24a, emissive: new THREE.Color(0xffb24a), emissiveIntensity: 2.4,
        });

        const add = (geometry, material, cast = true) => {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.castShadow = cast;
            mesh.receiveShadow = true;
            this.group.add(mesh);
            return mesh;
        };

        // Stone terrace fills the gap down to the sloped terrain.
        const plinth = add(geo.plinth, stoneMat);
        plinth.scale.set(25, spec.plinthDepth, 29);
        plinth.position.y = -spec.plinthDepth / 2;

        add(geo.stoneGeo, stoneMat);
        add(geo.roofGeo, roofMat);
        add(geo.darkGeo, darkMat, false);
        add(geo.glassGeo, this.glassMat, false);
        add(geo.woodGeo, woodMat);
        add(geo.floorGeo, floorMat, false);
        add(geo.altarStoneGeo, stoneMat);
        add(geo.goldGeo, goldMat);
        add(geo.ceilingGeo, woodMat, false);
        add(geo.chandelierGeo, goldMat, false);
        add(geo.chandelierFlameGeo, this.flameMat, false);

        // Warm chandelier lights inside the nave.
        this.chandelierLights = [];
        for (const z of [2.4, CATHEDRAL_DIMS.armZ]) {
            const light = new THREE.PointLight(0xffc27a, 0, 20, 1.8);
            light.position.set(0, 6.4, z);
            this.chandelierLights.push(light);
            this.group.add(light);
        }

        // Prayer benches: 6 rows x 2 columns facing the altar.
        const benches = new THREE.InstancedMesh(geo.bench, woodMat, BENCH_ROWS.length * BENCH_COLS.length);
        let idx = 0;
        for (const z of BENCH_ROWS) {
            for (const x of BENCH_COLS) {
                _bench.position.set(x, 0.2, z);
                _bench.rotation.set(0, 0, 0);
                _bench.updateMatrix();
                benches.setMatrixAt(idx++, _bench.matrix);
            }
        }
        benches.instanceMatrix.needsUpdate = true;
        benches.castShadow = true;
        benches.receiveShadow = true;
        this.group.add(benches);

        // Altar candles (sticks + emissive flames).
        this.flames = [];
        for (const sx of [-1, 1]) {
            const stick = add(geo.candleStick, goldMat);
            stick.position.set(sx * 1.1, 1.4, -7.5);
            const flame = add(geo.candle, this.flameMat, false);
            flame.position.set(sx * 1.1, 2.03, -7.5);
            this.flames.push(flame);
        }

        this.light = new THREE.PointLight(Palette.cathedral.warm, 0, 36, 1.6);
        this.light.position.set(0, 6.5, -1.5);
        this.altarLight = new THREE.PointLight(0xffc27a, 0, 15, 1.8);
        this.altarLight.position.set(0, 3.0, -6.4);
        this.frontLight = new THREE.PointLight(0xffc27a, 0, 26, 1.8);
        this.frontLight.position.set(0, 4.5, 12.5);
        this.group.add(this.light, this.altarLight, this.frontLight);

        this.group.position.set(spec.x, spec.y, spec.z);
        this.group.rotation.y = spec.heading;

        // Framed paintings (public-domain art, Wikimedia Commons):
        // right transept end wall (+X): "Inmaculada Concepción" by Murillo.
        // left transept end wall (-X): "San José con el Niño" by Guido Reni.
        // altar wall (-Z): "Cristo crucificado" by Velázquez, large and centered.
        this.artTextures = [];
        this.artGeometries = [];
        this.artMaterials = [];
        const artLoader = new THREE.TextureLoader();
        const addPainting = (url, x, y, z, ry, width, height, frameT = 0.09) => {
            const tex = artLoader.load(url);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            this.artTextures.push(tex);

            const artMat = new THREE.MeshStandardNodeMaterial({
                map: tex,
                roughness: 0.9,
                metalness: 0,
                emissive: 0xffffff,
                emissiveIntensity: 0.16,
                emissiveMap: tex,
            });
            this.artMaterials.push(artMat);

            const canvas = new THREE.Mesh(new THREE.PlaneGeometry(width, height), artMat);
            canvas.position.set(x, y, z);
            canvas.rotation.y = ry;
            canvas.receiveShadow = true;
            this.group.add(canvas);

            // Gold frame: four bars around the canvas, pushed toward the viewer.
            const t = frameT;
            const depth = 0.12;
            const fw = width + t * 2;
            const fh = height + t * 2;
            const bars = [
                new THREE.BoxGeometry(fw, t, depth).translate(0, height / 2 + t / 2, 0),
                new THREE.BoxGeometry(fw, t, depth).translate(0, -height / 2 - t / 2, 0),
                new THREE.BoxGeometry(t, height, depth).translate(width / 2 + t / 2, 0, 0),
                new THREE.BoxGeometry(t, height, depth).translate(-width / 2 - t / 2, 0, 0),
            ];
            const frameGeo = mergeGeometries(bars, false);
            bars.forEach((b) => b.dispose());
            const frame = new THREE.Mesh(frameGeo, goldMat);
            frame.position.set(x, y, z);
            frame.rotation.y = ry;
            frame.translateZ(0.02);
            frame.castShadow = true;
            this.group.add(frame);
            this.artGeometries.push(canvas.geometry, frameGeo);
        };
        // Transept end walls sit at x = ±9.5 (inner face); frames hang slightly in front.
        const armZ = CATHEDRAL_DIMS.armZ;
        addPainting('/assets/church/virgen-maria.jpg', 9.44, 2.75, armZ, -Math.PI / 2, 1.55, 2.3);
        addPainting('/assets/church/san-jose.jpg', -9.44, 2.75, armZ, Math.PI / 2, 1.8, 2.2);
        // Altar wall inner face is at z = -9.5; the crucifix hangs above the altar.
        addPainting('/assets/church/cristo-crucificado.jpg', 0, 4.9, -9.42, 0, 3.1, 4.62, 0.14);

        this.geometries = Object.values(geo);
        this.materials = [
            stoneMat, floorMat, roofMat, darkMat, woodMat, goldMat,
            this.glassMat, this.flameMat,
        ];
    }

    update(t, dayFactor) {
        const night = 1 - dayFactor;
        const flicker = 1 + Math.sin(t * 8.7) * 0.05 + Math.sin(t * 14.9) * 0.03;
        this.glassMat.userData.glow.value = 0.75 + night * 1.75 * flicker;
        this.light.intensity = 16 + night * 150 * flicker;
        this.altarLight.intensity = 8 + night * 42 * flicker;
        this.frontLight.intensity = night * 38 * flicker;
        // Chandeliers come on one after the other as night falls.
        const ramp = (a, b) => {
            const x = Math.min(1, Math.max(0, (night - a) / (b - a)));
            return x * x * (3 - 2 * x);
        };
        this.chandelierLights[0].intensity = (6 + ramp(0.15, 0.3) * 52) * flicker;
        this.chandelierLights[1].intensity = (2 + ramp(0.35, 0.5) * 48) * flicker;
        this.flameMat.emissiveIntensity = 2.2 + Math.sin(t * 11.3) * 0.25;
    }

    dispose() {
        this.geometries.forEach((g) => g.dispose());
        this.materials.forEach((m) => m.dispose());
        this.artGeometries.forEach((g) => g.dispose());
        this.artMaterials.forEach((m) => m.dispose());
        this.artTextures.forEach((t) => t.dispose());
    }
}
