import {Group, Mesh, MeshBasicMaterial, TorusGeometry, Vector3, type Scene} from 'three';
import {SaltadorModel} from '../creatures/SaltadorModel.ts';
import {smoothstep} from '../utils/math.ts';
import type {GameServices} from './services.ts';

const jumpTime=.78;
const lockTime=.36;
const reach=1.42;
const burstDuration=.36;
const burstRadius=4.6;
type Position={x:number;y:number;z:number};
type Harm=(dx:number,dz:number,intensity:number)=>void;

function ring(color:number,radius:number){
  const mesh=new Mesh(new TorusGeometry(radius,.042,5,40),new MeshBasicMaterial({color}));
  mesh.rotation.x=-Math.PI/2;
  mesh.visible=false;
  return mesh;
}

function attacker(group:Group,side:number){
  const animal=new SaltadorModel();
  const target=ring(0xff4840,reach);
  const crack=ring(0xff992f,.68);
  group.add(animal.root,target,crack);
  return {animal,target,crack,side,origin:new Vector3(),landing:new Vector3(),
    bounce:new Vector3(),bounceAt:-1};
}

/** A short counterattack between shell phases. No world AI, loot or respawns. */
export class NestAmbush {
  private readonly root=new Group();
  private readonly pack=[attacker(this.root,-1),attacker(this.root,1)];
  private readonly pulse=ring(0x72ffed,1);
  private elapsed=0;
  private count=0;
  private lastBurst=-1;
  private wounded=false;

  constructor(scene:Scene){
    this.root.add(this.pulse);
    this.root.visible=false;
    scene.add(this.root);
  }

  get active(){return this.root.visible;}
  get call(){
    if(!this.active)return 0;
    return smoothstep(0,.19,this.elapsed)*(1-smoothstep(.51,1.03,this.elapsed));
  }

  clear(){
    this.root.visible=false;
    this.pulse.visible=false;
    for(const a of this.pack){
      a.animal.root.visible=a.crack.visible=a.target.visible=false;
      a.bounceAt=-1;
    }
  }

  start(stage:number,p:Position,host:GameServices){
    this.clear();
    this.elapsed=0;
    this.lastBurst=-1;
    this.wounded=false;
    this.count=stage===2?1:2;
    this.root.visible=true;
    for(let i=0;i<this.count;i++){
      const a=this.pack[i]!;
      // Start across the nest from the player, away from the landing zone.
      const side=this.count===1?(p.x>0?-1:1):a.side;
      a.origin.set(side*4.55,0,-3.1);
      a.crack.position.copy(a.origin).y=.085;
      a.animal.root.rotation.x=0;
      a.animal.root.scale.setScalar(1.28);
    }
    host.sound('emerge');
    host.sound('creature-chirp');
  }

  step(dt:number,p:Position,fire:boolean,host:GameServices,harm:Harm){
    const before=this.elapsed;
    const time=this.elapsed+=dt;
    const fired=fire && time-this.lastBurst>=.64;
    if(fired){
      this.lastBurst=time;
      this.pulse.position.set(p.x,.32,p.z);
      host.sound('push');
    }
    const burst=(time-this.lastBurst)/burstDuration;
    this.pulse.visible=burst<1;
    this.pulse.scale.setScalar(.15+burstRadius*Math.min(1,burst));

    for(let i=0;i<this.count;i++){
      const a=this.pack[i]!;
      const {animal,crack,target,origin,landing}=a;
      const body=animal.root;
      const impact=2.18+i*1.09;
      const lock=impact-jumpTime-lockTime;
      const age=time-impact;
      const jump=Math.max(0,Math.min(1,1+age/jumpTime));
      const rise=smoothstep(.14+i*.21,.63+i*.21,time);
      crack.visible=rise<1;
      crack.scale.setScalar(.4+rise);
      body.visible=rise>0 && age<.75;
      if(!body.visible){target.visible=false;continue;}
      if(before<lock){
        landing.set(p.x,.08,p.z);
        if(time>=lock)host.sound('lunge-warn');
      }
      target.position.copy(landing);
      target.visible=time>=lock && age<0 && a.bounceAt<0;
      body.rotation.y=Math.atan2(landing.x-origin.x,landing.z-origin.z);
      body.position.lerpVectors(origin,landing,jump);
      body.position.y=rise-1+5.4*jump*(1-jump);
      const crouch=smoothstep(lock,impact-jumpTime,time);
      animal.pose(.2*crouch+.6*jump+.2*smoothstep(0,.2,age),time,dt);
      animal.setRage(time<lock?.5:1,time);

      // A timed radial pulse catches a leaping attacker, even off camera.
      const distance=Math.hypot(body.position.x-this.pulse.position.x,body.position.z-this.pulse.position.z);
      if(a.bounceAt<0 && before<impact && jump>0 && this.pulse.visible &&
         distance<=this.pulse.scale.x+.48){
        a.bounceAt=time;
        a.bounce.copy(body.position);
        target.visible=false;
        host.sound('creature-hurt');
      }
      if(a.bounceAt>=0){
        const u=Math.min(1,(time-a.bounceAt)/.65);
        body.position.lerpVectors(a.bounce,origin,u);
        body.position.y+=4*u*(1-u)-smoothstep(.72,1,u);
        body.rotation.x=-u*4;
        body.visible=u<1;
        animal.setRage(0,time);
        continue;
      }
      body.rotation.x=0;
      if(age>=0){
        if(before<impact){
          host.sound('push-hit');
          const dx=p.x-landing.x,dz=p.z-landing.z;
          if(!this.wounded && Math.hypot(dx,dz)<reach && p.y<.82){
            this.wounded=true;
            harm(p.x-origin.x,p.z-origin.z,.78);
          }
        }
        body.position.y-=1.3*smoothstep(.19,.73,age);
      }
    }
    if(time>=2.98+(this.count-1)*1.09)this.clear();
    return fired;
  }
}
