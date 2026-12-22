import { type PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { PlayerModel } from '../player/PlayerModel.ts';
import type { PodLayout } from '../world/podLayout.ts';
import { terrainHeight } from '../world/terrainHeight.ts';
import { lerpAngle, smoothstep } from '../utils/math.ts';
import { t } from '../ui/strings.ts';
import type { SoundCue } from '../audio/sounds.ts';
import type { StringKey } from '../ui/strings.ts';

interface Stage {
  sound(cue: SoundCue): void;
  speak(key: StringKey, delay?: number): void;
  score(name: 'rescue', time?: number): void;
}

/** The hatch faces Collins. Stage the actors along that axis, leaving physics and saves untouched. */
export class CadoRescue {
  private time = 0;
  private readonly start = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly caption = document.createElement('div');

  constructor(container: HTMLElement, camera: PerspectiveCamera) {
    this.start.copy(camera.position);
    this.rotation.copy(camera.quaternion);
    this.caption.className = 'landing-caption';
    container.append(this.caption);
  }

  frame(dt: number, skip: boolean, pod: PodLayout, camera: PerspectiveCamera,
        cado: PlayerModel, player: PlayerModel, stage: Stage): boolean {
    const prev = this.time;
    const a = this.time = skip ? 4.65 : prev + dt;
    const fx = Math.sin(pod.facing), fz = Math.cos(pod.facing);
    const out = smoothstep(.34, 1.32, a);
    const stand = smoothstep(1.22, 2.19, a);
    const grip = smoothstep(.64, 1.19, a) * (1 - smoothstep(1.85, 2.36, a));
    const point = smoothstep(2.16, 2.85, a) * (1 - smoothstep(3.88, 4.58, a));
    const blend = smoothstep(0, .69, a) * (1 - smoothstep(3.95, 4.65, a));
    const x = pod.hatchX, z = pod.hatchZ, y = terrainHeight(x,z);

    cado.root.visible = a >= .38;
    cado.root.position.set(x-fx*.84*(1-out), y, z-fz*.84*(1-out));
    cado.root.rotation.y = pod.facing;
    cado.rescuePose(true, 1-stand, grip, 0);
    cado.lookUp(-1.2*point);
    const p = player.root.position;
    const side = .51*point;
    const separation = 1.17 + grip*(.07 + .1*(1-stand));
    const px = x + fx*separation - fz*side, pz = z + fz*separation + fx*side;
    p.x += (px-p.x)*blend;
    p.z += (pz-p.z)*blend;
    p.y += (terrainHeight(px,pz)-p.y)*blend;
    player.root.rotation.y = lerpAngle(player.root.rotation.y, pod.facing + Math.PI - point*1.68, blend);
    player.rescuePose(false, .26*grip, grip, 0, 1-stand);

    // A profile shot keeps the helping hands and the opening hatch in frame.
    const distance = 3.6 - .6*out + .82*stand;
    const cx = x + fz*distance + fx*(1.7-1.58*point);
    const cz = z - fx*distance + fz*(1.7-1.58*point);
    camera.position.set(cx, Math.max(terrainHeight(cx,cz)+.95, y+1.38+.4*stand), cz);
    camera.lookAt(x+fx*.53, y+.78+.3*stand, z+fz*.53);
    camera.quaternion.slerp(this.rotation, 1-blend);
    camera.position.lerp(this.start, 1-blend);
    camera.updateMatrixWorld();
    if (!skip) {
      const at = (time: number, cue: SoundCue): void => { if (prev < time && a >= time) stage.sound(cue); };
      stage.score('rescue', a);
      at(.36, 'suit-rub');   // he comes through the hatch
      at(.95, 'grab');       // hand meets hand
      at(1.25, 'land');
      at(1.72, 'suit-rub');  // up on his feet
      at(2.24, 'air-refill');
      if (prev < 2.75 && a >= 2.75) stage.speak('cadoPoint');
    }
    this.caption.textContent = (a < 2.75 ? '' : t('cadoPoint')+'   ·   ')+t('skipPort');
    return a >= 4.65;
  }

  dispose() { this.caption.remove(); }
}
