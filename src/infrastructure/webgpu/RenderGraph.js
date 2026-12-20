/**
 * Adapter: TSL post-processing pipeline (RenderPipeline + bloom).
 */
import * as THREE from 'three/webgpu';
import { pass, output } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

export class RenderGraph {
    constructor(renderer, scene, camera) {
        this.pipeline = new THREE.RenderPipeline(renderer);

        const scenePass = pass(scene, camera);
        const sceneColor = scenePass.getTextureNode('output');
        const bloomPass = bloom(sceneColor, 0.32, 0.55, 0.8);

        this.pipeline.outputNode = sceneColor.add(bloomPass);
    }

    render() {
        this.pipeline.render();
    }

    dispose() {
        this.pipeline.dispose();
    }
}
