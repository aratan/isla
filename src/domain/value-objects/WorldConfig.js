/**
 * Value object: all generation parameters for the island world.
 * Pure data. No Three.js, no DOM. Zero magic numbers elsewhere.
 */
export class WorldConfig {
    constructor({ seed, terrain, water, palms, gulls, day, rocks, shrubs, grass, fish, crabs, house, cathedral, wind }) {
        this.seed = seed;
        this.terrain = Object.freeze({ ...terrain });
        this.water = Object.freeze({ ...water });
        this.palms = Object.freeze({ ...palms });
        this.gulls = Object.freeze({ ...gulls });
        this.day = Object.freeze({ ...day });
        this.rocks = Object.freeze({ ...rocks });
        this.shrubs = Object.freeze({ ...shrubs });
        this.grass = Object.freeze({ ...grass });
        this.fish = Object.freeze({ ...fish });
        this.crabs = Object.freeze({ ...crabs });
        this.house = Object.freeze({ ...house });
        this.cathedral = Object.freeze({ ...cathedral });
        this.wind = Object.freeze({ ...wind });
        Object.freeze(this);
    }

    static defaults(seed = 20260416) {
        return new WorldConfig({
            seed,
            terrain: {
                size: 520,
                segments: 224,
                islandRadius: 150,
                maxHeight: 32,
                seabedDepth: 10,
                coastTaper: 1.55,
            },
            water: {
                size: 3000,
                segments: 512,
                seaLevel: 0,
                waveScale: 0.5,
            },
            palms: {
                count: 150,
                minHeight: 1.6,
                maxHeight: 15,
                maxSlope: 0.42,
                minTrunk: 0.8,
                maxTrunk: 1.35,
                frondsPerPalm: 14,
            },
            gulls: {
                count: 3,
                minRadius: 35,
                maxRadius: 125,
                minHeight: 13,
                maxHeight: 36,
                minSpeed: 4,
                maxSpeed: 9,
            },
            day: {
                cycleSeconds: 600,
                startOffset: 0.16,
            },
            rocks: {
                count: 150,
                minHeight: -0.9,
                maxHeight: 4.2,
                minScale: 0.45,
                maxScale: 2.1,
            },
            shrubs: {
                count: 230,
                minHeight: 2.4,
                maxHeight: 20,
                maxSlope: 0.34,
                minScale: 0.5,
                maxScale: 1.5,
            },
            grass: {
                count: 32000,
                tileSize: 25,
                maxDistance: 200,
                bladeHeight: 0.72,
                minHeight: 1.1,
                maxHeight: 22,
                maxSlope: 0.46,
                minScale: 0.55,
                maxScale: 1.1,
                baseColorDarkness: 0.42,
                colorVariationIntensity: 1,
                variationColor: 0xb8a94a,
                windStrength: 0.16,
                windSpeed: 1.1,
            },
            fish: {
                schools: 1,
                minPerSchool: 3,
                maxPerSchool: 3,
                minRadius: 86,
                maxRadius: 138,
                minDepth: 0.5,
                maxDepth: 5.5,
                minSpeed: 0.35,
                maxSpeed: 0.8,
                jumpers: 1,
            },
            crabs: {
                count: 3,
                minHeight: 0.2,
                maxHeight: 1.5,
                maxSlope: 0.16,
                minScale: 0.85,
                maxScale: 1.5,
                minSpeed: 0.35,
                maxSpeed: 0.8,
            },
            house: {
                minHeight: 3.0,
                maxHeight: 11.5,
                maxSlope: 0.2,
                minDistanceFromLighthouse: 90,
            },
            cathedral: {
                gridStep: 2,
                maxSlope: 0.12,
            },
            wind: {
                strength: 0.22,
            },
        });
    }
}
