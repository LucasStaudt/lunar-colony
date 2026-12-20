import type {Pad} from './chambers.ts';
import type {PlayerController} from '../player/PlayerController.ts';
import {smoothstep} from '../utils/math.ts';

export const axisRadius=7.5;
export const quarterTurn=Math.PI/2;
const turnDuration=1.35;

export function axisLayout():Pad[] {
  const pads:Pad[]=[];
  for(let face=0;face<3;face++){
    const z=18-face*14;
    const add=(role:Pad['role'],distance:number,radius:number)=>pads.push({
      id:'axis-'+face+'-'+role,role,x:0,z:z-distance,top:0,radius,face
    });
    add('start',0,3.1);
    add('shuttle',7,2.65);
    add(face===2?'exit':'pivot',14,3.1);
  }
  return pads;
}

/** Gravity is -Y in each face's own coordinates. The world and stars never rotate.
 * Contact, input and jump physics all use the same tangent basis as the suit. */
export class AxisTravel {
  face=0;
  angle=0;
  private elapsed=0;
  private turn=0;
  private fromX=0;
  private fromZ=0;
  private readonly contacts=new Set<number>();

  get turning(){return this.turn>0;}
  get charged(){return this.contacts.has(this.face);}
  get complete(){return this.face===2 && this.charged;}
  get checkpoint(){return 3*this.face;}

  land(tile:Pad) {
    if(tile.role!=='shuttle'||this.charged)return false;
    this.contacts.add(this.face);
    return true;
  }

  begin(player:PlayerController) {
    if(!this.charged||this.turning||this.face===2)return;
    this.fromX=player.position.x;
    this.fromZ=player.position.z;
    this.turn=Number.EPSILON;
  }

  /** A quarter-circle transfer around the axis. Centre the boots on the
   * departure ring first, then dock at the next face before restoring input. */
  transfer(dt:number,player:PlayerController,pads:Pad[],solid:Pad[]) {
    this.turn+=dt;
    const t=Math.min(1,this.turn/turnDuration);
    const settle=smoothstep(0,.32,t);
    const arc=smoothstep(.18,1,t);
    this.angle=(this.face+arc)*quarterTurn;
    const p=player.position;
    p.x=this.fromX*(1-settle);
    p.z=this.fromZ+(pads[this.checkpoint+2]!.z-this.fromZ)*settle;
    p.y=.44*Math.sin(arc*Math.PI);
    player.velocity.x=player.velocity.y=player.velocity.z=0;
    player.grounded=t===1;
    if(t<1)return false;
    this.face++;
    this.turn=0;
    solid.splice(0,solid.length,...pads.filter(tile=>tile.face===this.face));
    return true;
  }

  /** Carry only grounded feet by the exact displacement of their support.
   * Lifting off detaches the suit, so waiting for alignment is predictable. */
  move(dt:number,pads:Pad[],player:PlayerController,support:number) {
    this.elapsed+=dt;
    for(let face=0;face<3;face++){
      const i=face*3+1, tile=pads[i]!;
      const phase=this.elapsed*(.73+.1*face);
      const x=face===1?0:Math.sin(phase)*(face===0?2.55:3.15);
      const z=11-face*14+(face===0?0:1.05*Math.sin(phase*1.4));
      if(i===support){
        player.position.x+=x-tile.x;
        player.position.z+=z-tile.z;
      }
      tile.x=x;
      tile.z=z;
    }
  }
}
