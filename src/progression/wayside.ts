import type { StringKey } from '../ui/strings.ts';
import { wayside } from '../world/regions.ts';

/**
 * Optional discoveries on the emptiest walks. No objective, card or scanner
 * echo points at them: they are found by looking. Pure data and rules.
 */
export type WaysideKind = keyof typeof wayside;
export interface WaysideStop {
  readonly kind: WaysideKind;
  /** Also the saved flag. Never rename. */
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly promptKey: StringKey;
  readonly titleKey: StringKey;
  readonly bodyKey: StringKey;
}

export const stops: readonly WaysideStop[] = [
  { kind: 'lookout', ...wayside.lookout, promptKey: 'lookoutPrompt', titleKey: 'lookoutTitle', bodyKey: 'lookoutBody' },
  { kind: 'hearth', ...wayside.hearth, promptKey: 'hearthPrompt', titleKey: 'hearthTitle', bodyKey: 'hearthBody' },
  { kind: 'capsule', ...wayside.capsule, promptKey: 'capsulePrompt', titleKey: 'capsuleTitle', bodyKey: 'capsuleBody' },
  { kind: 'needle', ...wayside.needle, promptKey: 'needlePrompt', titleKey: 'needleTitle', bodyKey: 'needleBody' },
];
