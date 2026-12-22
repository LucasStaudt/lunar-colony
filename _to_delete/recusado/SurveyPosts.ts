import { BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry, SRGBColorSpace, type Sprite } from 'three';
import { mergeStaticMeshes } from '../rendering/mergeStatic.ts';
import { palette } from '../rendering/palette.ts';
import { toon } from '../rendering/toon.ts';
import { createGlow } from '../utils/glowTexture.ts';
import { capsuleCollider, type CapsuleCollider } from './collision.ts';
import { posts, postTargets, type PostTarget } from './regions.ts';
import { terrainHeight } from './terrainHeight.ts';

const ROW = 96;
const BOARD = 2.3;
const TALL = 0.43;
const MAST = 5.2;

export function postColliders(): CapsuleCollider[] {
  return posts.map((p) => {
    const y = terrainHeight(p.x, p.z);
    return capsuleCollider(p.id, { x: p.x, y, z: p.z }, { x: p.x, y: y + 3.4, z: p.z }, 0.2);
  });
}

/**
 * Collins's survey posts: painted boards that really point at the next place,
 * with its name and distance, under a lamp that can be seen from the last one.
 */
export class SurveyPosts {
  readonly root = new Group();
  private readonly lamps: { group: Group; glow: Sprite; x: number; z: number }[] = [];
  private readonly textures: CanvasTexture[] = [];

  constructor(label: (id: PostTarget) => string) {
    this.root.name = 'survey-posts';
    this.root.userData.noMerge = true;
    for (const p of posts) {
      const g = new Group();
      g.position.set(p.x, terrainHeight(p.x, p.z), p.z);
      const add = (geo: BoxGeometry | CylinderGeometry, color: number, y: number): void => {
        const m = new Mesh(geo, toon(color));
        m.position.y = y;
        m.castShadow = true;
        g.add(m);
      };
      add(new CylinderGeometry(0.07, 0.09, MAST, 7), palette.cream, MAST / 2);
      for (let i = 0; i < 3; i++) add(new CylinderGeometry(0.095, 0.095, 0.3, 7), palette.orange, 3.6 + i * 0.62);
      add(new CylinderGeometry(0.34, 0.46, 0.24, 8), palette.petrol, 0.08);
      add(new CylinderGeometry(0.17, 0.12, 0.3, 7), palette.petrol, MAST + 0.1);

      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = ROW * p.arms.length;
      const c = canvas.getContext('2d')!;
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      this.textures.push(texture);
      const paint = new MeshBasicMaterial({ map: texture });
      p.arms.forEach((id, i) => {
        const target = postTargets[id];
        c.fillStyle = target.color;
        c.fillRect(0, i * ROW, 512, ROW);
        c.fillStyle = id === 'throat' || id === 'blue' || id === 'shepard' || id === 'yaping' || id === 'lovell' || id === 'mukai' ? '#fff4dc' : '#2a2622';
        c.textBaseline = 'middle';
        const far = `${Math.round(Math.hypot(target.x - p.x, target.z - p.z) / 5) * 5} m`;
        c.font = "600 44px 'Barlow Condensed','Arial Narrow',sans-serif";
        const room = 512 - 60 - c.measureText(far).width;
        c.textAlign = 'right';
        c.fillText(far, 490, i * ROW + ROW / 2 + 2);
        c.textAlign = 'left';
        c.font = "700 58px 'Barlow Condensed','Arial Narrow',sans-serif";
        c.fillText(label(id).toUpperCase(), 22, i * ROW + ROW / 2 + 3, room);

        const arm = new Group();
        arm.position.y = 2.72 - i * 0.5;
        // Local +X points at the place.
        arm.rotation.y = Math.atan2(-(target.z - p.z), target.x - p.x);
        g.add(arm);
        const board = new Mesh(new BoxGeometry(BOARD, TALL, 0.07), toon(palette.creamShade));
        board.position.x = BOARD / 2 + 0.1;
        board.castShadow = true;
        arm.add(board);
        const tip = new Shape();
        tip.moveTo(0, -TALL * 0.72);
        tip.lineTo(0.42, 0);
        tip.lineTo(0, TALL * 0.72);
        const point = new Mesh(new ShapeGeometry(tip), new MeshBasicMaterial({ color: target.color, side: DoubleSide }));
        point.position.x = BOARD + 0.1;
        arm.add(point);
        for (const side of [1, -1]) {
          const plane = new PlaneGeometry(BOARD - 0.06, TALL - 0.05);
          const uv = plane.getAttribute('uv');
          for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / p.arms.length);
          const face = new Mesh(plane, paint);
          face.position.set(BOARD / 2 + 0.1, 0, side * 0.045);
          if (side < 0) face.rotation.y = Math.PI;
          arm.add(face);
        }
      });
      texture.needsUpdate = true;
      mergeStaticMeshes(g);
      const bulb = new Mesh(new CylinderGeometry(0.11, 0.11, 0.2, 7), new MeshBasicMaterial({ color: 0xffe0a0 }));
      bulb.position.y = MAST + 0.36;
      const glow = createGlow(0xffc46a, 2.4);
      glow.position.y = MAST + 0.36;
      g.add(bulb, glow);
      this.root.add(g);
      this.lamps.push({ group: g, glow, x: p.x, z: p.z });
    }
  }

  update(x: number, z: number, time: number, daylight: number): void {
    for (const [i, l] of this.lamps.entries()) {
      l.group.visible = Math.hypot(x - l.x, z - l.z) < 190;
      // One long, calm blink, each post on its own second.
      const blink = Math.sin(time * 1.1 + i * 1.7) > -0.2 ? 1 : 0.25;
      l.glow.material.opacity = blink * (0.95 - 0.55 * daylight);
      l.glow.scale.setScalar(5 - 2.8 * daylight);
    }
  }

  dispose(): void {
    for (const t of this.textures) t.dispose();
  }
}
