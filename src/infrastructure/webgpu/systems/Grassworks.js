/**
 * Adapter: local implementation of the Three.js Grassworks v1.2.0 API.
 *
 *   const grassworks = await Grassworks.create({
 *     camera, scene, renderer, terrain,
 *     tileSize: 25, maxDistance: 200,
 *     colorMap: '/assets/color-map.png' | true | THREE.Texture,
 *     grassParams: { ... },
 *   });
 *   grassworks.update(timer); // THREE.Timer each frame
 *
 * Features: terrain-aware placement on a plane-based terrain mesh, instanced
 * tufts, camera-distance fade, GPU wind, and color maps (image, texture or
 * default green) with base-to-tip shading and color variation.
 */
import * as THREE from 'three/webgpu';
import {
    color, float, vec2, vec3, mix, sin, abs, clamp, smoothstep, uniform,
    uv, positionLocal, positionWorld, cameraPosition, texture, instancedBufferAttribute,
} from 'three/tsl';
import { createGrassTuftGeometry } from './grassGeometry.js';

const DEFAULT_GRASS_PARAMS = {
    count: 32000,
    bladeHeight: 0.72,
    minHeight: 1.1,
    maxHeight: 22,
    maxSlope: 0.46,
    minScale: 0.55,
    maxScale: 1.1,
    baseColor: 0x55763a,
    tipColor: 0x8fb04a,
    variationColor: 0xb8a94a,
    colorVariationIntensity: 1,
    baseColorDarkness: 0.42,
    windStrength: 0.16,
    windSpeed: 1.1,
};

function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Build a bilinear height/slope sampler from a plane-based terrain mesh geometry. */
function createTerrainSampler(terrainMesh) {
    const geometry = terrainMesh.geometry;
    const pos = geometry.attributes.position;
    const params = geometry.parameters || {};
    const width = params.width ?? 100;
    const height = params.height ?? width;
    const segX = params.widthSegments ?? 1;
    const segZ = params.heightSegments ?? segX;
    const resX = segX + 1;
    const resZ = segZ + 1;
    const heights = new Float32Array(resX * resZ);

    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const ix = Math.min(segX, Math.max(0, Math.round((x / width + 0.5) * segX)));
        const iz = Math.min(segZ, Math.max(0, Math.round((z / height + 0.5) * segZ)));
        heights[iz * resX + ix] = y;
    }

    const stepX = width / segX;
    const stepZ = height / segZ;

    const heightAt = (x, z) => {
        const gx = (x / width + 0.5) * segX;
        const gz = (z / height + 0.5) * segZ;
        const ix = Math.min(segX - 1, Math.max(0, Math.floor(gx)));
        const iz = Math.min(segZ - 1, Math.max(0, Math.floor(gz)));
        const fx = Math.min(1, Math.max(0, gx - ix));
        const fz = Math.min(1, Math.max(0, gz - iz));
        const a = heights[iz * resX + ix];
        const b = heights[iz * resX + ix + 1];
        const c = heights[(iz + 1) * resX + ix];
        const d = heights[(iz + 1) * resX + ix + 1];
        return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    };

    const slopeAt = (x, z) => {
        const dx = (heightAt(x + stepX, z) - heightAt(x - stepX, z)) / (2 * stepX);
        const dz = (heightAt(x, z + stepZ) - heightAt(x, z - stepZ)) / (2 * stepZ);
        return 1 - 1 / Math.sqrt(1 + dx * dx + dz * dz);
    };

    return { width, height, heightAt, slopeAt };
}

function loadColorMapTexture(source) {
    return new Promise((resolve, reject) => {
        const loader = new THREE.TextureLoader();
        loader.load(
            source,
            (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.wrapS = THREE.ClampToEdgeWrapping;
                tex.wrapT = THREE.ClampToEdgeWrapping;
                resolve(tex);
            },
            undefined,
            reject,
        );
    });
}

export class Grassworks {
    /** Create and initialize the grass system. */
    static async create(config) {
        const grassworks = new Grassworks(config);
        await grassworks._init(config);
        return grassworks;
    }

    constructor(config = {}) {
        this.config = config;
        this.group = new THREE.Group();
        this.group.name = 'Grassworks';
        this.mesh = null;
        this.geometry = null;
        this.material = null;
        this.uTime = uniform(0);
        this.ownedTexture = null;
        this.tileSize = config.tileSize ?? 25;
        this.maxDistance = config.maxDistance ?? 200;
        this.grassParams = { ...DEFAULT_GRASS_PARAMS, ...(config.grassParams || {}) };
    }

    async _init(config) {
        const { camera, scene, renderer, terrain } = config;
        if (!camera || !scene || !renderer || !terrain) {
            throw new Error('Grassworks.create needs camera, scene, renderer and terrain');
        }
        this.camera = camera;
        this.scene = scene;
        this.renderer = renderer;
        this.terrainMesh = terrain;

        const sampler = createTerrainSampler(terrain);
        this.sampler = sampler;

        const colorMapSource = config.colorMap ?? null;
        let colorMapTexture = null;
        let flatMapColor = null;
        if (colorMapSource === true) {
            flatMapColor = 0x4a8f1e; // default green
        } else if (typeof colorMapSource === 'string') {
            colorMapTexture = await loadColorMapTexture(colorMapSource);
            this.ownedTexture = colorMapTexture;
        } else if (colorMapSource && colorMapSource.isTexture) {
            colorMapTexture = colorMapSource;
        }

        const placements = this._planInstances(sampler, terrain, this.grassParams);
        this._buildMesh(placements, sampler, colorMapTexture, flatMapColor);

        this.scene.add(this.group);
        this.group.add(this.mesh);
    }

    _planInstances(sampler, terrain, p) {
        const rand = mulberry32((this.config.seed ?? 1337) + 911);
        const world = terrain.matrixWorld || new THREE.Matrix4();
        const items = [];
        const local = new THREE.Vector3();
        const { width, height, heightAt, slopeAt } = sampler;
        const halfW = width / 2;
        const halfH = height / 2;

        const maxAttempts = p.count * 40;
        for (let attempt = 0; attempt < maxAttempts && items.length < p.count; attempt++) {
            const lx = (rand() - 0.5) * width;
            const lz = (rand() - 0.5) * height;
            if (Math.abs(lx) > halfW || Math.abs(lz) > halfH) continue;

            const y = heightAt(lx, lz);
            if (y < p.minHeight || y > p.maxHeight) continue;
            if (slopeAt(lx, lz) > p.maxSlope) continue;

            const scale = p.minScale + rand() * (p.maxScale - p.minScale);
            local.set(lx, y, lz).applyMatrix4(world);
            items.push({
                x: local.x,
                y: local.y - 0.02,
                z: local.z,
                rotation: rand() * Math.PI * 2,
                scale: scale * p.bladeHeight,
                stretch: 0.82 + rand() * 0.4,
                variation: rand(),
            });
        }
        return items;
    }

    _buildMesh(items, sampler, colorMapTexture, flatMapColor) {
        const count = items.length;
        const geometry = createGrassTuftGeometry();
        this.geometry = geometry;

        const obj = new THREE.Object3D();
        const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardNodeMaterial(), Math.max(count, 1));
        mesh.count = count;
        mesh.name = 'GrassworksField';
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = true;

        const instancePos = new Float32Array(Math.max(count, 1) * 3);
        const variation = new Float32Array(Math.max(count, 1));

        for (let i = 0; i < count; i++) {
            const it = items[i];
            obj.position.set(it.x, it.y, it.z);
            obj.rotation.set(0, it.rotation, 0);
            obj.scale.set(it.scale, it.scale * it.stretch, it.scale);
            obj.updateMatrix();
            mesh.setMatrixAt(i, obj.matrix);
            instancePos[i * 3] = it.x;
            instancePos[i * 3 + 1] = it.y;
            instancePos[i * 3 + 2] = it.z;
            variation[i] = it.variation;
        }
        mesh.instanceMatrix.needsUpdate = true;

        const instancePosAttr = new THREE.InstancedBufferAttribute(instancePos, 3);
        const variationAttr = new THREE.InstancedBufferAttribute(variation, 1);
        this.instancePosAttr = instancePosAttr;
        this.variationAttr = variationAttr;

        const p = this.grassParams;
        const maxDistance = this.maxDistance;
        const sizeW = sampler.width;
        const sizeH = sampler.height;

        const instPos = instancedBufferAttribute(instancePosAttr);
        const variationNode = instancedBufferAttribute(variationAttr);
        const heightT = uv().y;
        const bend = heightT.mul(heightT);

        // Distance fade: collapse tufts toward their ground point near maxDistance.
        const dist = vec2(instPos.x.sub(cameraPosition.x), instPos.z.sub(cameraPosition.z)).length();
        const keep = float(1).sub(smoothstep(float(maxDistance * 0.8), float(maxDistance), dist));

        // Wind sway in world space.
        const basePos = positionLocal;
        const phase = this.uTime
            .mul(p.windSpeed)
            .add(basePos.x.mul(0.16))
            .add(basePos.z.mul(0.13));
        const gust = sin(phase).add(sin(phase.mul(2.3).add(basePos.x.mul(0.07))).mul(0.3));
        const sway = gust.mul(bend).mul(p.windStrength).mul(keep);
        const displaced = mix(instPos, basePos, keep).add(vec3(
            sway,
            bend.mul(abs(sway)).mul(-0.35),
            sway.mul(0.55),
        ));

        // Color: color map (or default green / procedural) + variation + tip lift.
        let mapColor;
        if (colorMapTexture) {
            const mapUv = vec2(
                positionWorld.x.div(sizeW).add(0.5),
                positionWorld.z.div(sizeH).add(0.5),
            );
            mapColor = texture(colorMapTexture, mapUv).rgb;
        } else if (flatMapColor !== null) {
            mapColor = color(flatMapColor);
        } else {
            mapColor = mix(color(p.baseColor), color(p.tipColor), heightT);
        }

        const baseDarkness = mix(float(p.baseColorDarkness), float(1.0), heightT);
        const spatial = sin(positionWorld.x.mul(0.31)).mul(sin(positionWorld.z.mul(0.27))).mul(0.5).add(0.5);
        const vAmount = clamp(spatial.add(variationNode).mul(0.5), float(0), float(1))
            .mul(0.15)
            .mul(p.colorVariationIntensity);
        const varied = mix(mapColor.mul(baseDarkness), color(p.variationColor), vAmount);
        const tipLift = mix(float(0.88), float(1.12), heightT);

        const material = new THREE.MeshStandardNodeMaterial({
            roughness: 0.82,
            metalness: 0,
            side: THREE.FrontSide,
        });
        material.positionNode = displaced;
        material.colorNode = varied.mul(tipLift);

        this.material = material;
        mesh.material = material;
        this.mesh = mesh;
    }

    /** Advance wind time. Accepts a THREE.Timer (or a number in seconds). */
    update(timer) {
        let elapsed = 0;
        if (typeof timer === 'number') elapsed = timer;
        else if (timer && typeof timer.getElapsed === 'function') elapsed = timer.getElapsed();
        this.uTime.value = elapsed;
    }

    dispose() {
        this.group.removeFromParent();
        this.geometry?.dispose();
        this.material?.dispose();
        this.ownedTexture?.dispose();
    }
}
