import type {PlayerController} from '../player/PlayerController.ts';
import type {SoundCue} from './sounds.ts';

// Local coordinates keep step timing independent of moving platforms.
export class Footfalls {
  private distance=0;
  after(actor:PlayerController,wasGrounded:boolean,dt:number,step:'ice-step'|'sand-step'|'vault-step',
        play:(cue:SoundCue,options?:{intensity:number})=>void,jet=false){
    if(!actor.grounded){
      this.distance=0;
      if(wasGrounded&&actor.velocity.y>.8&&!jet)play('takeoff');
    }else if(!wasGrounded&&actor.landingSpeed>.65){
      play('land',{intensity:Math.min(1,actor.landingSpeed/8)});
      play(step,{intensity:.54});
      this.distance=0;
    }else{
      const speed=Math.hypot(actor.velocity.x,actor.velocity.z);
      if(speed<.3)return;
      this.distance+=dt*Math.min(6,speed);
      const stride=speed>4?1.32:.9;
      if(this.distance>=stride){
        this.distance%=stride;
        play(step,{intensity:Math.min(1,.36+speed*.095)});
      }
    }
  }
}
