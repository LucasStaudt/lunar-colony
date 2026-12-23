import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mesaAim,mesaFoot,mesaLayout,mesaTrail,cargoLayout} from '../src/world/arca7Layout.ts';
import {antennaPoint} from '../src/world/structureLayout.ts';
import {astronautConfig,playerConfig} from '../src/player/PlayerConfig.ts';
import {pulsadorConfig} from '../src/tools/Pulsador.ts';
import {terrainHeight} from '../src/world/terrainHeight.ts';
import {worldData} from '../src/world/worldData.ts';

const reach=(playerConfig.jumpSpeed**2+pulsadorConfig.pulseJumpSpeed**2)/(2*playerConfig.gravity);

test('the prints of Cado end where the high rock can really be climbed, and the marker goes round with them',()=>{
  const m=mesaLayout();
  const wall=(x:number,z:number)=>m.top-terrainHeight(x,z);
  assert.ok(wall(mesaFoot.x,mesaFoot.z)<reach-.7,`foot ${wall(mesaFoot.x,mesaFoot.z)} reach ${reach}`);
  const door=cargoLayout();
  assert.ok(wall(door.doorX,door.doorZ)>reach,'the side facing the ship is too tall');
  const [ex,ez]=mesaTrail.at(-1)!;
  assert.ok(Math.hypot(ex-mesaFoot.x,ez-mesaFoot.z)<1);
  for(const [x,z] of mesaTrail)assert.ok(Math.hypot(x-m.x,z-m.z)>m.radius+.6);
  // From the cargo door: first the corner, then the foot, then the top.
  const first=mesaAim(door.doorX,0,door.doorZ);
  assert.notDeepEqual(first,mesaFoot);
  assert.deepEqual(mesaAim(first.x,0,first.z),mesaFoot);
  assert.deepEqual(mesaAim(mesaFoot.x,0,mesaFoot.z),{x:m.x,z:m.z});
  assert.deepEqual(mesaAim(m.x,m.top,m.z),{x:m.x,z:m.z});
});

test('the first call to Anne is a real walk, and everyone runs at the published speed',()=>{
  const c=worldData.crashSite,a=antennaPoint();
  assert.ok(Math.hypot(c.wakeX-a.x,c.wakeZ-a.z)>18);
  assert.equal(astronautConfig.runSpeed,playerConfig.runSpeed);
});
