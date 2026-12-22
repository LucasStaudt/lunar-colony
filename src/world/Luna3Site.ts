import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, OctahedronGeometry, type Sprite } from 'three';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { chawlaLayout } from './ChawlaStation.ts';
import { type CapsuleCollider, type ColumnCollider, capsuleCollider } from './collision.ts';
import { terrainHeight } from './terrainHeight.ts';
import { worldData } from './worldData.ts';

type SurveyDef = (typeof worldData.luna3.survey)[number];
type OxygenDef = (typeof worldData.luna3.oxygen)[number];

/** Ground (or roof / boulder top) point of a survey spot. */
export function surveyPosition(s: SurveyDef): { x: number; y: number; z: number } {
  if ('onChawlaRoof' in s && s.onChawlaRoof) {
    const l = chawlaLayout();
    return { x: s.x, y: l.y + l.height, z: s.z };
  }
  return { x: s.x, y: terrainHeight(s.x, s.z), z: s.z };
}

export function boulderTop(): number {
  const b = worldData.luna3.boulder;
  return terrainHeight(b.x, b.z) + b.height;
}

export function oxygenPosition(o: OxygenDef): { x: number; y: number; z: number } {
  if ('onBoulder' in o && o.onBoulder) return { x: o.x, y: boulderTop(), z: o.z };
  return { x: o.x, y: terrainHeight(o.x, o.z), z: o.z };
}

/** Module hatch (ground point in front of it). */
export function moduleHatch(): { x: number; z: number; facing: number } {
  const m = worldData.luna3.module;
  // The hatch is on the module's side, facing the base.
  const b = worldData.base;
  const facing = Math.atan2(b.x - m.x, b.z - m.z);
  return { x: m.x + Math.sin(facing) * 2.6, z: m.z + Math.cos(facing) * 2.6, facing };
}

/**
 * M12 set dressing: the survey tripods, the LUNA-3 habitation module lying on
 * its side (torn off in the crash), the flat-topped boulder and the two
 * oxygen cylinders. Visual + colliders; rules in Luna3Search.
 */
export class Luna3Site {
  readonly root = new Group();
  private readonly surveyLights = new Map<string, Sprite>();
  private readonly cylinders = new Map<string, Group>();
  private readonly hatch: Mesh;
  private readonly hatchHome: { x: number; y: number; z: number };
  private readonly hatchSide: { x: number; z: number };
  private hatchT = 0;
  /** Warm light from the open airlock (only once the hatch slides away). */
  private readonly insideGlow: Sprite;
  private opening = false;

  constructor() {
    const metal = toon(palette.metal);
    const hull = toon(palette.cream);
    const stripe = toon(palette.orange);

    for (const s of worldData.luna3.survey) {
      const p = surveyPosition(s);
      const g = new Group();
      g.position.set(p.x, p.y, p.z);
      for (let i = 0; i < 3; i++) {
        const leg = new Mesh(new CylinderGeometry(0.03, 0.03, 1.2, 5), metal);
        const a = (i / 3) * Math.PI * 2;
        leg.position.set(Math.sin(a) * 0.25, 0.55, Math.cos(a) * 0.25);
        leg.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35);
        g.add(leg);
      }
      const head = new Mesh(new BoxGeometry(0.3, 0.22, 0.3), hull);
      head.position.y = 1.18;
      g.add(head);
      const dish = new Mesh(new CylinderGeometry(0.28, 0.05, 0.12, 12), metal);
      dish.position.y = 1.4;
      dish.rotation.x = 0.5;
      g.add(dish);
      const light = createGlow(palette.mustard, 0.9);
      light.position.y = 1.55;
      g.add(light);
      this.surveyLights.set(s.id, light);
      this.root.add(g);
    }

    // Habitation module on its side: a long cylinder half sunk in the regolith.
    const m = worldData.luna3.module;
    const module = new Group();
    module.position.set(m.x, terrainHeight(m.x, m.z) + 1.4, m.z);
    // Lies across the line to the base, so the side hatch faces home.
    module.rotation.y = moduleHatch().facing;
    const body = new Mesh(new CylinderGeometry(1.8, 1.8, 7.5, 24), hull);
    body.rotation.z = Math.PI / 2;
    body.castShadow = body.receiveShadow = true;
    module.add(body);
    for (const x of [-2.6, 2.6]) {
      const band = new Mesh(new CylinderGeometry(1.84, 1.84, 0.4, 24), stripe);
      band.rotation.z = Math.PI / 2;
      band.position.x = x;
      module.add(band);
    }
    const end = new Mesh(new CylinderGeometry(1.5, 1.8, 0.5, 24), metal);
    end.rotation.z = Math.PI / 2;
    end.position.x = 4;
    module.add(end);
    // Torn end: jagged ring of dark plates.
    for (let i = 0; i < 8; i++) {
      const plate = new Mesh(new BoxGeometry(0.4, 0.9, 0.08), toon(palette.inkSoft));
      const a = (i / 8) * Math.PI * 2;
      plate.position.set(-3.9, Math.sin(a) * 1.6, Math.cos(a) * 1.6);
      plate.rotation.x = a;
      plate.rotation.y = (i % 2 ? 0.4 : -0.3);
      module.add(plate);
    }
    // Doorway behind the hatch (playtest: the hatch slid away and there was
    // only hull behind it). A metal frame, a dark airlock with a warm strip
    // light, a seat and a step: the place Anne climbs out of.
    const doorY = -0.2;
    const doorZ = 1.68;
    const dark = toon(palette.ink);
    const doorway = new Mesh(new BoxGeometry(1.25, 1.55, 0.3), dark);
    doorway.position.set(0, doorY, doorZ);
    module.add(doorway);
    for (const [w, hgt, x, y] of [
      [1.55, 0.13, 0, doorY + 0.84],
      [1.55, 0.13, 0, doorY - 0.84],
      [0.13, 1.8, -0.72, doorY],
      [0.13, 1.8, 0.72, doorY],
    ] as const) {
      const bar = new Mesh(new BoxGeometry(w, hgt, 0.06), metal);
      bar.position.set(x, y, 1.865);
      module.add(bar);
    }
    const strip = new Mesh(new BoxGeometry(0.9, 0.06, 0.02), new MeshBasicMaterial({ color: palette.mustard }));
    strip.position.set(0, doorY + 0.62, 1.84);
    module.add(strip);
    const seat = new Mesh(new BoxGeometry(0.55, 0.5, 0.02), toon(palette.petrol));
    seat.position.set(0.18, doorY - 0.18, 1.84);
    const back = new Mesh(new BoxGeometry(0.16, 0.7, 0.02), toon(palette.petrol));
    back.position.set(0.42, doorY + 0.05, 1.841);
    const step = new Mesh(new BoxGeometry(1.0, 0.1, 0.25), metal);
    step.position.set(0, doorY - 0.72, 1.92);
    module.add(seat, back, step);
    const inside = createGlow(palette.mustard, 1.3);
    inside.position.set(0, doorY + 0.35, 1.95);
    inside.material.opacity = 0;
    module.add(inside);
    this.insideGlow = inside;
    this.root.add(module);
    // Hatch on the side facing the base.
    const h = moduleHatch();
    this.hatch = new Mesh(new BoxGeometry(1.3, 1.6, 0.25), toon(palette.orangeDark));
    const hx = m.x + Math.sin(h.facing) * 1.75;
    const hz = m.z + Math.cos(h.facing) * 1.75;
    this.hatch.position.set(hx, terrainHeight(hx, hz) + 1.2, hz);
    this.hatch.rotation.y = h.facing;
    this.root.add(this.hatch);
    this.hatchHome = { x: this.hatch.position.x, y: this.hatch.position.y, z: this.hatch.position.z };
    this.hatchSide = { x: Math.cos(h.facing), z: -Math.sin(h.facing) };

    // Flat-topped boulder (a column you can stand on).
    const b = worldData.luna3.boulder;
    const rock = new Mesh(new CylinderGeometry(b.radius * 0.85, b.radius, b.height + 0.6, 7), toon(palette.rock));
    rock.position.set(b.x, terrainHeight(b.x, b.z) + (b.height - 0.6) / 2, b.z);
    rock.castShadow = rock.receiveShadow = true;
    this.root.add(rock);

    // Oxygen cylinders: petrol tanks with a white band and a soft glow.
    for (const o of worldData.luna3.oxygen) {
      const g = new Group();
      const tank = new Mesh(new CylinderGeometry(0.17, 0.17, 0.7, 12), toon(palette.petrol));
      tank.position.y = 0.35;
      tank.rotation.z = 0.25;
      g.add(tank);
      const valve = new Mesh(new OctahedronGeometry(0.09, 0), new MeshBasicMaterial({ color: palette.cream }));
      valve.position.set(0.1, 0.75, 0);
      g.add(valve);
      const glow = createGlow(palette.cream, 1.1);
      glow.position.y = 0.5;
      g.add(glow);
      const p = oxygenPosition(o);
      g.position.set(p.x, p.y, p.z);
      this.cylinders.set(o.id, g);
      this.root.add(g);
    }
  }

  colliders(): { capsules: CapsuleCollider[]; columns: ColumnCollider[] } {
    const m = worldData.luna3.module;
    const y = terrainHeight(m.x, m.z) + 1.4;
    const yaw = moduleHatch().facing;
    const ax = Math.cos(yaw);
    const az = -Math.sin(yaw);
    const b = worldData.luna3.boulder;
    return {
      capsules: [
        capsuleCollider('luna3-module', { x: m.x - ax * 3, y, z: m.z - az * 3 }, { x: m.x + ax * 3, y, z: m.z + az * 3 }, 1.8),
        ...worldData.luna3.survey.map((s) => {
          const p = surveyPosition(s);
          return capsuleCollider(`${s.id}-tripod`, { x: p.x, y: p.y, z: p.z }, { x: p.x, y: p.y + 1.3, z: p.z }, 0.24);
        }),
      ],
      columns: [{ id: 'luna3-boulder', x: b.x, z: b.z, radius: b.radius * 0.92, top: boulderTop() }],
    };
  }

  markSurvey(id: string): void {
    const light = this.surveyLights.get(id);
    if (light) light.material.color.set(palette.petrol);
  }

  takeOxygen(id: string): void {
    const g = this.cylinders.get(id);
    if (g) g.visible = false;
  }

  openHatch(instant = false): void {
    this.opening = true;
    if (instant) this.hatchT = 1;
  }

  update(dt: number, elapsed: number): void {
    for (const [i, light] of [...this.surveyLights.values()].entries()) light.material.opacity = 0.55 + Math.sin(elapsed * 3 + i) * 0.35;
    for (const g of this.cylinders.values()) if (g.visible) g.rotation.y = elapsed * 0.8;
    if (this.opening && this.hatchT < 1) this.hatchT = Math.min(1, this.hatchT + dt / 1.2);
    // Slides along the hull, out of the way (no swing into the player's face).
    const k = this.hatchT * this.hatchT * (3 - 2 * this.hatchT);
    this.hatch.position.set(this.hatchHome.x + this.hatchSide.x * k * 1.5, this.hatchHome.y, this.hatchHome.z + this.hatchSide.z * k * 1.5);
    this.insideGlow.material.opacity = 0.45 * k;
  }
}
