/**
 * TSL helper: perturb the view-space normal using a procedural height field
 * (Mikkelsen's surface gradient method, screen-space derivatives).
 */
import { positionView, normalView } from 'three/tsl';

export function bumpNormal(height, strength) {
    const dpdx = positionView.dFdx();
    const dpdy = positionView.dFdy();
    const r1 = dpdy.cross(normalView);
    const r2 = normalView.cross(dpdx);
    const det = dpdx.dot(r1);
    const grad = det.sign().mul(height.dFdx().mul(r1).add(height.dFdy().mul(r2)));
    return det.abs().mul(normalView).sub(grad.mul(strength)).normalize();
}
