import type {PlayerController,MoveIntent} from './PlayerController.ts';

const fullBurnSeconds=2.5;
const groundRechargeSeconds=2.8;
const airRechargeSeconds=12.5;

/** The root recovers while the pilot releases thrust, faster on the surface. */
export class Jetpack {
  fuel=1;
  firing=false;
  cruise=0;
  recharging=false;
  /** 1 = the first sprout; the seed ship on Nívea grows it. */
  tank=1;
  /** Divides the recharge time while flying. */
  breath=1;
  // Under strong gravity the root pushes harder, or a fall could never be stopped.
  private readonly lift:number;
  constructor(gravity=1.62){this.lift=10+Math.max(0,gravity-3)*1.8;}

  step(player:PlayerController,dt:number,pressed:boolean,move?:MoveIntent) {
    const wasFiring=this.firing;
    this.firing=pressed && this.fuel>0;
    this.recharging=false;
    const fast=!!(this.firing&&move?.run&&(move.moveX||move.moveZ));
    if(move){
      move.jetCruise=fast;
      move.jetBrake=!fast&&this.cruise>.004;
    }
    this.cruise+=(Number(fast)-this.cruise)*(1-Math.exp(-dt*9));
    if(this.firing){
      const burn=Math.min(this.fuel*fullBurnSeconds*this.tank,dt);
      this.fuel=Math.max(0,this.fuel-dt/(fullBurnSeconds*this.tank));
      if(this.fuel<1e-9)this.fuel=0;
      if(player.grounded)player.shove(0,1.75,0);
      const velocity=player.velocity;
      // Sprint redirects thrust behind the suit. Arrest a fall before levelling out.
      if(fast){
        const target=velocity.y>0?.75:1.25;
        velocity.y+=Math.max(-burn*11,Math.min(burn*17,target-velocity.y));
      }else if(velocity.y<6.4)velocity.y=Math.min(6.4,Math.max(velocity.y,-3)+burn*this.lift);
    }else if(!pressed && this.fuel<1){
      // Holding F on an empty tank must not repeatedly re-ignite the engines.
      const seconds=player.grounded?groundRechargeSeconds:airRechargeSeconds/this.breath;
      this.fuel=Math.min(1,this.fuel+dt/seconds);
      this.recharging=this.fuel<.995;

    }
    return this.firing&&!wasFiring;
  }
}
