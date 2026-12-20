/**
 * TSL material: leaded stained glass with multicolour panes and a night glow.
 */
import * as THREE from 'three/webgpu';
import {
    abs, float, floor, fract, max, mix, smoothstep, uniform, uv, vec2, vec3,
} from 'three/tsl';

export function createStainedGlassMaterial() {
    const glow = uniform(1.0);
    const cell = uv().mul(vec2(6, 9));
    const id = floor(cell);
    const f = fract(cell);

    // Deterministic pane hue from the cell index.
    const h = fract(id.x.mul(12.9898).add(id.y.mul(78.233)).sin().mul(43758.5453));

    let col = mix(vec3(0.08, 0.2, 0.85), vec3(0.85, 0.1, 0.12), smoothstep(0.18, 0.26, h));
    col = mix(col, vec3(0.98, 0.72, 0.1), smoothstep(0.38, 0.44, h));
    col = mix(col, vec3(0.1, 0.62, 0.28), smoothstep(0.56, 0.62, h));
    col = mix(col, vec3(0.58, 0.16, 0.78), smoothstep(0.78, 0.84, h));

    const edge = max(abs(f.x.sub(0.5)), abs(f.y.sub(0.5)));
    const lead = smoothstep(0.4, 0.46, edge);
    const glass = mix(col, vec3(0.03, 0.03, 0.035), lead);

    const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.18, metalness: 0.05 });
    mat.colorNode = glass;
    mat.emissiveNode = glass.mul(glow).mul(float(1).sub(lead)).mul(0.9);
    mat.userData.glow = glow;
    return mat;
}
