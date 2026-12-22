/**
 * Optional content kept out of the alpha (22/12/2026). Nothing was deleted:
 * switch one to `true` to bring it back. Rewards already earned in a save stay.
 */
export const scope: Readonly<Record<'wayside' | 'contracts' | 'cuttings', boolean>> = {
  /** Chairs, heater, buried box and seismograph between regions. */
  wayside: false,
  /** Hunt and harvest jobs in the route list. */
  contracts: false,
  /** Three tree cuttings to plant far from Collins. */
  cuttings: false,
};
