/**
 * Procedural palm geometry: curved bent trunk and a merged crown of fronds.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TRUNK_HEIGHT = 8;
export const TRUNK_BEND = 1.65;

export function bendOffset(t) {
    return TRUNK_BEND * t * t;
}

export function createTrunkGeometry() {
    const geometry = new THREE.CylinderGeometry(0.17, 0.36, TRUNK_HEIGHT, 8, 14, false);
    geometry.translate(0, TRUNK_HEIGHT / 2, 0);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const t = y / TRUNK_HEIGHT;
        // Subtle taper plus curve toward the sea; ring bumps for trunk rings.
        const ring = 1 + Math.sin(t * 34) * 0.05;
        pos.setX(i, pos.getX(i) * ring + bendOffset(t));
        pos.setZ(i, pos.getZ(i) * ring);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    return geometry;
}

function createFrondGeometry(length = 6.4, width = 0.95, rings = 10) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= rings; i++) {
        const t = i / rings;
        const z = t * length;
        const spineY = 0.6 * t - 1.9 * t * t;
        const hw = width * Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - 0.08 * t) + 0.025;
        const edgeDrop = 0.45 * (hw / width);

        positions.push(-hw, spineY - edgeDrop, z);
        positions.push(0, spineY, z);
        positions.push(hw, spineY - edgeDrop, z);
        uvs.push(0, t, 0.5, t, 1, t);
    }

    for (let i = 0; i < rings; i++) {
        const a = i * 3;
        const b = (i + 1) * 3;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
        indices.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

export function createCrownGeometry(frondCount = 14, seed = 7) {
    const base = createFrondGeometry();
    const parts = [];
    let s = seed >>> 0;
    const rand = () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 4294967296;
    };

    for (let i = 0; i < frondCount; i++) {
        const frond = base.clone();
        const level = frondCount > 1 ? i / (frondCount - 1) : 0;
        const lift = 0.02 + 0.8 * Math.pow(level, 0.85) + rand() * 0.08;
        const yaw = i * 2.39996 + rand() * 0.25;
        frond.rotateX(-lift);
        frond.rotateZ((rand() - 0.5) * 0.22);
        frond.rotateY(yaw);
        frond.translate((rand() - 0.5) * 0.12, level * 0.22, (rand() - 0.5) * 0.12);
        parts.push(frond);
    }
    base.dispose();

    const merged = mergeGeometries(parts, false);
    parts.forEach((part) => part.dispose());
    return merged;
}
