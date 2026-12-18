import { GameState } from '../core/GameState.ts';
import { createSave, type SaveData } from '../persistence/SaveSchema.ts';
import { flags } from '../progression/objectives.ts';
import { worldData } from '../world/worldData.ts';

/**
 * Developer shortcut: `?capitulo=<nome>` starts the game at a later point of
 * the story, so new content can be tested without replaying everything.
 * The progress is built as an ordinary save (same restore path as a real
 * one) and is never written to storage, so the player's own save is safe.
 */
export const chapterNames = ['oficina', 'planicies', 'chawla', 'luna3', 'estufa', 'refeitorio', 'sinais'] as const;
export type ChapterName = (typeof chapterNames)[number];

/** Everything up to and including the workshop and the upgraded Pulsador. */
const workshopFlags = [
  // The how-to cards were seen long before any of these chapters.
  flags.tipWaypoint,
  flags.tipAir,
  flags.reachedBase,
  flags.reachedWreck,
  flags.signalReceived,
  flags.cargoOpened,
  flags.hasPulsador,
  flags.heardLog,
  flags.podReached,
  flags.hatchFreed,
  flags.rescued,
  flags.survivorHome,
  flags.workshopUnlocked,
  flags.pulsadorUpgraded,
];

export function isChapter(name: string | null): name is ChapterName {
  return name !== null && (chapterNames as readonly string[]).includes(name);
}

export function chapterSave(name: ChapterName, playerName = ''): SaveData {
  const state = new GameState();
  state.playerName = playerName;
  for (const f of workshopFlags) state.setFlag(f);
  state.colony.add({ id: 'chapter-relay', definitionId: 'building-relay-tower', padId: 'pad-relay-01', rotation: 0 });
  state.colony.add({ id: 'chapter-workshop', definitionId: 'building-workshop', padId: 'pad-relay-02', rotation: 0 });
  state.inventory.add('item-scrap', 4);
  state.inventory.add('item-regolith', 2);

  const base = worldData.base;
  const p = worldData.pass;
  // In the open just north of the base (clear of the buildings), facing the pass.
  let player = { x: base.x - 4, z: base.z - 11, facing: Math.atan2(p.dirX, p.dirZ) };
  if (name === 'planicies' || name === 'chawla' || name === 'luna3' || name === 'estufa' || name === 'refeitorio' || name === 'sinais') {
    state.setFlag(flags.passBriefed);
    state.setFlag(flags.passOpened);
    // Just through the pass, looking out over the plains.
    player = { x: p.dirX * 80, z: p.dirZ * 80, facing: Math.atan2(p.dirX, p.dirZ) };
  }
  if (name === 'luna3' || name === 'estufa' || name === 'refeitorio' || name === 'sinais') {
    // Guga and Lucia are home and Guga has just heard the beep.
    for (const f of [flags.campFound, flags.reachedChawla, flags.chawlaPowered, flags.crewHome, flags.luna3Heard]) state.setFlag(f);
    for (const c of worldData.chawla.cells) state.setFlag(c.flag);
    // Met the Saltadores on the way (their journal page; US-47 wake-ups pick up from here).
    state.setFlag('flag-species-saltador');
    if (name === 'estufa' || name === 'refeitorio' || name === 'sinais') {
      // Anne is home with her seeds; materials for the greenhouse in the cargo.
      for (const f of [flags.surveyChawla, flags.surveyGlenn, flags.reachedModule, flags.AnneFree, flags.AnneHome]) state.setFlag(f);
      for (const o of worldData.luna3.oxygen) state.setFlag(o.flag);
      state.inventory.add('item-scrap', 2);
      state.inventory.add('item-regolith', 4);
      state.inventory.add('item-alien-gel', 2);
    }
    if (name === 'refeitorio' || name === 'sinais') {
      // Greenhouse up, first potatoes in the bag, Anne has asked for a canteen.
      for (const f of [flags.greenhouseUnlocked, flags.firstPlanted, flags.firstHarvest, flags.canteenUnlocked]) state.setFlag(f);
      state.colony.add({ id: 'chapter-greenhouse', definitionId: 'building-greenhouse', padId: 'pad-colony-03', rotation: 0 });
      state.inventory.add('item-scrap', 2);
      state.inventory.add('item-potato', 5);
    }
    if (name === 'sinais') {
      state.colony.add({ id: 'chapter-canteen', definitionId: 'building-canteen', padId: 'pad-colony-04', rotation: 0 });
      state.setFlag(flags.pantryStocked);
      state.setFlag(flags.firstBreakfast);
    }
    player = { x: base.x - 4, z: base.z - 11, facing: Math.atan2(p.dirX, p.dirZ) };
  }
  if (name === 'chawla') {
    state.setFlag(flags.campFound);
    const camp = worldData.finds.find((f) => f.id === 'find-camp');
    const st = worldData.chawla;
    const cx = camp?.x ?? -16;
    const cz = camp?.z ?? -100;
    player = { x: cx, z: cz - 3, facing: Math.atan2(st.x - cx, st.z - cz) };
  }
  return createSave(
    state,
    {
      player: { x: player.x, y: 0, z: player.z, facing: player.facing },
      pulsador: { charges: 2, maxCharges: 2 },
      survivor: { mode: 'idle', x: base.x, z: base.z },
      props: [],
    },
    new Date(),
    {
      // Mid-morning, so there is daylight to test in.
      clock: { time: 240, nights: 0 },
      // The first creature meeting stays a surprise (not pre-seen), except
      // once you have been as far as Chawla.
      creatures: { firstDone: name === 'luna3' || name === 'estufa' || name === 'refeitorio' || name === 'sinais', companions: [] },
    },
  );
}
