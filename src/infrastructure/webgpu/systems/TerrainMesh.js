/**
 * Adapter: builds the terrain BufferGeometry from the domain height field.
 */
import * as THREE from 'three/webgpu';
import { createTerrainMaterial } from '../materials/TerrainMaterial.js';
import { createTerrainTextures, disposeTerrainTextures } from '../../assets/ProceduralTextures.js';

export class TerrainMesh {
    constructor(terrain, textures = createTerrainTextures()) {
        const { size, segments } = terrain;
        const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
        geometry.rotateX(-Math.PI / 2);

        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
            positions.setY(i, terrain.heights[i]);
        }
        positions.needsUpdate = true;
        geometry.computeVertexNormals();

        this.textures = textures;
        this.material = createTerrainMaterial(this.textures);
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.receiveShadow = true;
        this.mesh.castShadow = false;
        this.mesh.frustumCulled = false;
    }

    dispose() {
        this.mesh.geometry.dispose();
        this.material.dispose();
        disposeTerrainTextures(this.textures);
    }
}
