/**
 * Adapter: orbit camera controls with damping, polar limits and an optional
 * slow cinematic auto-orbit mode.
 */
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class OrbitCameraControls {
    constructor(camera, domElement) {
        this.camera = camera;
        this.controls = new OrbitControls(camera, domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.06;
        this.controls.target.set(0, 10, 0);
        this.controls.minDistance = 22;
        this.controls.maxDistance = 430;
        this.controls.maxPolarAngle = Math.PI * 0.495;
        this.controls.enablePan = false;
        this.controls.autoRotateSpeed = 0.35;

        // Stop the auto orbit as soon as the user grabs the camera.
        this._onStart = () => this.setAutoRotate(false);
        this.controls.addEventListener('start', this._onStart);

        // Keyboard navigation: W/Z/A/S/D move, arrow keys rotate, space jumps.
        this.keys = new Set();
        this.turnSpeed = 1.4;
        this._onKeyDown = (e) => {
            if (this._isTyping(e)) return;
            const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
            if (OrbitCameraControls.NAV_KEYS.has(k)) {
                this.keys.add(k);
                if (k.startsWith('Arrow') || k === ' ') e.preventDefault();
                this.setAutoRotate(false);
            }
        };
        this._onKeyUp = (e) => {
            const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
            this.keys.delete(k);
        };
        this._onBlur = () => this.keys.clear();
        addEventListener('keydown', this._onKeyDown);
        addEventListener('keyup', this._onKeyUp);
        addEventListener('blur', this._onBlur);
    }

    static NAV_KEYS = new Set([
        'w', 'z', 's', 'a', 'd', 'q', ' ',
        'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
    ]);

    _isTyping(e) {
        const t = e.target;
        return Boolean(t) && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    }

    /** Raw navigation input from the pressed keys. */
    getNavInput() {
        const k = this.keys;
        return {
            forward: (k.has('w') || k.has('z') ? 1 : 0) - (k.has('s') ? 1 : 0),
            strafe: (k.has('d') ? 1 : 0) - (k.has('a') || k.has('q') ? 1 : 0),
            jump: k.has(' '),
            yaw: (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0),
            pitch: (k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0),
        };
    }

    /** Horizontal unit vectors relative to the camera view. */
    getViewAxes() {
        const dir = new THREE.Vector3().subVectors(this.controls.target, this.camera.position);
        dir.y = 0;
        if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
        dir.normalize();
        const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
        return { forward: dir, side };
    }

    _applyRotation(dt) {
        const k = this.keys;
        if (!k.size || dt <= 0) return;
        const c = this.controls;
        const cam = this.camera;
        // Arrow keys rotate around the target (orbit).
        const yaw = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
        const pitch = (k.has('ArrowDown') ? 1 : 0) - (k.has('ArrowUp') ? 1 : 0);
        if (yaw || pitch) {
            const offset = new THREE.Vector3().subVectors(cam.position, c.target);
            const sph = new THREE.Spherical().setFromVector3(offset);
            sph.theta += yaw * this.turnSpeed * dt;
            sph.phi = THREE.MathUtils.clamp(
                sph.phi + pitch * this.turnSpeed * dt,
                c.minPolarAngle,
                c.maxPolarAngle,
            );
            offset.setFromSpherical(sph);
            cam.position.copy(c.target).add(offset);
        }
        c.update();
    }

    update(dt = 0) {
        this._applyRotation(dt);
        this.controls.update();
    }

    setAutoRotate(on) {
        this.controls.autoRotate = Boolean(on);
        this.onAutoRotateChange?.(this.controls.autoRotate);
    }

    toggleAutoRotate() {
        this.setAutoRotate(!this.controls.autoRotate);
    }

    /** Snapshot the current view position, target and orbit limits. */
    saveView() {
        const c = this.controls;
        return {
            position: this.camera.position.clone(),
            target: c.target.clone(),
            minDistance: c.minDistance,
            maxDistance: c.maxDistance,
            minPolarAngle: c.minPolarAngle,
            maxPolarAngle: c.maxPolarAngle,
        };
    }

    /** Restore a snapshot taken with saveView(). */
    restoreView(view) {
        if (!view) return;
        const c = this.controls;
        this.camera.position.copy(view.position);
        c.target.copy(view.target);
        c.minDistance = view.minDistance;
        c.maxDistance = view.maxDistance;
        c.minPolarAngle = view.minPolarAngle;
        c.maxPolarAngle = view.maxPolarAngle;
        c.update();
    }

    /** Move the camera to a point, look at a target and apply orbit limits. */
    focusOn(position, target, limits = {}) {
        const c = this.controls;
        this.camera.position.copy(position);
        c.target.copy(target);
        if (limits.minDistance !== undefined) c.minDistance = limits.minDistance;
        if (limits.maxDistance !== undefined) c.maxDistance = limits.maxDistance;
        if (limits.minPolarAngle !== undefined) c.minPolarAngle = limits.minPolarAngle;
        if (limits.maxPolarAngle !== undefined) c.maxPolarAngle = limits.maxPolarAngle;
        c.update();
    }

    dispose() {
        removeEventListener('keydown', this._onKeyDown);
        removeEventListener('keyup', this._onKeyUp);
        removeEventListener('blur', this._onBlur);
        this.controls.removeEventListener('start', this._onStart);
        this.controls.dispose();
    }
}
