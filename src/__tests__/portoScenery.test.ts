/** The scenery of Porto: boats, gulls, the hill of Gaia, palms and surf, each where the map has room for it. */
import * as fc from 'fast-check';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WATER_LEVEL_M } from '../games/porto/demLoader';
import { METERS_PER_DEG_LAT, METERS_PER_DEG_LNG, metersBetween } from '../games/porto/geoPhysics';
import { HERO_SITES } from '../games/porto/heroSites';
import { FLOCKS, ROOF_SIGN, SCENERY_ORIGIN, SURF_M, Scenery, TERRACE, cypress, gull, gullAt, olive, palm, pine, plantings, rabelo, roofSignGlow, surfGeometry, surfRuns, terrace } from '../games/porto/scenery';
import { BERTHS, COAST, HILLSIDE, LODGE_SIGNS, PALMS } from '../games/porto/sceneryData';
import type { LngLat } from '../games/porto/types';

const box = (geometry: THREE.BufferGeometry): THREE.Box3 => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
};
const size = (geometry: THREE.BufferGeometry): THREE.Vector3 => box(geometry).getSize(new THREE.Vector3());
const site = (id: string): LngLat => {
  const found = HERO_SITES.find((hero) => hero.id === id);
  if (!found) throw new Error(`No hero called ${id}`);
  return found.at;
};

describe('where the scenery stands', () => {
  it('moors rabelos off both quays, on the water between them, lying along the river', () => {
    expect(BERTHS.length).toBeGreaterThanOrEqual(10);
    const [ribeira, gaia] = [BERTHS.filter(([, lat]) => lat > 41.139), BERTHS.filter(([, lat]) => lat < 41.139)];
    expect(ribeira.length).toBeGreaterThanOrEqual(4);
    expect(gaia.length).toBeGreaterThanOrEqual(6);
    for (const [lng, lat, bearingDeg] of BERTHS) {
      expect(lng).toBeGreaterThan(-8.62);
      expect(lng).toBeLessThan(-8.609);
      expect(lat).toBeGreaterThan(41.1375);
      expect(lat).toBeLessThan(41.1406);
      // Bow up or down the river, never across it.
      expect(Math.abs(Math.sin((bearingDeg * Math.PI) / 180))).toBeGreaterThan(0.9);
    }
    // No two foul each other.
    BERTHS.forEach((a, i) => BERTHS.slice(i + 1).forEach((b) => expect(metersBetween([a[0], a[1]], [b[0], b[1]])).toBeGreaterThan(30)));
  });

  it('names three Port lodges of Gaia on their roofs, the letters above the frame they stand on', () => {
    expect(LODGE_SIGNS.map(({ text }) => text).sort()).toEqual(['CAVES DO PORTO', 'DOURO VINTAGE', 'QUINTA VELHA']);
    for (const { at, footM, lettersM } of LODGE_SIGNS) {
      expect(at[1]).toBeLessThan(41.1385);
      expect(at[1]).toBeGreaterThan(41.134);
      expect(lettersM).toBeGreaterThan(footM + 2);
      expect(lettersM - footM).toBeLessThan(14);
    }
  });

  it('follows the Atlantic shore from the lighthouse past the castle to Matosinhos', () => {
    expect(COAST.length).toBeGreaterThan(80);
    for (let i = 1; i < COAST.length; i += 1) expect(COAST[i]![1]).toBeGreaterThan(COAST[i - 1]![1]);
    const near = (id: string): number => Math.min(...COAST.map(([lng, lat]) => metersBetween([lng, lat], site(id))));
    expect(near('farol')).toBeLessThan(120);
    expect(near('pergola')).toBeLessThan(120);
    expect(near('queijo')).toBeLessThan(160);
    expect(COAST.at(-1)![1]).toBeGreaterThan(41.18);
    expect(COAST.some(([, , sandy]) => sandy === 1)).toBe(true);
  });

  it('plants palms along the sea front of Foz and nowhere else', () => {
    expect(PALMS.length).toBeGreaterThan(150);
    for (const [lng, lat, heightM] of PALMS) {
      expect(lng).toBeLessThan(-8.66);
      expect(lat).toBeGreaterThan(41.146);
      expect(heightM).toBeGreaterThan(0);
      expect(heightM).toBeLessThan(40);
    }
    PALMS.forEach((a, i) => PALMS.slice(i + 1, i + 40).forEach((b) => expect(metersBetween([a[0], a[1]], [b[0], b[1]])).toBeGreaterThan(8)));
  });

  it('keeps the hill of Gaia to slopes a wall can hold', () => {
    expect(HILLSIDE.length).toBeGreaterThan(900);
    for (const [lng, lat, heightM, downhillDeg, slope, roomM] of HILLSIDE) {
      expect(lat).toBeLessThan(41.1396);
      expect(lat).toBeGreaterThan(41.133);
      expect(lng).toBeGreaterThan(-8.627);
      expect(lng).toBeLessThan(-8.602);
      expect(heightM).toBeGreaterThan(3);
      expect(downhillDeg).toBeGreaterThanOrEqual(0);
      expect(downhillDeg).toBeLessThanOrEqual(360);
      expect(slope).toBeLessThanOrEqual(0.55);
      // Clear of every wall and kerb by a trunk's width at least.
      expect(roomM).toBeGreaterThanOrEqual(3);
      expect(roomM).toBeLessThanOrEqual(12);
    }
  });

  it('dresses the whole hill, not a corner of it: no stretch of the bank a hundred and fifty metres wide is left bare', () => {
    for (let lng = -8.6225; lng < -8.606; lng += 0.0018) expect(HILLSIDE.filter((spot) => spot[0] >= lng && spot[0] < lng + 0.0018).length).toBeGreaterThan(12);
    // No two spots share a patch of ground.
    HILLSIDE.forEach((a, i) => HILLSIDE.slice(i + 1, i + 60).forEach((b) => expect(metersBetween([a[0], a[1]], [b[0], b[1]])).toBeGreaterThan(8)));
  });
});

describe('what is planted', () => {
  const planted = plantings();

  it('is the same every time', () => {
    expect(plantings()).toEqual(planted);
  });

  it('is a palm for every place a palm is due, and terraces, pines, cypresses and olives on the hill', () => {
    const count = (kind: string): number => planted.filter((plant) => plant.kind === kind).length;
    expect(count('palm')).toBe(PALMS.length);
    expect(count('terrace')).toBeGreaterThan(120);
    expect(count('pine')).toBeGreaterThan(250);
    expect(count('cypress')).toBeGreaterThan(120);
    expect(count('olive')).toBeGreaterThan(250);
  });

  it('stays within what a phone can draw: the hill is a few hundred thousand triangles at most, all of it', () => {
    const triangles = (geometry: THREE.BufferGeometry): number => (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
    const each = { pine: triangles(pine()), cypress: triangles(cypress()), olive: triangles(olive()), palm: triangles(palm()), terrace: triangles(terrace()) };
    const total = planted.reduce((sum, { kind }) => sum + each[kind], 0);
    expect(total).toBeLessThan(380_000);
    for (const count of Object.values(each)) expect(count).toBeLessThanOrEqual(360);
  });

  it('turns every terrace to look down its own hill, and only builds one where the hill is steep enough to need it', () => {
    for (const plant of planted.filter(({ kind }) => kind === 'terrace')) {
      const spot = HILLSIDE.find(([lng, lat]) => lng === plant.at[0] && lat === plant.at[1]);
      expect(spot).toBeDefined();
      expect(plant.bearingDeg).toBe(spot![3]);
      expect(spot![4]).toBeGreaterThanOrEqual(TERRACE.gentlest);
      expect(spot![4]).toBeLessThanOrEqual(TERRACE.steepest);
      // Its walls stand clear of every house and street.
      expect(spot![5]).toBeGreaterThanOrEqual(TERRACE.roomM);
    }
  });

  it('keeps everything on the hill within a few strides of the open ground it was planted on', () => {
    for (const plant of planted.filter(({ kind }) => kind !== 'palm')) {
      const off = Math.min(...HILLSIDE.map(([lng, lat]) => metersBetween([lng, lat], plant.at)));
      expect(off).toBeLessThan(7.5);
      expect(plant.scale).toBeGreaterThan(0.75);
      expect(plant.scale).toBeLessThan(1.3);
    }
  });
});

describe('the models', () => {
  it('are the size of the things they are', () => {
    expect(size(pine()).y).toBeGreaterThan(9);
    expect(size(pine()).x).toBeGreaterThan(5.5);
    expect(size(cypress()).y).toBeGreaterThan(9.5);
    expect(size(cypress()).x).toBeLessThan(2);
    expect(size(olive()).y).toBeLessThan(6.5);
    expect(size(palm()).y).toBeGreaterThan(9);
    expect(size(palm()).x).toBeGreaterThan(6);
    // A rabelo is twelve metres of hull and as much again of steering oar.
    const boat = size(rabelo());
    expect(boat.z).toBeGreaterThan(15);
    expect(boat.x).toBeGreaterThan(5);
    expect(box(rabelo()).max.y).toBeGreaterThan(8);
    expect(size(gull()).x).toBeGreaterThan(1.3);
    expect(size(gull()).x).toBeLessThan(1.6);
  });

  it('root every tree below the ground it stands on', () => {
    for (const model of [pine(), cypress(), olive(), palm()]) expect(box(model).min.y).toBeLessThan(-1);
  });

  it('build a terrace as a walled box that reaches into the hill at the front and stands above it', () => {
    const { min, max } = box(terrace());
    expect(min.y).toBeLessThan(-2.5);
    expect(max.y).toBeGreaterThan(2);
    expect(max.x - min.x).toBeGreaterThan(13.9);
    expect(max.z - min.z).toBeGreaterThan(7);
  });

  it('carry colour on every vertex', () => {
    for (const model of [pine(), cypress(), olive(), palm(), terrace(), rabelo(), gull()]) {
      expect(model.getAttribute('color').count).toBe(model.getAttribute('position').count);
      expect(model.getAttribute('normal').count).toBe(model.getAttribute('position').count);
    }
  });
});

describe('gulls', () => {
  it('circle over the river and round the lighthouse', () => {
    expect(FLOCKS.length).toBeGreaterThanOrEqual(3);
    expect(FLOCKS.some(({ at }) => metersBetween(at, site('farol')) < 200)).toBe(true);
    expect(FLOCKS.some(({ at }) => metersBetween(at, SCENERY_ORIGIN) < 300)).toBe(true);
  });

  it('stay with their flock and clear of the roofs, whenever one looks', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 11 }), fc.integer({ min: 0, max: 3 }), fc.double({ min: 0, max: 4000, noNaN: true }), (bird, flock, timeS) => {
        const { position, bankRad, headingRad } = gullAt(bird, flock, timeS);
        expect(Math.hypot(position[0], position[2])).toBeLessThan(40);
        expect(Math.hypot(position[0], position[2])).toBeGreaterThan(8.9);
        expect(Math.abs(position[1])).toBeLessThan(11);
        expect(Math.abs(bankRad)).toBeLessThanOrEqual(0.6);
        expect(Number.isFinite(headingRad)).toBe(true);
      }),
    );
  });

  it('fly the way they point', () => {
    for (let bird = 0; bird < 8; bird += 1) {
      const [a, b] = [gullAt(bird, 0, 10), gullAt(bird, 0, 10.05)];
      const moved = [b.position[0] - a.position[0], b.position[2] - a.position[2]] as const;
      const length = Math.hypot(...moved);
      expect((moved[0] * Math.sin(a.headingRad) + moved[1] * Math.cos(a.headingRad)) / length).toBeGreaterThan(0.99);
    }
  });
});

describe('the surf', () => {
  const runs = surfRuns();

  it('breaks along every stretch of open shore, and stops at a mole', () => {
    expect(runs.length).toBeGreaterThanOrEqual(2);
    expect(runs.reduce((sum, { shore }) => sum + shore.length, 0)).toBeGreaterThan(COAST.length * 0.9);
    for (const { shore } of runs) {
      expect(shore.length).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < shore.length; i += 1) expect(Math.abs(shore[i]![0] - shore[i - 1]![0])).toBeLessThanOrEqual(90);
    }
  });

  it('lies on the sea, from a little way up the beach to well beyond the breakers, always on the seaward side', () => {
    for (const run of runs) {
      const geometry = surfGeometry(run);
      const position = geometry.getAttribute('position');
      const uv = geometry.getAttribute('uv');
      const across = position.count / run.shore.length;
      expect(across).toBe(5);
      for (let i = 0; i < position.count; i += 1) {
        expect(position.getY(i)).toBeCloseTo(WATER_LEVEL_M + 0.07, 5);
        const [x] = run.shore[Math.floor(i / across)]!;
        // The far edge lies west of the shore: the Atlantic is west of Porto.
        if (i % across === across - 1) expect(position.getX(i)).toBeLessThan(x - SURF_M.reach * 0.5);
        expect(uv.getY(i)).toBeGreaterThanOrEqual(-7);
        expect(uv.getY(i)).toBeLessThanOrEqual(SURF_M.reach);
      }
      expect(geometry.getAttribute('shore').count).toBe(position.count);
      expect(geometry.index!.count).toBe((run.shore.length - 1) * (across - 1) * 6);
    }
  });

  it('knows how far each stretch is from the end of its run: nothing at the ends, most in the middle', () => {
    for (const run of runs) {
      const geometry = surfGeometry(run);
      const [uv, shore] = [geometry.getAttribute('uv'), geometry.getAttribute('shore')];
      const length = uv.getX(uv.count - 1);
      expect(shore.getY(0)).toBe(0);
      expect(shore.getY(shore.count - 1)).toBeCloseTo(0, 3);
      let most = 0;
      for (let i = 0; i < shore.count; i += 1) {
        expect(shore.getY(i)).toBeCloseTo(Math.min(uv.getX(i), length - uv.getX(i)), 3);
        expect([0, 1]).toContain(shore.getX(i));
        most = Math.max(most, shore.getY(i));
      }
      expect(most).toBeGreaterThan(0);
      expect(most).toBeLessThanOrEqual(length / 2 + 1e-3);
    }
  });
});

describe('the scenery in the scene', () => {
  const scenery = new Scenery();
  const instance = (mesh: THREE.InstancedMesh, i: number): THREE.Vector3 => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  };

  it('puts every plant where it was planted, at the height of its ground', () => {
    const total = scenery.beds.reduce((sum, { plants }) => sum + plants.length, 0);
    expect(total).toBe(plantings().length);
    for (const { mesh, plants } of scenery.beds) {
      expect(mesh.count).toBe(plants.length);
      plants.forEach(({ planted }, i) => {
        const at = instance(mesh, i);
        expect(at.x).toBeCloseTo((planted.at[0] - SCENERY_ORIGIN[0]) * METERS_PER_DEG_LNG, 2);
        expect(at.z).toBeCloseTo((SCENERY_ORIGIN[1] - planted.at[1]) * METERS_PER_DEG_LAT, 2);
        expect(at.y).toBeCloseTo(planted.heightM, 3);
      });
    }
  });

  it('draws in few pieces: a bed for each kind in each quarter of the city', () => {
    expect(scenery.beds.length).toBeLessThan(60);
    expect(scenery.group.children.length).toBeLessThan(80);
  });

  it('floats the boats at the level of the river, rocking a hand’s breadth', () => {
    for (const timeS of [0, 3.3, 71]) {
      scenery.update(timeS, 0, null, () => null);
      for (let i = 0; i < BERTHS.length; i += 1) expect(Math.abs(instance(scenery.boats, i).y - (WATER_LEVEL_M - 0.1))).toBeLessThan(0.08);
    }
  });

  it('settles plants onto the ground the city really has, once it is there', () => {
    const fresh = new Scenery();
    const before = instance(fresh.beds[0]!.mesh, 0).y;
    for (let frame = 0; frame < 40; frame += 1) fresh.update(frame / 60, 0, null, () => before + 3);
    for (const { mesh } of fresh.beds) expect(instance(mesh, 0).y).toBeGreaterThan(-50);
    expect(instance(fresh.beds[0]!.mesh, 0).y).toBeCloseTo(before + 3, 4);
    fresh.dispose();
  });

  it('hides a bed that is too far off to see, and the gulls of another shore', () => {
    const farWest = new THREE.Vector3(-9000, 10, 0);
    scenery.update(1, 0, farWest, () => null);
    expect(scenery.beds.some(({ mesh }) => !mesh.visible)).toBe(true);
    expect(scenery.flocks.every(({ visible }) => !visible)).toBe(true);
    scenery.update(1, 0, new THREE.Vector3(0, 10, 0), () => null);
    expect(scenery.flocks[0]!.visible).toBe(true);
  });

  it('stands a frame for every roof sign', () => {
    expect(scenery.signs.children.length).toBe(LODGE_SIGNS.length);
  });

  it('letters them to be read from the other bank, white in the shade and lit after dark', () => {
    // Four hundred metres of river: a letter must stand a storey tall to be more than a speck from the Ribeira.
    expect(ROOF_SIGN.tallM).toBeGreaterThanOrEqual(3);
    expect(ROOF_SIGN.tallM).toBeLessThan(5);
    for (const { text } of LODGE_SIGNS) expect(text.length * ROOF_SIGN.perLetterM).toBeLessThan(28);
    expect(roofSignGlow(0)).toBeGreaterThan(0.25);
    expect(roofSignGlow(1)).toBeGreaterThan(roofSignGlow(0));
    expect(roofSignGlow(1)).toBeLessThan(1);
    fc.assert(fc.property(fc.double({ min: -2, max: 3, noNaN: true }), fc.double({ min: -2, max: 3, noNaN: true }), (a, b) => roofSignGlow(Math.min(a, b)) <= roofSignGlow(Math.max(a, b))));
  });
});
