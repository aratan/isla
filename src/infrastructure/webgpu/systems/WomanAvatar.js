/**
 * Adapter: woman character loaded from the 3d-human-model GLB asset
 * (TranThiNgocTham.glb → public/assets/human/woman.glb). The model has a
 * skeleton but no clips, so idle / walk / talk poses are procedural. Movement
 * uses the domain CollisionWorld so she never sinks into the terrain or walks
 * through building walls.
 */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const WALK_SPEED = 2.1; // m/s
const TURN_SPEED = 7; // rad/s
const WALK_STEP_PHASE = 7.4;

const BONE_NAMES = [
    'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
    'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
    'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
    'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot',
];

export class WomanAvatar {
    constructor(scene, terrain, collision, spawn = { x: 0, z: 0 }) {
        this.scene = scene;
        this.terrain = terrain;
        this.collision = collision;
        this.group = new THREE.Group();
        this.group.name = 'woman';
        this.scene.add(this.group);

        this.model = null;
        this.bones = {};
        this.rest = {};
        this.ready = false;

        this.state = 'idle'; // idle | walk | talk
        this.phase = 0;
        this.talkClock = 0;
        this.target = null;
        this.walkTimeLeft = 0;
        this.heading = 0;
        this.moved = 0;
        this.onArrive = null;

        this.placeAt(spawn.x, spawn.z);
    }

    async load(url = '/assets/human/woman.glb') {
        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(url);
        this.model = gltf.scene;
        this.model.traverse((o) => {
            if (o.isMesh) {
                o.castShadow = true;
                o.receiveShadow = true;
                o.frustumCulled = false;
            }
            if (o.isBone && BONE_NAMES.includes(o.name)) {
                this.bones[o.name] = o;
                this.rest[o.name] = new THREE.Euler().copy(o.rotation);
            }
        });
        this.group.add(this.model);
        this.ready = true;
        this.placeAt(this.group.position.x, this.group.position.z);
        return this;
    }

    placeAt(x, z) {
        const y = this.collision.groundAt(x, z);
        this.group.position.set(x, y, z);
        this.heading = 0;
        this.group.rotation.y = 0;
    }

    get position() {
        return this.group.position;
    }

    /** Walk toward a world point. Returns false if no path can be started. */
    walkTo(x, z, maxSeconds = 12) {
        if (!this.ready) return false;
        this.target = new THREE.Vector3(x, 0, z);
        this.walkTimeLeft = maxSeconds;
        this.state = 'walk';
        return true;
    }

    stop() {
        this.target = null;
        this.state = 'idle';
    }

    /** Face the camera / a point while talking. */
    talk(duration = 4) {
        this.talkClock = Math.max(this.talkClock, duration);
        if (this.state !== 'walk') this.state = 'talk';
    }

    stopTalk() {
        this.talkClock = 0;
        if (this.state === 'talk') this.state = 'idle';
    }

    _resetBones() {
        for (const name of BONE_NAMES) {
            const bone = this.bones[name];
            if (bone) bone.rotation.copy(this.rest[name]);
        }
    }

    _applyPose(dt, t) {
        this._resetBones();
        const b = this.bones;
        const R = this.rest;
        if (!b.Hips) return;
        const idleSway = Math.sin(t * 1.6) * 0.02;
        const talking = this.talkClock > 0;

        if (this.state === 'walk') {
            this.phase += dt * WALK_STEP_PHASE;
            const s = Math.sin(this.phase);
            const c = Math.cos(this.phase);
            if (b.LeftUpLeg) b.LeftUpLeg.rotation.x = R.LeftUpLeg.x + s * 0.5;
            if (b.RightUpLeg) b.RightUpLeg.rotation.x = R.RightUpLeg.x - s * 0.5;
            if (b.LeftLeg) b.LeftLeg.rotation.x = R.LeftLeg.x + Math.max(0, -s) * 0.85;
            if (b.RightLeg) b.RightLeg.rotation.x = R.RightLeg.x + Math.max(0, s) * 0.85;
            if (b.LeftArm) b.LeftArm.rotation.x = R.LeftArm.x - s * 0.38;
            if (b.RightArm) b.RightArm.rotation.x = R.RightArm.x + s * 0.38;
            if (b.LeftForeArm) b.LeftForeArm.rotation.x = R.LeftForeArm.x - 0.25 - Math.max(0, -s) * 0.2;
            if (b.RightForeArm) b.RightForeArm.rotation.x = R.RightForeArm.x - 0.25 - Math.max(0, s) * 0.2;
            if (b.Spine) b.Spine.rotation.x = R.Spine.x + 0.05;
            if (b.Hips) b.Hips.rotation.y = R.Hips.rotation.y + s * 0.08;
            if (b.Head) b.Head.rotation.y = R.Head.rotation.y + c * 0.05;
            if (talking) {
                if (b.Head) b.Head.rotation.x = R.Head.x + Math.sin(t * 5.2) * 0.06;
            }
        } else if (talking) {
            this.talkClock = Math.max(0, this.talkClock - dt);
            const g = Math.sin(t * 2.8);
            const n = Math.sin(t * 5.6);
            if (b.Head) {
                b.Head.rotation.x = R.Head.x + n * 0.07;
                b.Head.rotation.y = R.Head.y + g * 0.1;
            }
            if (b.RightArm) b.RightArm.rotation.x = R.RightArm.x - 0.55 - g * 0.12;
            if (b.RightForeArm) b.RightForeArm.rotation.x = R.RightForeArm.x - 0.7 - g * 0.2;
            if (b.RightArm) b.RightArm.rotation.z = R.RightArm.z - 0.18;
            if (b.LeftArm) b.LeftArm.rotation.x = R.LeftArm.x - 0.18 + g * 0.06;
            if (b.LeftForeArm) b.LeftForeArm.rotation.x = R.LeftForeArm.x - 0.35;
            if (b.Spine2) b.Spine2.rotation.x = R.Spine2.x + Math.sin(t * 1.7) * 0.03;
            if (this.talkClock <= 0 && this.state === 'talk') this.state = 'idle';
        } else {
            // Idle breathing and gentle weight shift.
            if (b.Spine) b.Spine.rotation.x = R.Spine.x + idleSway;
            if (b.Spine2) b.Spine2.rotation.x = R.Spine2.x - idleSway * 0.6;
            if (b.Head) b.Head.rotation.y = R.Head.y + Math.sin(t * 0.7) * 0.08;
            if (b.LeftArm) b.LeftArm.rotation.z = R.LeftArm.z + idleSway;
            if (b.RightArm) b.RightArm.rotation.z = R.RightArm.z - idleSway;
        }
    }

    update(dt, t) {
        if (!this.ready) return;
        if (this.state === 'walk' && this.target) {
            const p = this.group.position;
            const dx = this.target.x - p.x;
            const dz = this.target.z - p.z;
            const dist = Math.hypot(dx, dz);
            this.walkTimeLeft -= dt;
            if (dist < 0.5 || this.walkTimeLeft <= 0) {
                this.stop();
            } else {
                const step = Math.min(WALK_SPEED * dt, dist);
                const nx = p.x + (dx / dist) * step;
                const nz = p.z + (dz / dist) * step;
                const res = this.collision.move(p.x, p.z, nx, nz, 0.38);
                const moved = Math.hypot(res.x - p.x, res.z - p.z);
                this.moved = moved;
                if (moved < 1e-4 && step > 1e-4) {
                    // Blocked by a wall or the sea: stop instead of pushing through.
                    this.stop();
                } else {
                    p.x = res.x;
                    p.z = res.z;
                    p.y = this.collision.groundAt(p.x, p.z);
                    const desired = Math.atan2(dx, dz);
                    let delta = desired - this.heading;
                    while (delta > Math.PI) delta -= Math.PI * 2;
                    while (delta < -Math.PI) delta += Math.PI * 2;
                    this.heading += Math.max(-TURN_SPEED * dt, Math.min(TURN_SPEED * dt, delta));
                    this.group.rotation.y = this.heading;
                }
            }
        }
        // Keep grounded even when idle (terrain never changes, but safe).
        this.group.position.y = this.collision.groundAt(this.group.position.x, this.group.position.z);
        this._applyPose(dt, t);
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((o) => {
            if (o.isMesh) {
                o.geometry?.dispose?.();
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                mats.forEach((m) => {
                    m?.map?.dispose?.();
                    m?.dispose?.();
                });
            }
        });
    }
}
