import type {PlayerController,MoveIntent} from './PlayerController.ts';

/** A finite thrust budget. Only a landing can replenish it. */
export class Jetpack {
  fuel=1;
  firing=false;
  cruise=0;

  step(player:PlayerController,dt:number,pressed:boolean,move?:MoveIntent) {
    const wasFiring=this.firing;
    this.firing=pressed&&this.fuel>0;
    const fast=!!(this.firing&&move?.run&&(move.moveX||move.moveZ));
    if(move){
      move.jetCruise=fast;
      move.jetBrake=!fast&&this.cruise>.004;
    }
    this.cruise+=(Number(fast)-this.cruise)*(1-Math.exp(-dt*9));
    if(this.firing){
      const burn=Math.min(this.fuel*2.5,dt);
      this.fuel=Math.max(0,this.fuel-dt/2.5);
      if(player.grounded)player.shove(0,1.75,0);
      const velocity=player.velocity;
      // Sprint redirects thrust behind the suit. Arrest a fall before levelling out.
      if(fast){
        const target=velocity.y>0?.75:1.25;
        velocity.y+=Math.max(-burn*11,Math.min(burn*17,target-velocity.y));
      }else if(velocity.y<6.4)velocity.y=Math.min(6.4,Math.max(velocity.y,-3)+burn*10);
    }else if(player.grounded&&!pressed){
      this.fuel=Math.min(1,this.fuel+dt/2.8);
    }
    return this.firing&&!wasFiring;
  }
}
