/**
 * Entity: height field of the island with bilinear queries.
 * Pure data, no Three.js.
 */
export class Terrain {
    constructor({ size, segments, heights, seaLevel }) {
        this.size = size;
        this.segments = segments;
        this.half = size / 2;
        this.seaLevel = seaLevel;
        this.heights = heights;
        this.res = segments + 1;

        let min = Infinity;
        let max = -Infinity;
        for (let i = 0; i < heights.length; i++) {
            if (heights[i] < min) min = heights[i];
            if (heights[i] > max) max = heights[i];
        }
        this.minHeight = min;
        this.maxHeight = max;
    }

    /** Bilinear height at world x,z. */
    heightAt(x, z) {
        const { res, half } = this;
        const gx = ((x + half) / this.size) * this.segments;
        const gz = ((z + half) / this.size) * this.segments;
        const ix = Math.min(this.segments - 1, Math.max(0, Math.floor(gx)));
        const iz = Math.min(this.segments - 1, Math.max(0, Math.floor(gz)));
        const fx = Math.min(1, Math.max(0, gx - ix));
        const fz = Math.min(1, Math.max(0, gz - iz));
        const h = this.heights;
        const a = h[iz * res + ix];
        const b = h[iz * res + ix + 1];
        const c = h[(iz + 1) * res + ix];
        const d = h[(iz + 1) * res + ix + 1];
        return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    }

    /** Approximate slope: 0 flat, 1 vertical. */
    slopeAt(x, z) {
        const step = this.size / this.segments;
        const dx = (this.heightAt(x + step, z) - this.heightAt(x - step, z)) / (2 * step);
        const dz = (this.heightAt(x, z + step) - this.heightAt(x, z - step)) / (2 * step);
        return 1 - 1 / Math.sqrt(1 + dx * dx + dz * dz);
    }

    /** True when the point is above sea level. */
    isLand(x, z) {
        return this.heightAt(x, z) > this.seaLevel + 0.15;
    }
}
