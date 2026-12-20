/**
 * TSL ocean material: directional Gerstner swell with deep-water dispersion,
 * wind-aligned fine chop, real wave normals, depth-tinted color with sandy
 * shallows and caustics, layered shore foam plus open-ocean whitecaps.
 * Physical water parameters (IOR 1.333, clearcoat).
 */
import * as THREE from 'three/webgpu';
import {
    vec2, vec3, float, color, mix, smoothstep, time, texture, positionLocal,
    positionWorld, mx_noise_float,
} from 'three/tsl';
import { bumpNormal } from './bumpNormal.js';
import { Palette } from '../../../domain/value-objects/Palette.js';

const GRAVITY = 9.81;

export function createWaterMaterial({ heightTex, terrainSize, minHeight, maxHeight, seaLevel, waveScale = 1 }) {
    const material = new THREE.MeshPhysicalNodeMaterial({
        roughness: Palette.waterRoughness.calm,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        ior: Palette.waterIor,
        transparent: true,
        depthWrite: true,
    });

    const t = time;
    const p = positionLocal;

    // --- Depth from terrain height map (planar, undisplaced) ---------------
    const uvH = positionWorld.xz.div(terrainSize).add(vec2(0.5, 0.5));
    const hNorm = texture(heightTex, uvH).r;
    const terrainY = hNorm.mul(float(maxHeight - minHeight)).add(float(minHeight));
    const depth = float(seaLevel).sub(terrainY);

    // Waves lose amplitude over the shoaling seabed.
    const shoal = smoothstep(0.3, 5.0, depth);

    // --- Directional Gerstner swell ----------------------------------------
    // A spread of wave components around a prevailing wind direction, each
    // travelling with the correct deep-water dispersion w = sqrt(g * k).
    const windAngle = 0.5;
    const waveDefs = [
        { spread: 0.00, wavelength: 130, amp: 0.55, steep: 0.55 },
        { spread: 0.22, wavelength: 92, amp: 0.34, steep: 0.60 },
        { spread: -0.18, wavelength: 62, amp: 0.24, steep: 0.68 },
        { spread: 0.42, wavelength: 44, amp: 0.15, steep: 0.72 },
        { spread: -0.38, wavelength: 30, amp: 0.09, steep: 0.78 },
        { spread: 0.12, wavelength: 20, amp: 0.055, steep: 0.80 },
    ];

    let dispX = float(0);
    let dispY = float(0);
    let dispZ = float(0);
    let maxAmp = 0;

    for (const w of waveDefs) {
        const angle = windAngle + w.spread;
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);
        const k = (Math.PI * 2) / w.wavelength;
        const omega = Math.sqrt(GRAVITY * k);

        // phase = k * (dir . position) - omega * t
        const phase = p.x.mul(k * dirX).add(p.z.mul(k * dirZ)).sub(t.mul(omega));
        const s = phase.sin();
        const c = phase.cos();
        const amp = w.amp * waveScale;
        const hAmp = w.steep * amp;

        dispY = dispY.add(s.mul(amp).mul(shoal));
        dispX = dispX.add(c.mul(hAmp * dirX).mul(shoal));
        dispZ = dispZ.add(c.mul(hAmp * dirZ).mul(shoal));
        maxAmp += amp;
    }

    // Slow, subtle tide keeping the surface alive without bobbing the shore.
    const tide = t.mul(0.12).sin().mul(0.05);
    material.positionNode = vec3(
        p.x.add(dispX),
        p.y.add(dispY).add(tide),
        p.z.add(dispZ),
    );

    // --- Normals from the real wave field ----------------------------------
    // Feed the displaced height (waves + wind-aligned chop) to the screen-space
    // gradient method so lighting reacts to the swell, not just to ripples.
    const windX = Math.cos(windAngle);
    const windZ = Math.sin(windAngle);
    const along = positionWorld.x.mul(windX).add(positionWorld.z.mul(windZ));
    const across = positionWorld.x.mul(-windZ).add(positionWorld.z.mul(windX));

    const ch1 = mx_noise_float(vec2(along.mul(0.30), across.mul(1.30)).add(vec2(t.mul(0.55), t.mul(0.12))));
    const ch2 = mx_noise_float(vec2(along.mul(0.85), across.mul(2.60)).sub(vec2(t.mul(0.95), t.mul(0.30))));
    const ch3 = mx_noise_float(vec2(along.mul(1.90), across.mul(4.20)).add(vec2(t.mul(1.50), t.mul(-0.55))));
    const chop = ch1.mul(0.55).add(ch2.mul(0.30)).add(ch3.mul(0.15));
    const normalHeight = dispY.add(chop.mul(0.11));
    material.normalNode = bumpNormal(normalHeight, 1.0);

    // --- Color: depth-tinted with sandy shallows and moving caustics -------
    const shallow = smoothstep(7.0, 0.6, depth);
    const veryShallow = smoothstep(2.2, 0.15, depth);
    const baseColor = mix(color(Palette.water.deep), color(Palette.water.shallow), shallow);
    const caustic = mx_noise_float(positionWorld.xz.mul(0.42).add(vec2(t.mul(0.21), t.mul(-0.17)))).abs();
    const clearShallow = mix(baseColor, color(0xcbb98f), veryShallow.mul(0.35));
    const waterColor = mix(clearShallow, color(0x9fe3d8), caustic.mul(shallow).mul(0.22));

    // --- Foam: shore bands + open-ocean whitecaps on wave crests ------------
    const n1 = mx_noise_float(positionWorld.xz.mul(0.28).add(vec2(t.mul(0.32), t.mul(0.21))));
    const n2 = mx_noise_float(positionWorld.xz.mul(0.85).sub(vec2(t.mul(0.5), t.mul(0.31))));
    const n3 = mx_noise_float(positionWorld.xz.mul(2.1).add(vec2(t.mul(0.4), t.mul(-0.33))));
    const foamField = depth.add(n1.mul(0.36)).add(n2.mul(0.14));
    const shoreFoam = smoothstep(0.75, 0.08, foamField);
    const bandPhase = depth.mul(1.5).sub(t.mul(0.75)).add(n1.mul(0.5)).sin().mul(0.5).add(0.5);
    const bandMask = smoothstep(0.82, 0.97, bandPhase).mul(smoothstep(3.6, 0.4, depth));
    const lace = smoothstep(-0.45, 0.25, n2.add(n3.mul(0.5)));

    // Whitecaps: broken crests of the swell, only in deeper water, noise-cut.
    const crest = dispY.div(float(maxAmp || 1)).mul(0.5).add(0.5);
    const capNoise = mx_noise_float(positionWorld.xz.mul(0.9).add(vec2(t.mul(0.6), t.mul(-0.4))));
    const whitecap = smoothstep(0.62, 0.92, crest)
        .mul(smoothstep(0.15, 0.7, capNoise))
        .mul(smoothstep(1.5, 4.0, depth));

    const foamMask = shoreFoam.max(bandMask.mul(0.75)).max(whitecap.mul(0.85)).mul(lace);

    // Sparse bright glints on the wave crests.
    const sparkNoise = mx_noise_float(positionWorld.xz.mul(2.6).add(vec2(t.mul(1.3), t.mul(-1.0))));
    const sparkle = smoothstep(0.62, 0.95, sparkNoise)
        .mul(smoothstep(0.45, 0.85, n1.mul(0.5).add(0.5)));

    material.colorNode = mix(waterColor, color(Palette.water.foam), foamMask.mul(0.9))
        .add(color(Palette.water.foam).mul(sparkle.mul(0.3)));
    material.roughnessNode = mix(
        mix(float(Palette.waterRoughness.calm), float(0.12), n2.mul(0.5).add(0.5)),
        float(Palette.waterRoughness.foam),
        foamMask,
    );
    material.opacityNode = mix(float(0.58), float(0.97), smoothstep(0.2, 3.8, depth)).max(foamMask);

    return material;
}