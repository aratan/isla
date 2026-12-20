/**
 * Adapter: sun with calibrated shadows, moon fill light, IBL environment,
 * atmosphere (fog) and sky uniforms.
 */
import * as THREE from 'three/webgpu';
import { createSkyMaterial } from './materials/SkyMaterial.js';
import { createSkyEnvironmentTexture } from './SkyEnvironment.js';
import { smoothstep } from '../../application/Random.js';

const _sunDir = new THREE.Vector3();
const _moonDir = new THREE.Vector3();
const _cZenith = new THREE.Color();
const _cHorizon = new THREE.Color();
const _cSun = new THREE.Color();
const _cFog = new THREE.Color();
const _cDusk = new THREE.Color();
const _cDay = new THREE.Color();

export class LightingRig {
    constructor(scene, palette) {
        this.scene = scene;
        this.palette = palette;

        this.sun = new THREE.DirectionalLight(palette.sun.day, 3.0);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(2048, 2048);
        this.sun.shadow.bias = -0.0005;
        this.sun.shadow.normalBias = 0.02;
        const cam = this.sun.shadow.camera;
        cam.left = -175;
        cam.right = 175;
        cam.top = 175;
        cam.bottom = -175;
        cam.near = 20;
        cam.far = 800;
        scene.add(this.sun, this.sun.target);

        // Cool moon light at night, no shadows.
        this.moon = new THREE.DirectionalLight(0x9fb6e0, 0);
        scene.add(this.moon);

        this.hemi = new THREE.HemisphereLight(palette.sky.dayHorizon, palette.terrain.sand, 1.0);
        scene.add(this.hemi);

        scene.fog = new THREE.FogExp2(palette.fog.day, palette.fogDensity);
        scene.background = new THREE.Color(palette.fog.day);

        this.envTexture = createSkyEnvironmentTexture();
        scene.environment = this.envTexture;
        scene.environmentIntensity = 1.0;
        this.hasHdri = false;

        this.skyMaterial = createSkyMaterial();
        this.sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 40, 20), this.skyMaterial);
        this.sky.frustumCulled = false;
        this.sky.renderOrder = -1;
        scene.add(this.sky);
    }

    /** Swap the procedural IBL for a loaded HDR environment. */
    setEnvironmentTexture(tex) {
        if (!tex) return;
        const old = this.envTexture;
        this.envTexture = tex;
        this.hasHdri = true;
        this.scene.environment = tex;
        old?.dispose?.();
    }

    update(t, director) {
        const { palette, sun, moon, hemi, scene, skyMaterial } = this;
        const day = director.getDayFactor(t);
        director.getSunDirection(t, _sunDir);
        _moonDir.copy(_sunDir).negate();

        // Warm tint only around sunrise and sunset.
        const dusk = (1 - smoothstep(0.0, 0.4, Math.abs(_sunDir.y))) *
            smoothstep(-0.22, 0.04, _sunDir.y);

        _cZenith.setHex(palette.sky.nightZenith).lerp(_cDay.setHex(palette.sky.dayZenith), day);
        _cHorizon.setHex(palette.sky.nightHorizon).lerp(_cDay.setHex(palette.sky.dayHorizon), day);
        _cHorizon.lerp(_cDusk.setHex(palette.sky.duskHorizon), dusk * 0.85);

        _cSun.setHex(palette.sun.night).lerp(_cDay.setHex(palette.sun.day), day);
        _cSun.lerp(_cDusk.setHex(palette.sun.dusk), dusk);

        _cFog.setHex(palette.fog.night).lerp(_cDay.setHex(palette.fog.day), day);
        _cFog.lerp(_cDusk.setHex(palette.fog.dusk), dusk * 0.7);

        sun.position.copy(_sunDir).multiplyScalar(340);
        sun.color.copy(_cSun);
        sun.intensity = 0.1 + day * 3.1 + dusk * 0.5;
        sun.target.position.set(0, 0, 0);

        moon.position.copy(_moonDir).multiplyScalar(320);
        moon.intensity = (1 - day) * 0.55 + dusk * 0.15;

        hemi.color.copy(_cHorizon);
        hemi.groundColor.setHex(palette.terrain.sand);
        hemi.intensity = 0.42 + day * 0.98;

        scene.fog.color.copy(_cFog);
        scene.background.copy(_cFog);
        scene.environmentIntensity = this.hasHdri ? 0.12 + day * 0.85 : 0.22 + day * 0.9;

        const u = skyMaterial.userData.uniforms;
        u.uZenith.value.copy(_cZenith);
        u.uHorizon.value.copy(_cHorizon);
        u.uSunColor.value.copy(_cSun);
        u.uSunDir.value.copy(_sunDir);
        u.uMoonDir.value.copy(_moonDir);
        u.uNight.value = 1 - day;

        return day;
    }

    dispose() {
        this.scene.environment = null;
        this.envTexture.dispose();
        this.sky.geometry.dispose();
        this.skyMaterial.dispose();
        this.sun.dispose?.();
        this.moon.dispose?.();
    }
}
