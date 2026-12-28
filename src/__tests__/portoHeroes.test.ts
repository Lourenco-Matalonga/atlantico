/** Porto's hero buildings: that they stand at their real coordinates, at their real size, and in place of the map's boxes. */
import * as fc from 'fast-check';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { metersBetween } from '../games/porto/geoPhysics';
import { buildHeroes, type HeroModel } from '../games/porto/heroLandmarks';
import {
  CAMARA_ROOF_M,
  CAMARA_TOWER,
  CAMARA_TOWER_M,
  FAROL,
  FAROL_SHORE,
  FAROL_TOWER_M,
  HERO_POSTS,
  HERO_SITES,
  MUSICA,
  MUSICA_RING,
  MUSICA_ROOF_M,
  PERGOLA_LINE,
  QUEIJO,
  QUEIJO_RING,
  QUEIJO_WALL_M,
  getHero,
  heroLocal,
  isHeroPlot,
  slidePastPosts,
  type HeroId,
} from '../games/porto/heroSites';
import { buildLandmarks } from '../games/porto/landmarkMesh';
import type { LngLat } from '../games/porto/types';

const HEROES = buildHeroes();
const hero = (id: HeroId): HeroModel => {
  const found = HEROES.find((model) => model.id === id);
  if (!found) throw new Error(`No model for ${id}`);
  return found;
};
const boundsOf = (model: HeroModel): THREE.Box3 => new THREE.Box3().setFromObject(model.group);
const triangles = (model: HeroModel): number => {
  let count = 0;
  model.group.traverse((node) => {
    if (node instanceof THREE.Mesh) count += (node.geometry as THREE.BufferGeometry).getAttribute('position').count / 3;
  });
  return count;
};

describe('where the hero buildings stand', () => {
  it('has the five of the brief at the coordinates the brief gave, to within the size of the building', () => {
    const brief: Record<HeroId, LngLat> = {
      camara: [-8.61095, 41.15015],
      farol: [-8.6773, 41.1467],
      pergola: [-8.6795, 41.1538],
      queijo: [-8.6897, 41.1686],
      'casa-da-musica': [-8.6307, 41.1589],
    };
    expect(HERO_SITES.map((site) => site.id).sort()).toEqual(Object.keys(brief).sort());
    for (const site of HERO_SITES) expect(metersBetween(site.at, brief[site.id]), site.name).toBeLessThan(40);
  });

  it('keeps every site inside the city the tiles cover, centre to ocean', () => {
    for (const { at: [lng, lat], name } of HERO_SITES) {
      expect(lng, name).toBeGreaterThan(-8.72);
      expect(lng, name).toBeLessThan(-8.56);
      expect(lat, name).toBeGreaterThan(41.12);
      expect(lat, name).toBeLessThan(41.19);
    }
  });

  it('puts the lighthouse at the sea end of a mole of the real length, west of the shore', () => {
    const length = metersBetween(FAROL, FAROL_SHORE);
    expect(length).toBeGreaterThan(120);
    expect(length).toBeLessThan(190);
    expect(FAROL[0]).toBeLessThan(FAROL_SHORE[0]);
    expect(getHero('farol').bearingDeg).toBeGreaterThan(225);
    expect(getHero('farol').bearingDeg).toBeLessThan(255);
  });

  it('measures the fort and the concert hall from the footprints the map gives them', () => {
    for (const [ring, middle, most] of [[QUEIJO_RING, QUEIJO, 45], [MUSICA_RING, MUSICA, 60]] as const) {
      for (const corner of ring) expect(metersBetween(corner, middle)).toBeLessThan(most);
      const [x, z] = ring.map((corner) => heroLocal(corner, middle)).reduce(([sx, sz], [px, pz]) => [sx + px, sz + pz], [0, 0]);
      expect(Math.hypot(x, z) / ring.length).toBeLessThan(12);
    }
  });

  it('turns a point of the map into metres east and south of a model', () => {
    const [x, z] = heroLocal([CAMARA_TOWER[0] + 0.001, CAMARA_TOWER[1] + 0.001], CAMARA_TOWER);
    expect(x).toBeCloseTo(83.7, 0);
    expect(z).toBeCloseTo(-111.2, 0);
    expect(() => getHero('nowhere' as HeroId)).toThrow(/Unknown hero/);
  });
});

describe('the plots the models replace', () => {
  it('clears the map’s own box for the town hall tower, the fort and the concert hall', () => {
    expect(isHeroPlot(CAMARA_TOWER, 140)).toBe(true);
    expect(isHeroPlot(QUEIJO, 1_500)).toBe(true);
    expect(isHeroPlot(MUSICA, 4_800)).toBe(true);
  });

  it('leaves the town hall itself and every neighbour standing', () => {
    // The main block of the Câmara is far larger than its tower and stays a house of the map.
    expect(isHeroPlot(CAMARA_TOWER, 3_400)).toBe(false);
    expect(isHeroPlot([-8.61129, 41.14785], 200)).toBe(false);
    expect(isHeroPlot([-8.6147, 41.14101], 90)).toBe(false);
    expect(isHeroPlot([MUSICA[0] + 0.0012, MUSICA[1]], 300)).toBe(false);
  });

  it('never clears a plot far from all of them', () => {
    fc.assert(
      fc.property(fc.double({ min: -8.72, max: -8.56, noNaN: true }), fc.double({ min: 41.12, max: 41.19, noNaN: true }), fc.double({ min: 10, max: 9_000, noNaN: true }), (lng, lat, area) => {
        const far = HERO_SITES.every((site) => site.replaces === null || metersBetween(site.replaces.around, [lng, lat]) > site.replaces.withinM);
        if (far) expect(isHeroPlot([lng, lat], area)).toBe(false);
      }),
    );
  });
});

describe('the lighthouse nobody walks through', () => {
  const [post] = HERO_POSTS;
  if (!post) throw new Error('The lighthouse is not solid');

  it('lets a move that stays clear of it pass untouched', () => {
    expect(slidePastPosts([-8.6147, 41.14101], [-8.6148, 41.14102])).toBeNull();
    expect(slidePastPosts(FAROL_SHORE, [FAROL_SHORE[0] - 0.0001, FAROL_SHORE[1]])).toBeNull();
  });

  it('stops a walk into it at its wall', () => {
    const from: LngLat = [FAROL[0] + 0.00012, FAROL[1]];
    const stopped = slidePastPosts(from, FAROL, 0.4);
    expect(stopped).not.toBeNull();
    expect(metersBetween(stopped!.at, FAROL)).toBeCloseTo(post.radiusM + 0.4, 1);
    expect(stopped!.kept).toBeLessThan(1);
    expect(Math.hypot(...stopped!.normal)).toBeCloseTo(1, 6);
  });

  it('never leaves anyone inside, wherever they were going', () => {
    fc.assert(
      fc.property(fc.double({ min: -12, max: 12, noNaN: true }), fc.double({ min: -12, max: 12, noNaN: true }), fc.double({ min: -12, max: 12, noNaN: true }), fc.double({ min: -12, max: 12, noNaN: true }), fc.double({ min: 0.2, max: 1.4, noNaN: true }), (fx, fy, tx, ty, clearance) => {
        const from: LngLat = [FAROL[0] + fx / 83_700, FAROL[1] + fy / 111_200];
        const to: LngLat = [FAROL[0] + tx / 83_700, FAROL[1] + ty / 111_200];
        const end = slidePastPosts(from, to, clearance)?.at ?? to;
        expect(metersBetween(end, FAROL)).toBeGreaterThanOrEqual(post.radiusM + clearance - 0.05);
      }),
    );
  });
});

describe('the models themselves', () => {
  it('builds one model per site, each with real geometry and a sane triangle budget', () => {
    expect(HEROES.map((model) => model.id).sort()).toEqual(HERO_SITES.map((site) => site.id).sort());
    for (const model of HEROES) {
      const site = getHero(model.id);
      expect(model.at).toEqual(site.at);
      expect(model.bearingDeg).toBe(site.bearingDeg);
      expect(triangles(model), model.id).toBeGreaterThan(300);
      expect(triangles(model), model.id).toBeLessThan(60_000);
      model.group.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const position = (node.geometry as THREE.BufferGeometry).getAttribute('position');
        for (let i = 0; i < position.count; i += 97) expect(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i))).toBe(true);
      });
    }
  });

  it('raises the town hall tower to its seventy metres, clocks above the roofs', () => {
    const box = boundsOf(hero('camara'));
    expect(box.max.y).toBeGreaterThan(CAMARA_TOWER_M - 2);
    expect(box.max.y).toBeLessThan(CAMARA_TOWER_M + 14);
    expect(CAMARA_ROOF_M).toBeLessThan(CAMARA_TOWER_M / 2);
    // The crown runs the width of the south front, far wider than the tower.
    expect(box.max.x - box.min.x).toBeGreaterThan(40);
  });

  it('lays the mole from the lighthouse back to the shore, and stands a small tower at its tip', () => {
    const model = hero('farol');
    const stone = model.group.children.find((node) => node.name === 'stone');
    expect(stone).toBeDefined();
    const box = new THREE.Box3().setFromObject(stone!);
    const length = metersBetween(FAROL, FAROL_SHORE);
    expect(box.max.z - box.min.z).toBeGreaterThan(length * 0.9);
    expect(box.min.z).toBeLessThan(-length * 0.9);
    expect(box.max.y).toBeGreaterThan(FAROL_TOWER_M * 0.6);
    expect(box.max.y).toBeLessThan(FAROL_TOWER_M + 8);
  });

  it('turns the lantern and lights it at night', () => {
    const model = hero('farol');
    expect(model.tick).toBeDefined();
    const lamps: THREE.PointLight[] = [];
    model.group.traverse((node) => {
      if (node instanceof THREE.PointLight) lamps.push(node);
    });
    expect(lamps).toHaveLength(1);
    const lens = lamps[0]!.parent!;
    model.tick!(0, 0);
    const [before, dark] = [lens.rotation.y, lamps[0]!.intensity];
    model.tick!(2.5, 1);
    expect(lens.rotation.y).not.toBeCloseTo(before, 3);
    expect(dark).toBe(0);
    expect(lamps[0]!.intensity).toBeGreaterThan(10);
    // One flash every five seconds: two beams, a turn in ten.
    model.tick!(10, 1);
    expect(Math.cos(lens.rotation.y)).toBeCloseTo(1, 6);
  });

  it('runs the pergola the length of its promenade, low and open', () => {
    const box = boundsOf(hero('pergola'));
    const length = metersBetween(PERGOLA_LINE[0]!, PERGOLA_LINE.at(-1)!);
    expect(length).toBeGreaterThan(50);
    expect(Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z)).toBeGreaterThan(length * 0.9);
    expect(box.max.y).toBeGreaterThan(3);
    expect(box.max.y).toBeLessThan(7);
  });

  it('walls the fort to the height of its bastions and no wider than its rock', () => {
    const box = boundsOf(hero('queijo'));
    expect(box.max.y).toBeGreaterThan(QUEIJO_WALL_M);
    expect(box.max.y).toBeLessThan(QUEIJO_WALL_M + 16);
    expect(Math.max(box.max.x - box.min.x, box.max.z - box.min.z)).toBeLessThan(110);
  });

  it('cuts the concert hall as one faceted block, wider at the shoulder than at the foot', () => {
    const model = hero('casa-da-musica');
    const box = boundsOf(model);
    expect(box.max.y).toBeGreaterThan(MUSICA_ROOF_M - 1);
    expect(box.max.y).toBeLessThan(MUSICA_ROOF_M + 4);
    const shell = model.group.children.find((node) => node.name === 'concrete') as THREE.Mesh | undefined;
    expect(shell).toBeDefined();
    const position = shell!.geometry.getAttribute('position');
    const reach = (from: number, to: number): number => {
      let most = 0;
      for (let i = 0; i < position.count; i += 1) if (position.getY(i) >= from && position.getY(i) <= to) most = Math.max(most, Math.hypot(position.getX(i), position.getZ(i)));
      return most;
    };
    expect(reach(10, 24)).toBeGreaterThan(reach(0.5, 2) + 2);
  });

  it('hands them all to the scene beside the Clérigos and the cathedral, in the city’s own granite', () => {
    const stone = new THREE.MeshStandardMaterial();
    const placed = buildLandmarks(stone);
    expect(placed).toHaveLength(3 + HERO_SITES.length);
    expect(placed.every((landmark) => !landmark.grounded)).toBe(true);
    const farol = placed.find((landmark) => landmark.at === FAROL);
    expect(farol?.tick).toBeDefined();
    expect(farol!.group.rotation.y).toBeCloseTo(Math.PI - (238.5 * Math.PI) / 180, 6);
    for (const landmark of placed) {
      landmark.group.traverse((node) => {
        if (node instanceof THREE.Mesh && node.name === 'stone') expect(node.material).toBe(stone);
        if (node instanceof THREE.Mesh && (node.material as THREE.Material).transparent) expect(node.castShadow).toBe(false);
      });
    }
  });
});
