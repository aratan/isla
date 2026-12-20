/**
 * TSL terrain material: triplanar PBR textures blended by height and slope,
 * with multi-scale grass/rock detail, clump tinting, wet sand and micro relief.
 */
import * as THREE from 'three/webgpu';
import {
    float, mix, smoothstep, positionWorld, normalWorld, mx_noise_float,
    mx_fractal_noise_float, texture, triplanarTexture, vec3, time,
} from 'three/tsl';
import { bumpNormal } from './bumpNormal.js';

export function createTerrainMaterial(textures) {
    const material = new THREE.MeshStandardNodeMaterial({ metalness: 0 });

    const height = positionWorld.y;
    const flatness = normalWorld.y.clamp(0, 1);

    const tri = (tex, scale) => triplanarTexture(texture(tex), null, null, float(scale));
    const sand = tri(textures.sand, 0.085).rgb;
    const grass = tri(textures.grass, 0.07).rgb;
    const grassFine = tri(textures.grass, 0.32).rgb;
    const rock = tri(textures.rock, 0.055).rgb;
    const rockFine = tri(textures.rock, 0.22).rgb;

    const roughOf = (tex, fallback, scale) => (tex
        ? tri(tex, scale).r
        : float(fallback));

    const sandRough = roughOf(textures.sandRough, 0.9, 0.085);
    const grassRough = roughOf(textures.grassRough, 0.82, 0.09);
    const rockRough = roughOf(textures.rockRough, 0.68, 0.065);

    // Patchy grass line and exposed rock on steep faces or high ridges.
    const patch = mx_noise_float(positionWorld.xz.mul(0.04));
    const clump = mx_noise_float(positionWorld.xz.mul(0.11));
    const clump01 = clump.mul(0.5).add(0.5);
    const grassMask = smoothstep(1.2, 3.4, height.add(patch.mul(0.8)).add(clump.mul(0.35)));
    const steepMask = smoothstep(0.07, 0.3, flatness.oneMinus());
    const ridgeMask = smoothstep(23, 29, height);
    const rockMask = steepMask.max(ridgeMask);

    // Wet darker sand band just above the waterline.
    const wetMask = smoothstep(0.9, 0.05, height);
    const wetTint = mix(float(1.0), float(0.52), wetMask);

    // Grass: fine detail at a second scale + clump/wetness tinting.
    let grassCol = mix(grass, grassFine, float(0.32));
    // Shift the dry terrain scan toward lush tropical green.
    grassCol = grassCol.mul(vec3(0.72, 1.02, 0.52))
        .mul(mix(vec3(0.74, 0.88, 0.62), vec3(1.2, 1.08, 0.74), clump01));

    const rockCol = mix(rock, rockFine, float(0.26));

    let albedo = mix(sand.mul(vec3(1.03, 0.98, 0.9)), grassCol, grassMask);
    // Bare sandy/rocky pockets inside the grass cover.
    const bareMask = smoothstep(0.18, 0.55, patch).mul(grassMask).mul(0.55);
    albedo = mix(albedo, rockCol, bareMask.max(rockMask));
    // Large-scale tonal variation breaks texture repetition.
    const macro = mx_noise_float(positionWorld.xz.mul(0.022));
    // Drifting cloud shadows darken the ground in soft patches.
    const cloudField = mx_fractal_noise_float(
        vec3(
            positionWorld.x.mul(0.012).add(time.mul(0.0066)),
            positionWorld.z.mul(0.012).add(time.mul(0.0038)),
            float(0.0),
        ), 3, 2.0, 0.5, 1.0,
    );
    const cloudShade = mix(float(0.74), float(1.0), smoothstep(-0.08, 0.32, cloudField));
    albedo = albedo.mul(macro.mul(0.2).add(0.95)).mul(wetTint).mul(cloudShade);

    material.colorNode = albedo;

    const grassR = mix(float(0.92), grassRough, grassMask);
    const dryRough = mix(mix(sandRough, grassR, grassMask), rockRough, rockMask);
    material.roughnessNode = dryRough.mul(mix(float(1.0), float(0.48), wetMask)).clamp(0.0, 1.0);

    // Multi-octave micro-relief, stronger on grass and rock than on sand.
    const relief = mx_noise_float(positionWorld.mul(0.55))
        .add(mx_noise_float(positionWorld.mul(1.6)).mul(0.55))
        .add(mx_noise_float(positionWorld.mul(4.2)).mul(0.25));
    const strength = mix(mix(float(0.06), float(0.16), grassMask), float(0.24), rockMask);
    material.normalNode = bumpNormal(relief, strength);

    return material;
}
