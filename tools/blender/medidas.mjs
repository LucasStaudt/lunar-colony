// Lê do jogo as medidas que os modelos precisam respeitar (colisões, alturas do chão) e grava tools/blender/medidas.json.
// Uso, na raiz do projeto:  node --experimental-strip-types tools/blender/medidas.mjs
import { writeFileSync } from 'node:fs';
import { cragAt, crags, shelves } from '../../src/world/ArcaSpur.ts';
import { mesaLayout } from '../../src/world/arca7Layout.ts';
import { pocketSlabs } from '../../src/world/pocketLayout.ts';
import { chawlaLayout } from '../../src/world/ChawlaStation.ts';
import { resolveWreckSections } from '../../src/world/structureLayout.ts';
import { terrainHeight } from '../../src/world/terrainHeight.ts';

/** Alturas do chão em volta de um ponto: [x, z, y] relativos a ele. */
const ground = (cx, cz, half, step) => {
  const out = [], base = terrainHeight(cx, cz);
  for (let x = -half; x <= half; x += step) for (let z = -half; z <= half; z += step) out.push([+x.toFixed(2), +z.toFixed(2), +(terrainHeight(cx + x, cz + z) - base).toFixed(3)]);
  return { base: +base.toFixed(4), step, points: out };
};
const m = mesaLayout(), c = chawlaLayout();
writeFileSync(new URL('./medidas.json', import.meta.url), JSON.stringify({
  crag: { at: cragAt, blocks: crags, shelves, ground: ground(cragAt.x, cragAt.z, 18, 1) },
  mesa: { x: m.x, z: m.z, radius: m.radius, top: m.top, baseY: m.baseY, ground: ground(m.x, m.z, 9, 1) },
  pocket: { x: 34, z: -25, slabs: pocketSlabs(), ground: ground(34, -25, 9, 1) },
  chawla: { radius: c.radius, height: c.height, facing: c.facing, y: c.y, ground: ground(c.x, c.z, 9, 1) },
  wreck: resolveWreckSections().map(({ id, radius, length }) => ({ id, radius, length })),
}, null, 1));
