/**
 * Composition root: injects adapters into the domain director and starts the loop.
 */
import * as THREE from 'three/webgpu';
import { WebGPUEngine } from './infrastructure/webgpu/WebGPUEngine.js';
import { RenderGraph } from './infrastructure/webgpu/RenderGraph.js';
import { LightingRig } from './infrastructure/webgpu/LightingRig.js';
import { TerrainMesh } from './infrastructure/webgpu/systems/TerrainMesh.js';
import { OceanSystem } from './infrastructure/webgpu/systems/OceanSystem.js';
import { PalmGrove } from './infrastructure/webgpu/systems/PalmGrove.js';
import { GullFlock } from './infrastructure/webgpu/systems/GullFlock.js';
import { RockField } from './infrastructure/webgpu/systems/RockField.js';
import { ShrubField } from './infrastructure/webgpu/systems/ShrubField.js';
import { Grassworks } from './infrastructure/webgpu/systems/Grassworks.js';
import { createGrassColorMap } from './infrastructure/assets/GrassColorMap.js';
import { LighthouseSystem } from './infrastructure/webgpu/systems/LighthouseSystem.js';
import { FishSchool } from './infrastructure/webgpu/systems/FishSchool.js';
import { CrabField } from './infrastructure/webgpu/systems/CrabField.js';
import { HouseSystem } from './infrastructure/webgpu/systems/HouseSystem.js';
import { PoolSystem } from './infrastructure/webgpu/systems/PoolSystem.js';
import { CathedralSystem } from './infrastructure/webgpu/systems/CathedralSystem.js';
import { loadTerrainTextures, loadDayEnvironment } from './infrastructure/assets/TerrainTextures.js';
import { loadBuildingTextures } from './infrastructure/assets/BuildingTextures.js';
import { OrbitCameraControls } from './infrastructure/input/OrbitCameraControls.js';
import { AmbientAudio } from './infrastructure/audio/AmbientAudio.js';
import { ChurchAudio } from './infrastructure/audio/ChurchAudio.js';
import { OverlayControls } from './infrastructure/ui/OverlayControls.js';
import { HouseTv } from './infrastructure/ui/HouseTv.js';
import { CollisionWorld } from './domain/services/CollisionWorld.js';
import { PlayerPhysics } from './domain/services/PlayerPhysics.js';
import { WomanAvatar } from './infrastructure/webgpu/systems/WomanAvatar.js';
import { WomanVoice } from './infrastructure/ui/WomanVoice.js';
import { LocalMcpClient } from './infrastructure/ai/LocalMcpClient.js';
import { WorldConfig } from './domain/value-objects/WorldConfig.js';
import { Palette } from './domain/value-objects/Palette.js';
import { EventBus } from './application/EventBus.js';
import { WorldDirector } from './application/WorldDirector.js';

const engine = new WebGPUEngine();
await engine.init();

const config = WorldConfig.defaults();
const bus = new EventBus();
const director = new WorldDirector(config, bus).generate();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 5000);
camera.position.set(125, 42, 158);

const controls = new OrbitCameraControls(camera, engine.getDomElement());
const lighting = new LightingRig(scene, Palette);

const terrainTextures = await loadTerrainTextures();
const buildingTextures = await loadBuildingTextures();
const terrainMesh = new TerrainMesh(director.terrain, terrainTextures);
scene.add(terrainMesh.mesh);

const grassColorMap = createGrassColorMap(director.terrain, config.seed);
const grassworks = await Grassworks.create({
    camera,
    scene,
    renderer: engine.renderer,
    terrain: terrainMesh.mesh,
    tileSize: config.grass.tileSize,
    maxDistance: config.grass.maxDistance,
    colorMap: grassColorMap,
    grassParams: config.grass,
});

loadDayEnvironment().then((hdr) => lighting.setEnvironmentTexture(hdr));

const ocean = new OceanSystem(director.terrain, config.water);
scene.add(ocean.mesh);

const grove = new PalmGrove(director.palms, config.palms, config.seed, config.wind.strength);
scene.add(grove.group);

const gulls = new GullFlock(director.gulls, Palette);
scene.add(gulls.mesh);

const rocks = new RockField(director.rocks, config.seed);
scene.add(rocks.group);

const shrubs = new ShrubField(director.shrubs);
scene.add(shrubs.group);

const lighthouse = director.lighthouse ? new LighthouseSystem(director.lighthouse, buildingTextures) : null;
if (lighthouse) scene.add(lighthouse.group);

const fish = new FishSchool(director.fish, Palette);
scene.add(fish.group);

const crabs = new CrabField(director.crabs, director.terrain);
scene.add(crabs.group);

const house = director.house ? new HouseSystem(director.house, buildingTextures) : null;
if (house) scene.add(house.group);
const houseTv = new HouseTv();

// --- Collision world: terrain ground + building footprints (no wall clipping) ---
const localToWorld = (spec, lx, lz) => {
    const cos = Math.cos(spec.heading);
    const sin = Math.sin(spec.heading);
    return { x: spec.x + lx * cos + lz * sin, z: spec.z - lx * sin + lz * cos };
};
const worldToLocal = (spec, wx, wz) => {
    const dx = wx - spec.x;
    const dz = wz - spec.z;
    const cos = Math.cos(spec.heading);
    const sin = Math.sin(spec.heading);
    return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
};
const obstacles = [];
if (director.house) {
    const h = director.house;
    const c = localToWorld(h, -1.42, 0);
    obstacles.push({ type: 'box', x: c.x, z: c.z, halfW: 4.32, halfD: 2.5, rot: h.heading, top: h.y + 6.7 });
    const p = localToWorld(h, -0.1, 3.05);
    obstacles.push({ type: 'box', x: p.x, z: p.z, halfW: 1.85, halfD: 0.95, rot: h.heading, top: h.y + 3.4 });
}
if (director.cathedral) {
    const c = director.cathedral;
    const nave = localToWorld(c, 0, 0);
    obstacles.push({ type: 'box', x: nave.x, z: nave.z, halfW: 5.2, halfD: 10.2, rot: c.heading, top: c.y + 13.5 });
    const arms = localToWorld(c, 0, -2.6);
    obstacles.push({ type: 'box', x: arms.x, z: arms.z, halfW: 10.2, halfD: 2.3, rot: c.heading, top: c.y + 12.5 });
}
if (director.lighthouse) {
    obstacles.push({ type: 'circle', x: director.lighthouse.x, z: director.lighthouse.z, r: 3.8, top: director.lighthouse.y + 21.5 });
}
const collision = new CollisionWorld(director.terrain, obstacles, { seaLevel: config.water.seaLevel, islandRadius: config.terrain.islandRadius });

// --- Player physics: gravity + wall collision for the camera ---
// The camera is the body: its feet live in `player` (camera.y = feet + eyeHeight).
// The orbit target follows the camera so the view keeps its angle.
const player = new PlayerPhysics(collision, { eyeHeight: 1.7 });
const PLAYER_SPEED = 20;
const rig = controls.controls;
let interiorMode = null; // null | 'house' | 'church' | 'lighthouse'
let interiorFloorY = 0;
let wasMoving = false;

// Clamp a 2D point to the nearest of several axis-aligned rects [x0, x1, y0, y1].
function clampToRects(x, z, rects) {
    let best = null;
    let bestD = Infinity;
    for (const [x0, x1, z0, z1] of rects) {
        const cx = Math.min(x1, Math.max(x0, x));
        const cz = Math.min(z1, Math.max(z0, z));
        const d = (cx - x) ** 2 + (cz - z) ** 2;
        if (d < bestD) { bestD = d; best = { x: cx, z: cz }; }
    }
    return best;
}

// Solid interior bounds sampled in the building's local space.
function clampInterior(mode, wx, wz) {
    if (mode === 'house' && director.house) {
        const h = director.house;
        const l = worldToLocal(h, wx, wz);
        const c = clampToRects(l.x, l.z, [
            [-2.55, 2.55, -1.85, 1.85], // main room
            [-5.2, -3.05, -1.8, 1.05], // bedroom annex
            [-3.05, -2.55, -0.55, -0.2], // doorway between both
        ]);
        return localToWorld(h, c.x, c.z);
    }
    if (mode === 'church' && director.cathedral) {
        const c = director.cathedral;
        const l = worldToLocal(c, wx, wz);
        const r = clampToRects(l.x, l.z, [
            [-4.35, 4.35, -9.5, 9.5], // nave
            [-9.1, 9.1, -4.45, -0.75], // transept
        ]);
        return localToWorld(c, r.x, r.z);
    }
    if (mode === 'lighthouse' && director.lighthouse) {
        const lh = director.lighthouse;
        const dx = wx - lh.x;
        const dz = wz - lh.z;
        const d = Math.hypot(dx, dz);
        const maxR = 2.0;
        if (d <= maxR || d < 1e-5) return { x: wx, z: wz };
        return { x: lh.x + (dx / d) * maxR, z: lh.z + (dz / d) * maxR };
    }
    return { x: wx, z: wz };
}

function playerGroundAt(x, z) {
    if (interiorMode) return interiorFloorY;
    return director.terrain.heightAt(x, z);
}

// Enter a building: put the eye one body height above its floor.
function enterInterior(mode, floorY) {
    interiorMode = mode;
    interiorFloorY = floorY;
    const dy = floorY + player.eyeHeight - camera.position.y;
    camera.position.y += dy;
    rig.target.y += dy;
    player.setPosition(camera.position.x, floorY, camera.position.z);
    wasMoving = false;
}

// Back outside: keep the restored view. Gravity acts again when the player moves.
function exitInterior() {
    interiorMode = null;
    wasMoving = false;
}

// Start on the beach in front of the house, looking toward it.
{
    let spawnX = 0;
    let spawnZ = 0;
    if (director.house) {
        const p = localToWorld(director.house, -0.1, 25);
        spawnX = p.x;
        spawnZ = p.z;
    }
    const gy = Math.max(director.terrain.heightAt(spawnX, spawnZ), config.water.seaLevel + 0.6);
    camera.position.set(spawnX, gy + player.eyeHeight, spawnZ);
    if (director.house) {
        const look = localToWorld(director.house, -0.1, 2.5);
        rig.target.set(look.x, camera.position.y - 0.9, look.z);
    } else {
        rig.target.set(0, camera.position.y - 0.9, 0);
    }
    rig.minDistance = 6;
    player.setPosition(camera.position.x, camera.position.y - player.eyeHeight, camera.position.z);
}

// --- Woman character (3d-human-model) with local voice + Qwen4 brain ---
const womanSpawnLocal = director.house ? localToWorld(director.house, 0.2, 6.6) : { x: 8, z: 8 };
const woman = new WomanAvatar(scene, director.terrain, collision, womanSpawnLocal);
woman.load().then(() => {
    womanVoice.setStatus('Mujer: lista · pulsa Hablar');
}).catch((err) => {
    womanVoice?.setStatus('Mujer: no se pudo cargar el modelo (' + err.message + ')');
});
const landmarks = {
    casa: director.house ? localToWorld(director.house, -0.1, 6.8) : { x: 0, z: 0 },
    iglesia: director.cathedral ? localToWorld(director.cathedral, 0, 16.5) : { x: 0, z: 0 },
    faro: director.lighthouse ? localToWorld(director.lighthouse, 0, 8.5) : { x: 0, z: 0 },
    centro: { x: 0, z: 0 },
};
const mcp = new LocalMcpClient('/mcp');
let womanBusy = false;
const womanVoice = new WomanVoice({
    onSubmit: (text) => askWoman(text),
    onPartial: (text) => womanVoice.setSay(text),
});

function nearestLandmarkName() {
    let best = 'centro';
    let bestD = Infinity;
    for (const [name, p] of Object.entries(landmarks)) {
        const d = Math.hypot(woman.position.x - p.x, woman.position.z - p.z);
        if (d < bestD) { bestD = d; best = name; }
    }
    return best;
}

async function askWoman(text) {
    if (womanBusy) return;
    womanBusy = true;
    womanVoice.setBusy(true);
    womanVoice.setStatus('Mujer: pensando…');
    const state = `${woman.state === 'walk' ? 'caminando' : 'quieta'}, cerca de ${nearestLandmarkName()}`;
    try {
        const decision = await mcp.decide(text, state);
        if (decision.action === 'walk') {
            const p = landmarks[decision.target] || landmarks.centro;
            woman.walkTo(p.x, p.z, 14);
            woman.talk(4);
            womanVoice.setStatus(`Mujer: camino hacia ${decision.target}`);
        } else if (decision.action === 'talk') {
            woman.stop();
            woman.talk(6);
            womanVoice.setStatus('Mujer: hablando');
        } else {
            woman.stop();
            woman.stopTalk();
            womanVoice.setStatus('Mujer: quieta');
        }
        womanVoice.setSay(decision.reply);
        womanVoice.speak(decision.reply, () => {
            if (woman.state === 'talk') woman.stopTalk();
        });
    } catch (err) {
        const msg = 'No puedo conectar con Qwen4/MCP local: ' + err.message;
        womanVoice.setSay(msg);
        womanVoice.setStatus('Mujer: error de conexión');
    }
    womanBusy = false;
    womanVoice.setBusy(false);
}

const pool = director.pool ? new PoolSystem(director.pool) : null;
if (pool) scene.add(pool.group);

const cathedral = director.cathedral ? new CathedralSystem(director.cathedral, buildingTextures) : null;
if (cathedral) scene.add(cathedral.group);

const audio = new AmbientAudio();
const churchAudio = new ChurchAudio();
let soundOn = true;

const firstGesture = () => {
    if (soundOn) audio.start();
};
addEventListener('pointerdown', firstGesture, { once: true });
addEventListener('keydown', firstGesture, { once: true });

let paused = false;
const ui = new OverlayControls({
    onTogglePause: () => {
        paused = !paused;
        ui.setPaused(paused);
    },
    onTimeChange: (fraction) => director.setDayFraction(fraction),
    onToggleSound: () => {
        soundOn = !soundOn;
        audio.setEnabled(soundOn);
        churchAudio.setEnabled(soundOn);
        ui.setSound(soundOn);
    },
    onToggleCamera: () => controls.toggleAutoRotate(),
    onToggleHouse: () => toggleHouse(),
    onToggleChurch: () => toggleChurch(),
    onToggleEnterHouse: () => toggleEnterHouse(),
    onToggleEnterLighthouse: () => toggleEnterLighthouse(),
    onSplashPool: () => pool?.splash(),
});
controls.onAutoRotateChange = (auto) => ui.setCamera(auto);

function toggleHouse() {
    if (!house) return;
    const open = house.toggle();
    ui.setHouse(open);
}

// Enter / exit the church: move the camera inside and restore it on exit.
let insideChurch = false;
let churchView = null;
function toggleChurch() {
    if (!cathedral) return;
    insideChurch = !insideChurch;
    if (insideChurch) {
        churchView = controls.saveView();
        controls.setAutoRotate(false);
        cathedral.group.updateMatrixWorld(true);
        const group = cathedral.group;
        // Inside the nave, looking toward the altar (local -Z).
        const eye = group.localToWorld(new THREE.Vector3(0, 2.1, 4.0));
        const target = group.localToWorld(new THREE.Vector3(0, 1.9, 0.2));
        // Keep the orbit radius inside the walls (inner half-width is 4.5).
        controls.focusOn(eye, target, {
            minDistance: 1.2,
            maxDistance: 4.2,
            minPolarAngle: Math.PI * 0.22,
            maxPolarAngle: Math.PI * 0.58,
        });
        const floor = group.localToWorld(new THREE.Vector3(0, 0.2, 0)).y;
        enterInterior('church', floor);
    } else {
        controls.restoreView(churchView);
        churchView = null;
        exitInterior();
    }
    churchAudio.setInside(insideChurch);
    ui.setChurch(insideChurch);
}

// Enter / exit the house: open the door, move the camera inside, restore on exit.
let insideHouse = false;
let houseView = null;
function toggleEnterHouse() {
    if (!house) return;
    if (insideHouse) {
        controls.restoreView(houseView);
        houseView = null;
        insideHouse = false;
        exitInterior();
        if (director.house.open) {
            house.toggle();
            ui.setHouse(false);
        }
    } else {
        if (insideChurch) toggleChurch();
        if (insideLighthouse) toggleEnterLighthouse();
        houseView = controls.saveView();
        controls.setAutoRotate(false);
        if (!director.house.open) {
            house.toggle();
            ui.setHouse(true);
        }
        house.group.updateMatrixWorld(true);
        const eye = house.group.localToWorld(new THREE.Vector3(0.5, 1.65, 1.55));
        const target = house.group.localToWorld(new THREE.Vector3(-0.9, 1.2, -1.0));
        controls.focusOn(eye, target, {
            minDistance: 0.6,
            maxDistance: 2.6,
            minPolarAngle: Math.PI * 0.24,
            maxPolarAngle: Math.PI * 0.6,
        });
        const floor = house.group.localToWorld(new THREE.Vector3(0, 0.58, 0)).y;
        enterInterior('house', floor);
        insideHouse = true;
    }
    ui.setInsideHouse(insideHouse);
}

// Enter / exit the lighthouse: move the camera into the base room.
let insideLighthouse = false;
let lighthouseView = null;
function toggleEnterLighthouse() {
    if (!lighthouse) return;
    if (insideLighthouse) {
        controls.restoreView(lighthouseView);
        lighthouseView = null;
        insideLighthouse = false;
        exitInterior();
    } else {
        if (insideChurch) toggleChurch();
        if (insideHouse) toggleEnterHouse();
        lighthouseView = controls.saveView();
        controls.setAutoRotate(false);
        lighthouse.group.updateMatrixWorld(true);
        const eye = lighthouse.group.localToWorld(new THREE.Vector3(0, 1.75, 0.95));
        const target = lighthouse.group.localToWorld(new THREE.Vector3(0, 2.5, -0.9));
        controls.focusOn(eye, target, {
            minDistance: 0.5,
            maxDistance: 1.5,
            minPolarAngle: Math.PI * 0.22,
            maxPolarAngle: Math.PI * 0.6,
        });
        const floor = lighthouse.group.localToWorld(new THREE.Vector3(0, 0.12, 0)).y;
        enterInterior('lighthouse', floor);
        insideLighthouse = true;
    }
    ui.setInsideLighthouse(insideLighthouse);
}

// Click on the house (without dragging the camera) or press E to open it.
const dom = engine.getDomElement();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0;
let downY = 0;

const onPointerDown = (e) => {
    downX = e.clientX;
    downY = e.clientY;
};
const onPointerUp = (e) => {
    if (!house) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    const rect = dom.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (pool && raycaster.intersectObjects(pool.clickables, false).length > 0) {
        pool.splash();
        return;
    }
    if (house.tvClickables.length > 0 && raycaster.intersectObjects(house.tvClickables, false).length > 0) {
        houseTv.toggle();
        return;
    }
    if (raycaster.intersectObjects(house.clickables, false).length > 0) toggleHouse();
};
const onKeyDown = (e) => {
    if (e.key === 'e' || e.key === 'E') toggleHouse();
    if (e.key === 'i' || e.key === 'I') toggleChurch();
    if (e.key === 'p' || e.key === 'P') pool?.splash();
    if (e.key === 't' || e.key === 'T') houseTv.toggle();
};
dom.addEventListener('pointerdown', onPointerDown);
dom.addEventListener('pointerup', onPointerUp);
addEventListener('keydown', onKeyDown);

const renderGraph = new RenderGraph(engine.renderer, scene, camera);
lighting.update(0, director);
const timer = new THREE.Timer();

let simTime = 0;
let lastNow = performance.now();
engine.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastNow) / 1000);
    lastNow = now;
    const step = paused ? 0 : dt;
    if (!paused) simTime += dt;

    director.update(simTime);
    lighting.update(simTime, director);
    timer.update();
    grassworks.update(timer);
    gulls.update(simTime, director.dayFactor);
    fish.update(simTime, director.dayFactor);
    crabs.update(simTime, director.dayFactor);
    audio.update(simTime, director.dayFactor);
    churchAudio.update(dt);
    if (lighthouse) lighthouse.update(simTime, director.dayFactor, step);
    if (house) house.update(simTime, step);
    if (pool) pool.update(step, simTime);
    if (cathedral) cathedral.update(simTime, director.dayFactor);
    if (lighthouse) lighthouse.interiorLight.intensity = 9 + Math.sin(simTime * 6.1) * 1.2;
    woman.update(step, simTime);

    // Player physics: the camera itself walks with gravity, wall collision and
    // terrain following. Gravity acts while a movement key is held (or jumping),
    // so the free mouse orbit still works when idle.
    const nav = controls.getNavInput();
    const moving = Boolean(nav.forward || nav.strafe || nav.jump);
    if (moving && step > 0) {
        if (!wasMoving) {
            // Re-sync the feet from the current camera (orbit may have moved it).
            player.setPosition(camera.position.x, camera.position.y - player.eyeHeight, camera.position.z);
        }
        const axes = controls.getViewAxes();
        const move = new THREE.Vector3()
            .addScaledVector(axes.forward, nav.forward)
            .addScaledVector(axes.side, nav.strafe);
        let mx = 0;
        let mz = 0;
        if (move.lengthSq() > 0) {
            move.normalize().multiplyScalar(PLAYER_SPEED * step);
            mx = move.x;
            mz = move.z;
        }
        const d = player.step(step, {
            moveX: mx,
            moveZ: mz,
            jump: nav.jump,
            groundAt: playerGroundAt,
            collide: interiorMode === null,
            bounds: interiorMode ? (x, z) => clampInterior(interiorMode, x, z) : null,
        });
        camera.position.x += d.dx;
        camera.position.y += d.dy;
        camera.position.z += d.dz;
        rig.target.x += d.dx;
        rig.target.y += d.dy;
        rig.target.z += d.dz;
        wasMoving = true;
    } else {
        wasMoving = false;
    }
    controls.update(step);
    // Collisions for the camera and its look target.
    if (interiorMode === null) {
        const tr = collision.resolve(rig.target.x, rig.target.z, 0.3, rig.target.y);
        rig.target.x = tr.x;
        rig.target.z = tr.z;
        const cr = collision.resolve(camera.position.x, camera.position.z, 0.35, camera.position.y);
        camera.position.x = cr.x;
        camera.position.z = cr.z;
        const minCamY = director.terrain.heightAt(camera.position.x, camera.position.z) + 0.5;
        if (camera.position.y < minCamY) camera.position.y = minCamY;
    } else {
        const tb = clampInterior(interiorMode, rig.target.x, rig.target.z);
        rig.target.x = tb.x;
        rig.target.z = tb.z;
        const cb = clampInterior(interiorMode, camera.position.x, camera.position.z);
        camera.position.x = cb.x;
        camera.position.z = cb.z;
    }
    ui.setTime(director.currentPhase());
    renderGraph.render();
});

addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    engine.setSize(window.innerWidth, window.innerHeight);
});

addEventListener('beforeunload', () => {
    engine.setAnimationLoop(null);
    dom.removeEventListener('pointerdown', onPointerDown);
    dom.removeEventListener('pointerup', onPointerUp);
    removeEventListener('keydown', onKeyDown);
    renderGraph.dispose();
    lighting.dispose();
    terrainMesh.dispose();
    ocean.dispose();
    grove.dispose();
    gulls.dispose();
    rocks.dispose();
    shrubs.dispose();
    grassworks.dispose();
    grassColorMap.dispose();
    fish.dispose();
    crabs.dispose();
    lighthouse?.dispose();
    house?.dispose();
    pool?.dispose();
    cathedral?.dispose();
    audio.dispose();
    churchAudio.dispose();
    Object.values(buildingTextures).forEach((t) => t?.dispose());
    controls.dispose();
    houseTv.dispose();
    womanVoice.dispose();
    woman.dispose();
    ui.dispose();
    engine.dispose();
    bus.clear();
});

document.getElementById('loading')?.classList.add('hidden');
