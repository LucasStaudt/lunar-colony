import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameState } from '../src/core/GameState.ts';
import { Survivor, survivorConfig } from '../src/npc/Survivor.ts';
import { currentObjective, flags, glyphs, pendingBuilding } from '../src/progression/objectives.ts';
import { buildingDefinitions } from '../src/colony/buildingDefinitions.ts';
import { build } from '../src/colony/buildCommands.ts';
import { LooseProps } from '../src/world/LooseProps.ts';

const dt = 1 / 60;
const flat = { heightAt: () => 0, obstacles: [], boundsRadius: 500 };

test('a trapped survivor does not move', () => {
  const s = new Survivor(0, 0, 0, flat);
  for (let i = 0; i < 60; i++) s.fixedUpdate(dt, 10, 0);
  assert.equal(s.position.x, 0);
});

test('follows the player and stops at a comfortable distance', () => {
  const s = new Survivor(0, 0, 0, flat);
  s.release(0, 0, 0);
  let px = 0;
  for (let i = 0; i < 60 * 20; i++) {
    if (px < 60) px += 4.5 * dt; // the player walks east
    s.fixedUpdate(dt, px, 0);
  }
  const gap = px - s.position.x;
  assert.ok(gap > survivorConfig.followDistance - 0.6 && gap < survivorConfig.followDistance + 1.5, `gap ${gap.toFixed(2)}`);
});

test('waits when the player runs off, resumes when they come back', () => {
  const s = new Survivor(0, 0, 0, flat);
  s.release(0, 0, 0);
  let waited = false;
  for (let i = 0; i < 30; i++) waited ||= s.fixedUpdate(dt, 40, 0).startedWaiting;
  assert.ok(waited);
  assert.equal(s.mode, 'waiting');
  const x = s.position.x;
  for (let i = 0; i < 120; i++) s.fixedUpdate(dt, 40, 0);
  assert.ok(Math.abs(s.position.x - x) < 0.3, 'stays put while waiting');
  s.fixedUpdate(dt, s.position.x + 6, 0);
  assert.equal(s.mode, 'following');
});

test('hops over a low wall in the way', () => {
  // A 0.9 m step at x = 5.
  const step = { heightAt: (x: number) => (x > 5 && x < 7 ? 0.9 : 0), obstacles: [], boundsRadius: 500 };
  const s = new Survivor(0, 0, 0, step);
  s.walkTo(12, 0);
  let arrived = false;
  for (let i = 0; i < 60 * 15 && !arrived; i++) arrived = s.fixedUpdate(dt, -50, 0).arrived;
  assert.ok(arrived, `ended at x=${s.position.x.toFixed(2)}`);
  assert.equal(s.mode, 'idle');
});

test('heavy props barely move with a push and cannot be shoved by walking', () => {
  const props = new LooseProps([{ id: 'slab', x: 0, z: 2, radius: 0.7, mass: 4 }, { id: 'crate', x: 3, z: 2, radius: 0.5 }], () => 0, [], [], 100);
  const [slab, crate] = props.props;
  props.nudgeFrom(0, 0.8, 0, 5, 0.4);
  assert.equal(slab!.velocity.z, 0, 'walking into it does nothing');
  props.push({ x: 0, y: 1, z: 0 }, 0, 1, 5.5, 0.55, 5.5, 1.2);
  props.push({ x: 3, y: 1, z: 0 }, 0, 1, 5.5, 0.55, 5.5, 1.2);
  assert.ok(slab!.velocity.z > 0.5 && slab!.velocity.z < crate!.velocity.z / 3);
});

test('objective chain: rescue, escort, talk, workshop, upgrade', () => {
  const state = new GameState();
  for (const f of [flags.reachedWreck, flags.signalReceived, flags.cargoOpened, flags.hasPulsador, flags.heardLog]) state.setFlag(f);
  const ids: string[] = [];
  const step = (flag?: string): void => {
    ids.push(currentObjective(state).id);
    if (flag) state.setFlag(flag);
  };
  step(flags.podReached);
  step(flags.hatchFreed);
  step(flags.rescued);
  step(flags.survivorHome);
  assert.equal(currentObjective(state).target, 'survivor');
  assert.equal(pendingBuilding(state)?.id, 'building-relay-tower', 'relay still pending in this shortcut state');
  step(flags.workshopUnlocked);
  // Build the relay (already "built" via the signal flag for objectives) and gather for the workshop.
  const gather = currentObjective(state);
  assert.equal(gather.id, 'obj-gather-workshop');
  assert.deepEqual(gather.checklist?.map((r) => `${r.have}/${r.need}`), ['0/6', '0/4']);
  state.inventory.add('item-scrap', 6);
  state.inventory.add('item-regolith', 4);
  assert.equal(currentObjective(state).id, 'obj-build-workshop');
  assert.equal(currentObjective(state).target, 'free-pad');
  state.colony.add({ id: 'building-pad-relay-01', definitionId: 'building-relay-tower', padId: 'pad-relay-01', rotation: 0 });
  assert.equal(pendingBuilding(state)?.id, 'building-workshop');
  const result = build(state, { definitionId: 'building-workshop', padId: 'pad-relay-02', rotation: 0, playerDistance: 4 });
  assert.ok('placed' in result, JSON.stringify(result));
  step(flags.pulsadorUpgraded);
  assert.equal(currentObjective(state).id, 'obj-open-pass');
  assert.equal(currentObjective(state).target, 'pass');
  state.setFlag(flags.passOpened);
  assert.equal(currentObjective(state).id, 'obj-follow-trail');
  assert.equal(currentObjective(state).target, 'camp');
  state.setFlag(flags.campFound);
  assert.equal(currentObjective(state).id, 'obj-reach-chawla');
  state.setFlag(flags.reachedChawla);
  assert.equal(currentObjective(state).id, 'obj-chawla-cells');
  assert.deepEqual(currentObjective(state).checklist, [{ itemId: 'item-power-cell', have: 0, need: 3 }]);
  state.inventory.add('item-power-cell', 3);
  assert.equal(currentObjective(state).id, 'obj-chawla-door');
  state.setFlag(flags.chawlaPowered);
  assert.equal(currentObjective(state).id, 'obj-escort-crew');
  state.setFlag(flags.crewHome);
  assert.equal(currentObjective(state).id, 'obj-beyond');
  state.setFlag(flags.luna3Heard);
  // The rover comes before the long legs east, and only asks for scrap (23/12).
  state.inventory.remove('item-scrap', state.inventory.count('item-scrap'));
  assert.equal(currentObjective(state).id, 'obj-rover');
  assert.equal(currentObjective(state).target, 'resources');
  state.inventory.add('item-scrap', 4);
  assert.equal(currentObjective(state).target, 'rover');
  state.setFlag(flags.roverRepaired);
  assert.equal(currentObjective(state).id, 'obj-triangulate-0');
  assert.equal(currentObjective(state).target, 'survey');
  state.setFlag(flags.surveyGlenn);
  assert.equal(currentObjective(state).id, 'obj-triangulate-1');
  state.setFlag(flags.surveyChawla);
  assert.equal(currentObjective(state).id, 'obj-reach-module');
  state.setFlag(flags.reachedModule);
  assert.equal(currentObjective(state).id, 'obj-oxygen');
  state.inventory.add('item-oxygen', 2);
  assert.equal(currentObjective(state).id, 'obj-Anne-hatch');
  state.setFlag(flags.AnneFree);
  assert.equal(currentObjective(state).id, 'obj-escort-Anne');
  state.setFlag(flags.AnneHome);
  assert.equal(currentObjective(state).id, 'obj-talk-Anne');
  assert.equal(currentObjective(state).target, 'Anne');
  state.setFlag(flags.greenhouseUnlocked);
  assert.equal(currentObjective(state).id, 'obj-gather-greenhouse');
  assert.equal(pendingBuilding(state)?.id, 'building-greenhouse');
  state.colony.add({ id: 'gh', definitionId: 'building-greenhouse', padId: 'pad-colony-03', rotation: 0 });
  assert.equal(currentObjective(state).id, 'obj-plant');
  state.setFlag(flags.firstPlanted);
  assert.equal(currentObjective(state).id,'glyph-arc');
  for (const g of glyphs) state.setFlag(g.id);
  assert.equal(currentObjective(state).id,'obj-reply');
  state.setFlag(flags.answered);
  assert.equal(currentObjective(state).id, 'obj-grow');
  state.setFlag(flags.firstHarvest);
  // The canteen: Anne asks for it, then pantry and the first breakfast.
  assert.equal(currentObjective(state).id, 'obj-gather-canteen');
  assert.equal(pendingBuilding(state), null, 'not before Anne hands over the blueprint');
  state.setFlag(flags.canteenUnlocked);
  assert.equal(pendingBuilding(state)?.id, 'building-canteen');
  state.inventory.add('item-scrap', 6);
  state.inventory.add('item-regolith', 4);
  assert.equal(currentObjective(state).id, 'obj-build-canteen');
  state.inventory.remove('item-scrap', 6);
  state.inventory.remove('item-regolith', 4);
  state.colony.add({ id: 'ct', definitionId: 'building-canteen', padId: 'pad-colony-04', rotation: 0 });
  assert.equal(currentObjective(state).id, 'obj-harvest-food');
  state.inventory.add('item-potato', 3);
  assert.equal(currentObjective(state).id, 'obj-stock-pantry');
  assert.equal(currentObjective(state).target, 'canteen');
  state.setFlag(flags.pantryStocked);
  assert.equal(currentObjective(state).id, 'obj-breakfast');
  assert.equal(currentObjective(state).target, 'canteen', 'something to do, with a marker');
  state.setFlag(flags.firstBreakfast);
  assert.equal(currentObjective(state).id, 'trace');
  assert.equal(pendingBuilding(state), null);
  assert.deepEqual(ids, ['obj-find-pod', 'obj-free-hatch', 'obj-open-pod', 'obj-escort', 'obj-talk-ines', 'obj-upgrade']);
  assert.ok(buildingDefinitions['building-workshop'].requiresUnlock === flags.workshopUnlocked);
});
