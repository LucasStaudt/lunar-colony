import {Group,Mesh,MeshBasicMaterial,TorusGeometry} from 'three';
import type {CompanionJobsHost} from './CompanionJobs.ts';
import type {DigPile} from './roles.ts';
import type {DayClock} from '../world/dayCycle.ts';
import {dayCycleConfig} from '../world/dayCycle.ts';
import {terrainHeight} from '../world/terrainHeight.ts';
import {worldData} from '../world/worldData.ts';
import {basaltSites} from '../progression/archive.ts';
import {flags} from '../progression/objectives.ts';
import {SaltadorModel} from './SaltadorModel.ts';
import {t} from '../ui/strings.ts';

type Point={x:number;z:number};
const depot={x:-4,z:14};
const east={x:worldData.base.x+2.3,z:worldData.base.z+5.5};
const limit=(amount:number)=>Math.min(2,Math.floor(amount*.3));

// One skittish scavenger. It never joins the pool of aggressive wild creatures.
export class NightWatch {
  private target=depot;
  private stash?:{scrap:number};
  private age=0;
  private flight=-1;
  private from=0;
  private radius=0;
  private readonly root=new Group();
  private model?:SaltadorModel;
  private marker=new Mesh(new TorusGeometry(.63,.035,5,26),new MeshBasicMaterial({color:0xff9243}));
  private host:CompanionJobsHost;
  constructor(host:CompanionJobsHost){
    this.host=host;
    this.marker.rotation.x=-Math.PI/2;
    this.root.add(this.marker);
    host.scene.add(this.root);
    this.cancel();
  }
  cancel(){
    this.root.visible=false;
    this.stash=undefined;
    this.flight=-1;
  }
  private position(r:number){
    return this.target===east?{x:east.x+r,z:east.z+r*.07}:{x:depot.x-r*.13,z:depot.z-r};
  }
  private flee(){
    this.from=this.radius;
    this.flight=0;
    this.marker.visible=false;
    this.host.sound('creature-chirp',{at:this.root.position});
  }
  push(origin:Point,ax:number,az:number,range:number,cos:number){
    if(!this.stash||this.flight>=0||this.age<0)return false;
    const dx=this.root.position.x-origin.x,dz=this.root.position.z-origin.z;
    const d=Math.hypot(dx,dz);
    if(d>range||dx*ax+dz*az<cos*d)return false;
    this.flee();
    this.host.hud.showToast(t('raidSafe'));
    return true;
  }
  tick(dt:number,clock:DayClock,player:Point,pile:DigPile){
    const {state,hud}=this.host;
    const elapsed=clock.time-dayCycleConfig.day;
    if(elapsed<0||clock.nights%2!==1){this.cancel();return;}
    if(!this.stash){
      if(elapsed<20||elapsed>dayCycleConfig.night-42||Math.hypot(player.x-6,player.z-13)>28)return;
      if(!state.hasFlag(flags.pulsadorUpgraded)||!state.hasFlag(flags.saltadorSeen))return;
      const flag='watch-night-'+clock.nights;
      if(state.hasFlag(flag))return;
      this.target=limit(pile.scrap)?east:depot;
      const stock=this.target===east?pile:state.stores;
      if(!limit(stock.scrap))return;
      state.setFlag(flag);
      this.stash=stock;
      const lookout=this.host.companions().find(c=>c.mode==='resident'&&c.role==='lookout');
      this.age=lookout?-20:basaltSites.every(p=>state.hasFlag(p.id))?-12:-5;
      this.radius=16;
      const p=this.position(this.radius);
      if(lookout){
        lookout.welcome();
        this.host.sound('wing-call',{at:lookout.position});
        this.host.markThreat(p,player,20000);
      }else this.host.sound('warning');
      hud.showTransmission(lookout?lookout.name:t('watchRadio'),t(this.target===east?'raidPile':'raidDepot',{n:-this.age}),4600);
      return;
    }
    this.age+=dt;
    if(this.age<0)return;
    if(!this.model){
      this.model=new SaltadorModel();
      this.root.add(this.model.root);
    }
    if(!this.root.visible){
      this.root.visible=true;
      this.marker.visible=true;
      this.host.sound('emerge',{at:this.position(16)});
      this.host.markThreat(this.position(16),player,8200);
    }
    const fleeing=this.flight>=0;
    if(fleeing){
      this.flight+=dt;
      if(this.flight>1.6){this.cancel();return;}
      this.radius=this.from+this.flight*7;
    }else this.radius=Math.max(.95,16-this.age*1.6);
    const p=this.position(this.radius);
    const hop=(this.age*(fleeing?2.7:1.45))%1;
    this.root.position.set(p.x,terrainHeight(p.x,p.z)+.06,p.z);
    this.model.root.position.y=Math.sin(hop*Math.PI)*(fleeing?1.4:.64);
    this.model.root.rotation.y=Math.atan2(this.target.x-p.x,this.target.z-p.z)+(fleeing?Math.PI:0);
    this.model.pose(hop,this.age,dt);
    this.marker.scale.setScalar(1+.15*Math.sin(this.age*8));
    if(fleeing)return;
    if(this.radius<6){
      const guard=this.host.companions().find(c=>c.role==='guard'&&c.mode==='resident');
      if(guard){
        guard.welcome();
        const g=guard.position;
        this.host.rings.spawn(g.x,g.y+.25,g.z,0,1,0,Math.hypot(g.x-p.x,g.z-p.z),.54,{color:0x6affec});
        this.host.sound('push',{at:g});
        this.flee();
        hud.showToast(t('raidGuard',{name:guard.name}));
        return;
      }
    }
    if(this.radius<=1){
      const n=limit(this.stash.scrap);
      this.stash.scrap-=n;
      this.flee();
      hud.showToast(n?t('raidLoss',{n}):t('raidSafe'),n?'warning':undefined);
    }
  }
}
