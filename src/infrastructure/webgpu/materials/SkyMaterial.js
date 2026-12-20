/**
 * TSL sky dome material: gradient, haze, sun, moon, drifting clouds and a
 * twinkling star field that fades in at night. Clouds dim stars and moon.
 */
import * as THREE from 'three/webgpu';
import {
    float, mix, smoothstep, dot, max, positionLocal, uniform, vec3, vec2,
    floor, fract, hash, length, sin, time, mx_fractal_noise_float,
} from 'three/tsl';

// One layer of point stars on a 3D grid over the view direction.
function starLayer(dir, scale, density, radius, seed) {
    const p = dir.mul(scale);
    const cell = floor(p);
    const local = fract(p).sub(0.5);
    // Shift cells to positive territory so the uint hash never saturates.
    const base = cell.x.add(256.0).mul(127.1)
        .add(cell.y.add(256.0).mul(311.7))
        .add(cell.z.add(256.0).mul(74.7)).add(seed);
    const h = hash(base);
    const offset = vec3(
        hash(base.add(11.3)), hash(base.add(27.7)), hash(base.add(53.1)),
    ).sub(0.5).mul(0.7);
    const core = smoothstep(radius, float(0.0), length(local.sub(offset)));
    const twinkle = sin(time.mul(1.6).add(h.mul(6.2832))).mul(0.3).add(0.7);
    const present = smoothstep(density, density + 0.12, h);
    return core.mul(twinkle).mul(present);
}

export function createSkyMaterial() {
    const material = new THREE.MeshBasicNodeMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
    });

    const uZenith = uniform(new THREE.Color(0x1a5fb4));
    const uHorizon = uniform(new THREE.Color(0xb9dcf2));
    const uSunColor = uniform(new THREE.Color(0xfff1d6));
    const uSunDir = uniform(new THREE.Vector3(0.4, 0.6, 0.3).normalize());
    const uMoonDir = uniform(new THREE.Vector3(-0.4, 0.6, -0.3).normalize());
    const uNight = uniform(0);

    const dir = positionLocal.normalize();
    const gradient = smoothstep(-0.03, 0.62, dir.y);
    const base = mix(uHorizon, uZenith, gradient.pow(0.68));

    // Sun disc, halo and warm horizon scattering.
    const sunDot = max(dot(dir, uSunDir), float(0));
    const glow = sunDot.pow(64).mul(0.5).add(sunDot.pow(10).mul(0.2));
    const disc = smoothstep(0.9992, 0.9998, sunDot).mul(3.5);
    const sunVisible = smoothstep(-0.12, 0.05, uSunDir.y);

    const skyBase = base.add(
        vec3(uSunColor).mul(glow.add(disc)).mul(sunVisible),
    );

    // Moon disc with craters, bright rim and a wide cold halo.
    const moonDot = max(dot(dir, uMoonDir), float(0));
    const craters = mx_fractal_noise_float(dir.mul(520.0), 3, 2.0, 0.5, 1.0).mul(0.28).add(0.78);
    const moonDisc = smoothstep(0.9976, 0.9989, moonDot).mul(2.9).mul(craters);
    const moon = moonDisc
        .add(moonDot.pow(220).mul(1.1))
        .add(moonDot.pow(46).mul(0.34))
        .add(moonDot.pow(10).mul(0.11));
    const moonVisible = smoothstep(-0.08, 0.06, uMoonDir.y);
    const moonColor = vec3(0.86, 0.91, 1.0);

    // Drifting cloud sheet projected on the upper hemisphere.
    const cu = dir.xz.div(dir.y.abs().add(0.28)).mul(0.5)
        .add(vec2(time.mul(0.006), time.mul(0.0025)));
    const cn = mx_fractal_noise_float(vec3(cu.x, cu.y, time.mul(0.008)), 4, 2.0, 0.5, 1.0);
    const cloudMask = smoothstep(0.05, 0.6, cn).mul(smoothstep(0.01, 0.22, dir.y));
    const dayness = float(1.0).sub(uNight);
    const cloudLit = mix(
        vec3(0.10, 0.13, 0.20),
        mix(uHorizon, vec3(1.0, 0.99, 0.96), float(0.55)),
        dayness,
    );
    const cloudCol = mix(cloudLit.mul(0.72), cloudLit.mul(1.08), smoothstep(0.3, 0.8, cn));

    let sky = mix(skyBase, cloudCol, cloudMask.mul(0.88));

    // Stars: two grids with different size and density.
    const aboveHorizon = smoothstep(0.03, 0.22, dir.y);
    const stars = starLayer(dir, 130.0, 0.64, 0.22, 0.0).mul(1.6)
        .add(starLayer(dir, 235.0, 0.55, 0.26, 91.7).mul(0.8));
    const starTint = mix(vec3(0.78, 0.87, 1.0), vec3(1.0, 0.94, 0.82),
        hash(dir.x.mul(41.3).add(dir.z.mul(17.9)).add(3.1)));
    const clearSky = float(1.0).sub(cloudMask);
    sky = sky.add(starTint.mul(stars.mul(uNight).mul(aboveHorizon).mul(clearSky)));

    // Moon drawn over clouds with slight occlusion.
    const moonOcclusion = clearSky.add(cloudMask.mul(0.25));
    sky = sky.add(moonColor.mul(moon).mul(moonVisible).mul(moonOcclusion));

    material.colorNode = sky;
    material.userData.uniforms = {
        uZenith, uHorizon, uSunColor, uSunDir, uMoonDir, uNight,
    };
    return material;
}
