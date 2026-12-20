/**
 * Value object: PBR colors and atmospheric palette. Plain hex numbers.
 */
export const Palette = Object.freeze({
    sky: {
        dayZenith: 0x1a5fb4,
        dayHorizon: 0xb9dcf2,
        duskHorizon: 0xff9a5c,
        nightZenith: 0x02040d,
        nightHorizon: 0x0d1a2c,
    },
    sun: {
        day: 0xfff1d6,
        dusk: 0xffb070,
        night: 0x6f8fc4,
    },
    fog: {
        day: 0xbcd7e8,
        dusk: 0xe8a47a,
        night: 0x0b1524,
    },
    terrain: {
        sand: 0xd8c39c,
        grass: 0x55763a,
        rock: 0x7d7468,
    },
    water: {
        deep: 0x032a3b,
        shallow: 0x2aa7b8,
        foam: 0xe8f7f4,
    },
    flora: {
        trunk: 0x7c5a3c,
        frond: 0x3f7a2f,
        frondDry: 0x7b8a3a,
    },
    gull: {
        white: 0xf2f3f0,
        grey: 0x9aa3a8,
        tip: 0x2d3238,
    },
    fish: {
        back: 0x3f7288,
        belly: 0xd6e6e8,
        warm: 0xb8a36a,
    },
    crab: {
        shell: 0xc2522b,
        light: 0xe58a4a,
    },
    house: {
        wall: 0xe9e2d2,
        roof: 0xa4512f,
        stone: 0x8a8378,
        wood: 0x5c3d26,
        door: 0x2f6b6a,
        warm: 0xffc070,
    },
    cathedral: {
        stone: 0xcbbfa6,
        stoneDark: 0x9a8f7c,
        roof: 0x7a4a33,
        wood: 0x4a2f1c,
        gold: 0xd4af37,
        warm: 0xffc27a,
    },
    waterRoughness: { calm: 0.055, foam: 0.55 },
    waterIor: 1.333,
    fogDensity: 0.00125,
});
