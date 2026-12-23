import { flags } from '../progression/objectives.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import { type StringKey, t } from '../ui/strings.ts';
import type { LooseProps, Prop } from '../world/LooseProps.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import type { GameServices } from './services.ts';

export interface RocketHost extends GameServices {
  readonly player: PlayerController;
  readonly props: LooseProps;
  /** Cadó, once he is out of the capsule. */
  cado(): { x: number; z: number };
}

/**
 * The ARCA-7 pressure bottles (23/12): shoot one and it takes off. No
 * objective, card or reward. It is there because the ship spilled its hold,
 * and because firing the Pulsador should be fun before it is useful. Cadó,
 * who can hear it from inside the capsule, has opinions.
 */
export class RocketTanks {
  private readonly host: RocketHost;
  private launched = 0;
  private lineIn = 0;
  private bump = 0;
  private puff = 0;

  constructor(host: RocketHost) {
    this.host = host;
    host.props.onVent = (prop) => this.onVent(prop);
  }

  private onVent(prop: Prop): void {
    const at = { x: prop.position.x, z: prop.position.z };
    this.host.sound('jet-on', { at });
    this.host.sound('suit-leak', { at });
    this.host.rings.spawn(prop.position.x, prop.position.y, prop.position.z, Math.sin(prop.heading), 0, Math.cos(prop.heading), 2, 0.35, { travel: -4 });
    this.host.addTrauma(0.12);
    this.launched++;
    if (this.lineIn <= 0) this.lineIn = 2.4;
  }

  /** What Cadó says now, or nothing. Each line plays once. */
  private line(): StringKey | undefined {
    const { state, player } = this.host;
    if (!state.hasFlag(flags.signalReceived)) return undefined;
    if (!state.hasFlag(flags.rescued)) return this.launched < 3 ? 'tankHeard' : 'tankAim';
    const c = this.host.cado();
    return Math.hypot(c.x - player.position.x, c.z - player.position.z) < 26 ? 'tankAgain' : undefined;
  }

  fixedUpdate(dt: number): void {
    const { props, player, dust, hud, state } = this.host;
    this.bump = Math.max(0, this.bump - dt);
    this.puff -= dt;
    const blow = this.puff <= 0;
    if (blow) this.puff = 0.035;
    for (const prop of props.props) {
      if (prop.burn <= 0) continue;
      const p = prop.position, v = prop.velocity;
      const back = { x: -Math.sin(prop.heading), z: -Math.cos(prop.heading) };
      if (blow) {
        dust.jet(p.x + back.x * 0.6, p.y, p.z + back.z * 0.6, 3, 6, back.x, -0.25, back.z, 0.35);
        const ground = terrainHeight(p.x, p.z);
        if (p.y - ground < 1.6) dust.burst(p.x + back.x, ground, p.z + back.z, 2, 1.4, 0.3);
      }
      // In the way: it knocks you over and keeps going. No air lost.
      const q = player.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (this.bump <= 0 && d < prop.radius + 0.75 && Math.abs(q.y + 0.9 - p.y) < 1.3 && Math.hypot(v.x, v.z) > 3.5) {
        this.bump = 1.2;
        player.knockback(d > 0.01 ? dx / d : back.x, d > 0.01 ? dz / d : back.z, 4, 1.5);
        this.host.addTrauma(0.3);
        this.host.sound('push-hit', { at: p });
      }
    }
    if (this.lineIn <= 0) return;
    this.lineIn -= dt;
    if (this.lineIn > 0) return;
    if (hud.cardBusy) {
      this.lineIn = 1;
      return;
    }
    const key = this.line();
    if (key && state.setFlag(`said-${key}`)) hud.showFieldLine(t(key), true);
  }
}
