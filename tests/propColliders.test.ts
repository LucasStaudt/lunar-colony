import {test} from 'node:test';
import assert from 'node:assert/strict';
import {movingSphereCollider,moveLongCollider,overlapsAny} from '../src/world/collision.ts';
import {propCollider,stationShapes} from '../src/world/propColliders.ts';

test('props block at body height along their whole length, and nowhere else',()=>{
  const c=propCollider('desk',10,5,Math.PI/2,stationShapes.desk,0);
  assert.ok(overlapsAny(10,.7,5,.05,[c]));
  assert.ok(overlapsAny(10,.7,5.45,.05,[c]),'long side follows the yaw');
  assert.ok(!overlapsAny(10.45,.7,5,.05,[c]));
});
test('station furniture leaves room for the person working at it',()=>{
  // The resident stands .78 m from the prop (.55 m from the mast).
  for(const [name,s] of Object.entries(stationShapes)){
    const gap=name==='mast'?.55:.78;
    assert.ok(gap-s.radius>=.42,name);
  }
});
test('the parked rover is solid from bumper to bumper and clears the exit spot',()=>{
  const c=movingSphereCollider('rover',1.28);
  moveLongCollider(c,0,1,0,0,.68);
  assert.ok(overlapsAny(0,1,1.85,.05,[c]));
  assert.ok(!overlapsAny(1.4,1,0,.05,[c]));
  for(const [x,z] of [[2.6,0],[-2.6,0],[0,-2.6]] as const)assert.ok(!overlapsAny(x,.9,z,.4,[c]));
  assert.equal(c.minZ,-1.96);
});
