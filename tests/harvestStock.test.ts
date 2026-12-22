import {test} from 'node:test';
import assert from 'node:assert/strict';
import {capacity} from '../src/colony/freight.ts';
import {crystalSize} from '../src/world/harvestStock.ts';

const full=(stock:number,progress=0)=>Array.from({length:capacity},(_,i)=>crystalSize(i,stock,progress)).filter(v=>v===1).length;

test('blooms show exactly the stock of the colony',()=>{
  for(let n=0;n<=capacity;n++)assert.equal(full(n,.5),n);
});
test('only the next seat shows the unit being made',()=>{
  assert.equal(crystalSize(4,4,.5),.4);
  assert.equal(crystalSize(5,4,.5),0);
  assert.ok(crystalSize(4,4,1)<1);
});
