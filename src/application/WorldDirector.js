/**
 * Application: orchestrates island generation, scatter and the day/night cycle.
 */
import { WorldConfig } from '../domain/value-objects/WorldConfig.js';
import { Terrain } from '../domain/entities/Terrain.js';
import { Lighthouse } from '../domain/entities/Lighthouse.js';
import { House } from '../domain/entities/House.js';
import { EventBus } from './EventBus.js';
import { generateHeightField } from './HeightFieldGenerator.js';
import { planPalms } from './PalmPlacer.js';
import { planGulls } from './GullPlanner.js';
import { planRocks } from './RockPlacer.js';
import { planShrubs } from './ShrubPlacer.js';
import { planLighthouse } from './LighthousePlacer.js';
import { planHouse } from './HousePlacer.js';
import { planCathedral } from './CathedralPlacer.js';
import { planFish } from './FishPlanner.js';
import { planCrabs } from './CrabPlanner.js';
import { planPool } from './PoolPlacer.js';
import { smoothstep } from './Random.js';

export class WorldDirector {
    constructor(params = WorldConfig.defaults(), eventBus = new EventBus()) {
        this.params = params;
        this.bus = eventBus;
        this.terrain = null;
        this.palms = [];
        this.gulls = [];
        this.rocks = [];
        this.shrubs = [];
        this.fish = [];
        this.crabs = [];
        this.house = null;
        this.cathedral = null;
        this.pool = null;
        this.dayFactor = 1;
        this.timeOffset = 0;
        this.lastT = 0;
    }

    generate() {
        const { params } = this;
        const {
            size, segments, islandRadius, maxHeight, seabedDepth, coastTaper,
        } = params.terrain;

        const heights = generateHeightField(
            { size, segments, islandRadius, maxHeight, seabedDepth, coastTaper },
            params.seed,
        );

        this.terrain = new Terrain({
            size,
            segments,
            heights,
            seaLevel: params.water.seaLevel,
        });

        this.lighthouse = planLighthouse(this.terrain, islandRadius, params.seed);
        this.palms = planPalms(this.terrain, params.palms, islandRadius, params.seed);
        this.gulls = planGulls(params.gulls, params.seed);
        this.rocks = planRocks(this.terrain, params.rocks, islandRadius, params.seed);
        this.shrubs = planShrubs(this.terrain, params.shrubs, islandRadius, params.seed);
        this.fish = planFish(this.terrain, params.fish, islandRadius, params.seed);
        this.crabs = planCrabs(this.terrain, params.crabs, islandRadius, params.seed);
        const houseSpec = planHouse(
            this.terrain, islandRadius, params.seed, params.house, this.lighthouse,
        );
        this.house = houseSpec ? new House(houseSpec) : null;
        this.cathedral = planCathedral(this.terrain, islandRadius, params.cathedral, this.house);
        this.pool = planPool(this.terrain, this.house);

        this.bus.emit('world:generated', {
            terrain: this.terrain,
            lighthouse: this.lighthouse,
            palms: this.palms,
            gulls: this.gulls,
            rocks: this.rocks,
            shrubs: this.shrubs,
            fish: this.fish,
            crabs: this.crabs,
            house: this.house,
            cathedral: this.cathedral,
        });

        return this;
    }

    /** Cycle phase (0..1) at time t: 0.25 sunrise, 0.5 noon, 0.75 sunset, 0 midnight. */
    _phase(t) {
        const { cycleSeconds, startOffset } = this.params.day;
        return (t + this.timeOffset) / cycleSeconds + startOffset;
    }

    /** Sun direction for time t (seconds). Reuses the given vector. */
    getSunDirection(t, out) {
        const angle = this._phase(t) * Math.PI * 2;
        out.set(Math.cos(angle), Math.sin(angle), 0.32).normalize();
        return out;
    }

    /** Smooth 0 (night) → 1 (day) factor from sun elevation. */
    getDayFactor(t) {
        const angle = this._phase(t) * Math.PI * 2;
        const elevation = Math.sin(angle) / Math.hypot(Math.cos(angle), Math.sin(angle), 0.32);
        return smoothstep(-0.08, 0.3, elevation);
    }

    /** Current cycle phase wrapped to 0..1 (for UI controls). */
    currentPhase() {
        const p = this._phase(this.lastT);
        return p - Math.floor(p);
    }

    /** Jump the cycle to a phase fraction (0..1) from the last update time. */
    setDayFraction(fraction) {
        const { cycleSeconds, startOffset } = this.params.day;
        this.timeOffset = (fraction - startOffset) * cycleSeconds - this.lastT;
    }

    /** Advance world state. Emits time changes only when they matter. */
    update(t) {
        this.lastT = t;
        const day = this.getDayFactor(t);
        this.dayFactor = day;
        this.bus.emit('world:time', { t, dayFactor: day });
        return day;
    }
}
