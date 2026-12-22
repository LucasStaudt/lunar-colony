import { type PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { PlayerModel } from '../player/PlayerModel.ts';
import type { PodLayout } from '../world/podLayout.ts';
import { EARTH_DIRECTION } from '../rendering/BrokenEarth.ts';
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
    const a = this.time = skip ? 7.8 : prev + dt;
    const fx = Math.sin(pod.facing), fz = Math.cos(pod.facing);
    const out = smoothstep(.34, 1.32, a);
    const stand = smoothstep(1.22, 2.19, a);
    const grip = smoothstep(.64, 1.19, a) * (1 - smoothstep(1.85, 2.36, a));
    const point = smoothstep(2, 2.92, a) * (1 - smoothstep(6.93, 7.8, a));
    const recoil = smoothstep(2.47,2.8,a)*(1-smoothstep(2.89,3.7,a));
    const reach = smoothstep(2.68,3.42,a)*(1-smoothstep(4.35,5.26,a));
    const earthYaw = Math.atan2(EARTH_DIRECTION.x,EARTH_DIRECTION.z);
    const blend = smoothstep(0, .69, a) * (1 - smoothstep(7.08, 7.8, a));
    const x = pod.hatchX, z = pod.hatchZ, y = terrainHeight(x,z);

    cado.root.visible = a >= .38;
    cado.root.position.set(x-fx*.84*(1-out), y, z-fz*.84*(1-out));
    cado.root.rotation.y = lerpAngle(pod.facing,earthYaw,point);
    cado.root.position.addScaledVector(EARTH_DIRECTION,-.16*recoil);
    cado.rescuePose(true, 1-stand+.16*recoil, grip, .82*reach);
    cado.lookUp(-.85*point+.37*smoothstep(5.3,6.86,a)*point);
    const p = player.root.position;
    const side = .51*point;
    const separation = 1.17 + grip*(.07 + .1*(1-stand));
    const px = x + fx*separation - fz*side, pz = z + fz*separation + fx*side;
    p.x += (px-p.x)*blend;
    p.z += (pz-p.z)*blend;
    p.y += (terrainHeight(px,pz)-p.y)*blend;
    player.root.rotation.y = lerpAngle(player.root.rotation.y, lerpAngle(pod.facing+Math.PI,earthYaw,smoothstep(2.7,3.68,a)), blend);
    player.rescuePose(false, .26*grip, grip, 0, 1-stand);

    player.lookUp(-.82*smoothstep(2.7,3.68,a)*point);
    // A profile shot keeps the helping hands and the opening hatch in frame.
    const distance = 3.6 - .6*out + .82*stand;
    const cx = x + fz*distance + fx*(1.7-1.58*point);
    const cz = z - fx*distance + fz*(1.7-1.58*point);
    camera.position.set(cx, Math.max(terrainHeight(cx,cz)+.95, y+1.38+.4*stand), cz);
    camera.lookAt(x+fx*.53, y+.78+.3*stand, z+fz*.53);
    // Cut behind their shoulders. The Earth is the same sky object as in gameplay.
    if(a>=3.04){
      const push=smoothstep(3.04,6.95,a);
      const eye=1.18+.16*push;
      camera.position.set(x-1.74+.19*push,y+eye,z-3.38+.48*push);
      camera.lookAt(camera.position.x+EARTH_DIRECTION.x,camera.position.y+.19+.048*push,
        camera.position.z+EARTH_DIRECTION.z);
    }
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
      at(2.59,'suit-rub');
      if(prev<2.85 && a>=2.85)stage.speak('cadoShock');
      if(prev<5.02 && a>=5.02)stage.speak('cadoPoint');
    }
    const line=a<2.85?'':a<4.68?t('cadoShock'):a<5.02?'':t('cadoPoint');
    this.caption.textContent=(line?line+'   ·   ':'')+t('skipPort');
    return a>=7.8;
  }

  dispose() { this.caption.remove(); }
}
