/**
 * Adapter: ocean surface mesh + encoded terrain height texture for shore foam.
 */
import * as THREE from 'three/webgpu';
import { createWaterMaterial } from '../materials/WaterMaterial.js';

const HEIGHT_TEX_SIZE = 256;

function buildHeightTexture(terrain) {
    const { size, half, minHeight, maxHeight } = terrain;
    const data = new Uint8Array(HEIGHT_TEX_SIZE * HEIGHT_TEX_SIZE * 4);
    const range = maxHeight - minHeight || 1;

    for (let tz = 0; tz < HEIGHT_TEX_SIZE; tz++) {
        const z = -half + ((tz + 0.5) / HEIGHT_TEX_SIZE) * size;
        for (let tx = 0; tx < HEIGHT_TEX_SIZE; tx++) {
            const x = -half + ((tx + 0.5) / HEIGHT_TEX_SIZE) * size;
            const h = terrain.heightAt(x, z);
            const norm = Math.min(1, Math.max(0, (h - minHeight) / range));
            const i = (tz * HEIGHT_TEX_SIZE + tx) * 4;
            data[i] = Math.round(norm * 255);
            data[i + 1] = 0;
            data[i + 2] = 0;
            data[i + 3] = 255;
        }
    }

    const tex = new THREE.DataTexture(
        data, HEIGHT_TEX_SIZE, HEIGHT_TEX_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType,
    );
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
}

export class OceanSystem {
    constructor(terrain, waterCfg) {
        this.heightTex = buildHeightTexture(terrain);
        this.material = createWaterMaterial({
            heightTex: this.heightTex,
            terrainSize: terrain.size,
            minHeight: terrain.minHeight,
            maxHeight: terrain.maxHeight,
            seaLevel: waterCfg.seaLevel,
            waveScale: waterCfg.waveScale,
        });

        const geometry = new THREE.PlaneGeometry(
            waterCfg.size, waterCfg.size, waterCfg.segments, waterCfg.segments,
        );
        geometry.rotateX(-Math.PI / 2);

        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.position.y = waterCfg.seaLevel;
        this.mesh.receiveShadow = true;
        this.mesh.frustumCulled = false;
    }

    dispose() {
        this.mesh.geometry.dispose();
        this.material.dispose();
        this.heightTex.dispose();
    }
}
