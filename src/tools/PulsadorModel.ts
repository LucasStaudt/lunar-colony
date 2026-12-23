import { BoxGeometry, CylinderGeometry, Group, Mesh, type MeshToonMaterial, SphereGeometry, TorusGeometry } from 'three';
import { mergeOwnedStatic } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';

/**
 * The Pulsador as an object: forearm-mounted pressure cannon. Barrel points
 * along -Y (down the forearm, towards the hand). Shared by the cargo rack and
 * the player's arm. Purely visual.
 */
export class PulsadorModel {
  readonly root = new Group();
  /** One material per charge bulb so they can light up independently. */
  private readonly bulbs: MeshToonMaterial[] = [];
  private readonly bulbMeshes: Mesh[] = [];

  constructor() {
    this.root.name = 'pulsador';
    const housing = toon(palette.orange);
    const metal = toon(palette.metal);
    const dark = toon(palette.inkSoft);

    const body = new Mesh(new BoxGeometry(0.16, 0.24, 0.15), housing);
    body.castShadow = true;
    this.root.add(body);
    const strap = new Mesh(new TorusGeometry(0.1, 0.022, 5, 14), dark);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = 0.06;
    this.root.add(strap);

    const barrel = new Mesh(new CylinderGeometry(0.055, 0.065, 0.22, 10), metal);
    barrel.position.set(0, -0.2, 0.035);
    barrel.castShadow = true;
    this.root.add(barrel);
    const muzzle = new Mesh(new TorusGeometry(0.088, 0.025, 6, 14), toon(palette.petrol));
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, -0.31, 0.035);
    this.root.add(muzzle);
    const collar = new Mesh(new TorusGeometry(0.077, 0.019, 6, 14), toon(palette.mustard));
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.257, 0.035);
    this.root.add(collar);

    // Two charge bulbs on the outer face (ART_BIBLE: state is shown on the object).
    for (const y of [0.06, -0.04, -0.14]) {
      const glass = toon(palette.mustard, { emissive: palette.mustard, emissiveIntensity: 1.6 }).clone();
      this.bulbs.push(glass);
      const bulb = new Mesh(new SphereGeometry(0.028, 8, 6), glass);
      bulb.position.set(0.085, y, 0.02);
      this.root.add(bulb);
      this.bulbMeshes.push(bulb);
    }
    this.setMaxCharges(2);
    const plate = new Mesh(new BoxGeometry(0.02, 0.2, 0.08), dark);
    plate.position.set(0.075, 0.01, 0.02);
    this.root.add(plate);
    // The bulbs change on their own; everything else is one piece.
    mergeOwnedStatic(this, this.root);
  }

  /** The third bulb only exists after the workshop upgrade. */
  setMaxCharges(max: number): void {
    this.bulbMeshes.forEach((m, i) => {
      m.visible = i < max;
    });
  }

  /** Lit bulbs = available charges. */
  setCharges(charges: number): void {
    this.bulbs.forEach((m, i) => {
      const lit = i < charges;
      m.emissiveIntensity = lit ? 1.8 : 0;
      m.color.setHex(lit ? palette.mustard : palette.inkSoft);
    });
  }

  dispose(): void {
    for (const m of this.bulbs) m.dispose();
  }
}
