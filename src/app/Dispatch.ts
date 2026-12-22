import {assign,blocked,pace,limit,capacity,cycle,other,send,staff,type Port,type Site} from '../colony/freight.ts';
import {flightCrew} from '../progression/landing.ts';
import {currentLocale,t} from '../ui/strings.ts';
import type {GameState} from '../core/GameState.ts';

const label=(pt:string,en:string)=>currentLocale==='pt-BR'?pt:en;
const port=(p:Port)=>p==='moon'?label('Lua','Moon'):p==='vesper'?'Véspera':'Nívea';
const product=(p:Site)=>p==='vesper'?label('âmbar','amber'):label('água','water');

/** Shown on site while nobody works there: one key sends a person through the arch. */
export class CrewPick {
  readonly box=document.createElement('div');
  private last='';
  constructor(container:HTMLElement){
    this.box.className='dispatch crew-pick';
    this.box.hidden=true;
    container.append(this.box);
  }
  draw(s:GameState,id:Site){
    const net=s.network;
    const lines=[label('Quem fica em ','Who stays on ')+port(id)+'?',
      ...flightCrew.map((name,i)=>(i+1)+'     '+name+'   ·   '+(net.flight?.passenger===i?label('Em voo','In transit'):label('está em: ','now on: ')+port(net.crew[i]!))),
      label('Chega na hora, pelo portal','Arrives at once, through the gate')];
    const text=lines.join('\n');
    if(text===this.last)return;
    this.last=text;
    this.box.replaceChildren(...lines.map(line=>{
      const row=document.createElement('div');
      row.textContent=line;
      return row;
    }));
  }
}

export class Dispatch {
  readonly box=document.createElement('div');
  private last='';
  private feedback='';
  private until=0;
  open=false;
  constructor(container:HTMLElement){
    this.box.className='dispatch';
    this.box.hidden=true;
    container.append(this.box);
  }
  toggle(){
    this.open=!this.open;
    this.feedback='';
    this.box.hidden=!this.open;
  }
  order(s:GameState,id:Site,seat:number,lunar:boolean,time:number){
    const net=s.network;
    if(net.flight)this.feedback=label('Aguarde o pouso','Wait for landing');
    else if(seat>=0?assign(s,id,seat):send(s,id,lunar)){
      this.feedback='';
      return true;
    }else if(!net[id].stock)this.feedback=label('Sem carga disponível','No stock available');
    else if(!lunar&&!s.hasFlag(other(id)))this.feedback=label('Funde a outra colônia','Establish the other colony');
    else this.feedback=label('Destino sem espaço','Destination full');
    this.until=time+2;
    return false;
  }
  status(s:GameState,id:Site){
    const n=s.network,f=n[id],count=staff(n,id);
    if(blocked(f))return id==='vesper'?label('Extrator superaquecido','Extractor overheated'):label('Bomba congelada','Frozen pump');
    if(f.stock>=capacity)return label('Estoque cheio','Storage full');
    if(!count)return label('Sem equipe','No crew');
    return '+1 '+product(id)+' · '+Math.ceil((cycle-f.work)/(count*pace(s,id)))+' s';
  }
  trip(s:GameState){
    const f=s.network.flight;
    if(!f)return label('Piloto automático pronto','Autopilot ready');
    if(!f.left)return label('Recolha a carga no depósito lunar','Empty the lunar depot');
    const load=f.passenger!==null?flightCrew[f.passenger]:f.units+' '+product(f.from as Site);
    return load+' · '+port(f.from)+' → '+port(f.to)+' · '+Math.ceil(f.left)+' s';
  }
  draw(s:GameState,id:Site,time:number){
    const net=s.network,f=net[id],peer=other(id);
    const lunar=id==='vesper'?label('Aquecer fundição (+ferro)','Heat foundry (+iron)'):label('Irrigar estufa (+alimento)','Water crops (+food)');
    const lines=[
      'LUNA-1    /    '+port(id).toUpperCase()+'     ·     J '+label('Fechar','Close'),
      this.trip(s),
      f.stock+'/'+capacity+' '+product(id)+'    ·    '+this.status(s,id),
      label('Reserva','Reserve')+'   '+f.spares+' '+product(peer)+'    ·    '+label('Ciclos','Cycles')+'   '+f.heat+'/'+limit(f),
      ...flightCrew.map((name,i)=>{
        const p=net.crew[i]!;
        const action=p===id?label('Voltar à Lua','Recall'):label('Enviar','Assign');
        return (i+1)+'     '+name+'   ·   '+(net.flight?.passenger===i?label('Em voo','In transit'):port(p)+'     /     '+action);
      }),
      'Q    '+port(peer)+'   ·   '+(s.hasFlag(peer)?(id==='vesper'?label('Aquecer bomba','Heat pump'):label('Resfriar extrator','Cool extractor')):label('Sem base','No base')),
      'E    '+port('moon')+'   ·   '+lunar,
      t('returnMoon'),
      (time<this.until&&this.feedback)||label('Até 3 por voo  ·  1 reserva por manutenção','Up to 3 per flight  ·  1 reserve per service')
    ];
    const text=lines.join('\n');
    if(text===this.last)return;
    this.last=text;
    this.box.replaceChildren(...lines.map(line=>{
      const row=document.createElement('div');
      row.textContent=line;
      return row;
    }));
  }
  prompt(s:GameState,id:Site){
    const n=s.network;
    const task=blocked(n[id])?(id==='vesper'?label('E · Abra a válvula','E · Open vent'):label('Q · Descongele a bomba','Q · Thaw pump')):
      this.status(s,id)+'   ·   '+n[id].stock+'/'+capacity+' '+product(id);
    return 'J · '+label('Rotas','Routes')+'     /     '+task;
  }
}

