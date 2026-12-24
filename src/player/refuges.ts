import type { StringKey } from '../ui/strings.ts';
import { leonovTank } from '../world/Leonov.ts';
import { worldData } from '../world/worldData.ts';
import { flags } from '../progression/objectives.ts';

export interface Refuge {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly nameKey: StringKey;
  /** Flag that makes it work (none = it always held air). */
  readonly needs?: string;
  /** Draw the standpipe here (the others have their own model). */
  readonly pipe?: true;
}

/**
 * Where the suit fills up outside Collins (23/12). With a short tank these are
 * what a walk is planned around: each one is a place where somebody stayed
 * alive, so there is a reason for the air to be there.
 */
export const refuges: readonly Refuge[] = [
  // The hold of the ARCA-7 still has pressure in its line.
  { x: -11, z: -29, radius: 4, nameKey: 'mapArca', pipe: true },
  // What kept Cado breathing in the capsule.
  { x: 44.2, z: -5.4, radius: 4, nameKey: 'placePod', needs: flags.rescued, pipe: true },
  { ...worldData.chawla, radius: 7, nameKey: 'placeChawla', needs: flags.chawlaPowered },
  { ...leonovTank, radius: 3, nameKey: 'placeLeonov' },
];
