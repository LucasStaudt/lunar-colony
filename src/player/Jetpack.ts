import type {PlayerController} from './PlayerController.ts';

/** A finite thrust budget. Only a landing can replenish it. */
export class Jetpack {
  fuel=1;
  firing=false;

  step(player:PlayerController,dt:number,pressed:boolean) {
    const wasFiring=this.firing;
    this.firing=pressed&&this.fuel>0;
    if(this.firing){
      const burn=Math.min(this.fuel*2.5,dt);
      this.fuel=Math.max(0,this.fuel-dt/2.5);
      if(player.grounded)player.shove(0,1.75,0);
      const velocity=player.velocity;
      if(velocity.y<6.4)velocity.y=Math.min(6.4,Math.max(velocity.y,-3)+burn*10);
    }else if(player.grounded&&!pressed){
      this.fuel=Math.min(1,this.fuel+dt/2.8);
    }
    return this.firing&&!wasFiring;
  }
}
