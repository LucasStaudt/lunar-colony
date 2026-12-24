import { reserve } from '../world/ArcaSpur.ts';
import { upgrades, upgradeOf } from '../colony/upgrades.ts';
import { buildingIds } from '../colony/buildingDefinitions.ts';
import type { GameState } from '../core/GameState.ts';
import type { StringKey } from '../ui/strings.ts';
import { worldData } from '../world/worldData.ts';
import { planets } from './afterglow.ts';
import { basaltSites, gardens, glassSites, probes, rain, rainClean, tree, trials, tubes, watcher } from './archive.ts';
import { chambers } from './chambers.ts';
import { hollow } from './hollow.ts';
import { terminals } from './landing.ts';
import { flags } from './objectives.ts';
import { stops } from './wayside.ts';

/**
 * Achievements: what there is to do on the Moon, and how much of it is done.
 * Everything is read from the state (story flags and the `feat-*` ones below),
 * so an old save gets the ones it already earned. Pure: tested in
 * tests/achievements.test.ts.
 *
 * The ids are for ever: they are saved (`ach-<id>`) and are the names a store
 * (Steam, for one) will know them by.
 */
export type AchievementGroup = 'story' | 'explore' | 'base' | 'creatures' | 'feats';
export const achievementGroups: readonly AchievementGroup[] = ['story', 'explore', 'base', 'creatures', 'feats'];

/** Deeds no story flag remembers. Numbered ones are counted up to their goal. */
export const feats = { friend: 'feat-friend', defeat: 'feat-defeat', flight: 'feat-rover-flight', meteor: 'feat-meteor', fetched: 'feat-fetched' } as const;

/** One more of a counted deed (`feat-defeat-7`), up to `goal`. */
export function recordFeat(state: GameState, feat: string, goal: number): void {
  for (let i = 1; i <= goal; i++) if (state.setFlag(`${feat}-${i}`)) return;
}

export interface Achievement {
  readonly id: string;
  readonly group: AchievementGroup;
  readonly titleKey: StringKey;
  readonly detailKey: StringKey;
  /** Name and goal stay covered until it is earned. */
  readonly secret?: boolean;
  /** Everything that has to be true; its length is the goal shown on screen. */
  readonly needs: readonly (string | ((s: GameState) => boolean))[];
}

const counted = (feat: string, goal: number): string[] => Array.from({ length: goal }, (_, i) => `${feat}-${i + 1}`);
const ids = (list: readonly { readonly id: string }[]): string[] => list.map((p) => p.id);

export const achievements: readonly Achievement[] = [
  { id: 'reach-base', group: 'story', titleKey: 'achBase', detailKey: 'achBaseGoal', needs: [flags.reachedBase] },
  { id: 'pulsador', group: 'story', titleKey: 'achPulsador', detailKey: 'achPulsadorGoal', needs: [flags.hasPulsador] },
  { id: 'cado-home', group: 'story', titleKey: 'achCado', detailKey: 'achCadoGoal', needs: [flags.survivorHome] },
  { id: 'pass-open', group: 'story', titleKey: 'achPass', detailKey: 'achPassGoal', needs: [flags.passOpened] },
  { id: 'crew-home', group: 'story', titleKey: 'achCrew', detailKey: 'achCrewGoal', needs: [flags.crewHome] },
  { id: 'anne-home', group: 'story', titleKey: 'achAnne', detailKey: 'achAnneGoal', needs: [flags.AnneHome] },
  { id: 'first-harvest', group: 'story', titleKey: 'achHarvest', detailKey: 'achHarvestGoal', needs: [flags.firstHarvest] },
  { id: 'first-breakfast', group: 'story', titleKey: 'achBreakfast', detailKey: 'achBreakfastGoal', needs: [flags.firstBreakfast] },
  { id: 'under-roots', group: 'story', titleKey: 'achRoots', detailKey: 'achRootsGoal', needs: [hollow.lift.flag] },
  { id: 'luna1-landed', group: 'story', titleKey: 'achLanding', detailKey: 'achLandingGoal', needs: [terminals.tower.id] },
  { id: 'last-rain', group: 'story', titleKey: 'achRain', detailKey: 'achRainGoal', secret: true, needs: [rain.id] },
  { id: 'the-tree', group: 'story', titleKey: 'achTree', detailKey: 'achTreeGoal', secret: true, needs: [tree.id] },

  { id: 'rover', group: 'explore', titleKey: 'achRover', detailKey: 'achRoverGoal', needs: [flags.roverRepaired] },
  { id: 'all-finds', group: 'explore', titleKey: 'achFinds', detailKey: 'achFindsGoal', needs: worldData.finds.map((f) => f.flag) },
  { id: 'all-stops', group: 'explore', titleKey: 'achStops', detailKey: 'achStopsGoal', needs: ids(stops) },
  { id: 'crag-top', group: 'explore', titleKey: 'achCrag', detailKey: 'achCragGoal', needs: [reserve.id] },
  { id: 'far-lands', group: 'explore', titleKey: 'achFar', detailKey: 'achFarGoal', needs: ids([...glassSites, ...basaltSites]) },
  { id: 'probes', group: 'explore', titleKey: 'achProbes', detailKey: 'achProbesGoal', needs: ids([...probes, ...tubes]) },
  { id: 'chambers', group: 'explore', titleKey: 'achChambers', detailKey: 'achChambersGoal', needs: ids(chambers) },
  { id: 'two-worlds', group: 'explore', titleKey: 'achWorlds', detailKey: 'achWorldsGoal', needs: ids(planets) },

  { id: 'four-buildings', group: 'base', titleKey: 'achBuild', detailKey: 'achBuildGoal', needs: buildingIds.map((id) => (s: GameState) => s.colony.has(id)) },
  { id: 'iron-base', group: 'base', titleKey: 'achIron', detailKey: 'achIronGoal', needs: buildingIds.filter((id) => id in upgrades).map(upgradeOf) },
  { id: 'big-tank', group: 'base', titleKey: 'achTank', detailKey: 'achTankGoal', needs: [flags.suitTankUpgraded] },
  { id: 'three-gardens', group: 'base', titleKey: 'achGardens', detailKey: 'achGardensGoal', needs: ids(gardens) },

  { id: 'first-friend', group: 'creatures', titleKey: 'achFriend', detailKey: 'achFriendGoal', needs: counted(feats.friend, 1) },
  { id: 'five-friends', group: 'creatures', titleKey: 'achFriends', detailKey: 'achFriendsGoal', needs: counted(feats.friend, 5) },
  { id: 'twenty-down', group: 'creatures', titleKey: 'achHunter', detailKey: 'achHunterGoal', needs: counted(feats.defeat, 20) },
  { id: 'both-trials', group: 'creatures', titleKey: 'achTrials', detailKey: 'achTrialsGoal', needs: ids(trials) },
  { id: 'the-devourer', group: 'creatures', titleKey: 'achBoss', detailKey: 'achBossGoal', secret: true, needs: [watcher.id] },

  { id: 'rover-flight', group: 'feats', titleKey: 'achFlight', detailKey: 'achFlightGoal', needs: [feats.flight] },
  { id: 'meteor-kiss', group: 'feats', titleKey: 'achMeteor', detailKey: 'achMeteorGoal', needs: [feats.meteor] },
  { id: 'rain-clean', group: 'feats', titleKey: 'achRainClean', detailKey: 'achRainCleanGoal', secret: true, needs: [rainClean] },
  { id: 'fetched', group: 'feats', titleKey: 'achFetched', detailKey: 'achFetchedGoal', secret: true, needs: [feats.fetched] },
  { id: 'annes-mug', group: 'feats', titleKey: 'achMug', detailKey: 'achMugGoal', secret: true, needs: ['arca-cup'] },
];

/** Every other one: the platinum. */
export const platinum = { id: 'platinum', titleKey: 'achPlatinum', detailKey: 'achPlatinumGoal' } as const;

export const achievementFlag = (id: string): string => `ach-${id}`;

export function progress(state: GameState, a: Achievement): { have: number; need: number } {
  return { have: a.needs.filter((n) => (typeof n === 'string' ? state.hasFlag(n) : n(state))).length, need: a.needs.length };
}

export const earned = (state: GameState, a: Achievement): boolean => {
  // Once earned it stays, whatever happens to the things it asked for.
  if (state.hasFlag(achievementFlag(a.id))) return true;
  const { have, need } = progress(state, a);
  return have === need;
};

/** Marks what has just been earned (the platinum last) and returns it, for the notices. */
export function claim(state: GameState): (Achievement | typeof platinum)[] {
  const fresh: (Achievement | typeof platinum)[] = achievements.filter((a) => earned(state, a) && state.setFlag(achievementFlag(a.id)));
  if (achievements.every((a) => state.hasFlag(achievementFlag(a.id))) && state.setFlag(achievementFlag(platinum.id))) fresh.push(platinum);
  return fresh;
}
