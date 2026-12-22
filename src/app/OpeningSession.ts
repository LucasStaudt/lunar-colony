import type {GameState} from '../core/GameState.ts';
import {supports} from '../progression/komarov.ts';
import {currentObjective, flags} from '../progression/objectives.ts';
import {t} from '../ui/strings.ts';
import {worldData} from '../world/worldData.ts';

const milestones = [
  [flags.reachedBase,'Chegou a Collins'], [flags.reachedWreck,'Chegou à ARCA-7'],
  [flags.signalReceived,'Recebeu o sinal pelo relé'], [flags.hasPulsador,'Pegou o Pulsador'],
  [flags.saltadorSeen,'Primeiro contato com os Saltadores'], ['arca-thief-home','O ladrão chegou à toca'],
  ['arca-cup','Pegou a caneca de Anne'], ['arca-reserve','Pegou a reserva de ar'],
  ['paw-sos','Recebeu o SOS'], ['field-paw','Soltou o Saltador'],
  ['tic3-tape','Captou a gravação da TIC-3'], ['field-bud','Colheu o néctar'],
  [flags.rescued,'Resgatou Cadó'], [flags.survivorHome,'Voltou com Cadó'],
  [flags.pulsadorUpgraded,'Melhorou o Pulsador'], [supports[0],'Soltou o apoio oeste'],
  [supports[1],'Soltou o apoio leste'], [flags.passOpened,'Abriu Komarov'],
] as const;

const clock=(seconds:number)=>[Math.floor(seconds/60),Math.floor(seconds%60)]
  .map(v=>String(v).padStart(2,'0')).join(':');

/** Only in the observation preview. No save, recording, network or continuous route history. */
export class OpeningSession {
  private seconds=0;
  private atFifteen='';
  private last='';
  private rockTime=0;
  private attempts=0;
  private jumps=0;
  private readonly events=new Map<string,string>();
  private readonly pending=new Map<string,string>(milestones);

  constructor(){
    window.addEventListener('keydown',this.download);
  }
  dispose(){window.removeEventListener('keydown',this.download);}

  private mark(label:string){
    if(!this.events.has(label))this.events.set(label,clock(this.seconds));
  }
  pulseJump(){
    this.jumps++;
    this.mark('Primeiro pulso-salto');
  }
  push(x:number,z:number,state:GameState){
    this.mark('Primeiro disparo do Pulsador');
    if(this.nearRocks(x,z) && !state.hasFlag(flags.passOpened))this.attempts++;
  }
  private nearRocks(x:number,z:number){
    const p=worldData.pass;
    return Math.hypot(x-p.dirX*p.slideAt,z-p.dirZ*p.slideAt)<16;
  }
  update(dt:number,state:GameState,x:number,z:number,night:boolean){
    const before=this.seconds;
    this.seconds+=dt;
    if(!state.hasFlag(flags.passOpened) && this.nearRocks(x,z)){
      this.mark('Entrou no raio de 16 m do bloqueio');
      this.rockTime+=dt;
    }
    for(const [key,label] of this.pending){
      if(state.hasFlag(key)){
        this.mark(label);
        this.pending.delete(key);
      }
    }
    if(Math.hypot(x+6,z+35)<4)this.mark('Passou a menos de 4 m da toca');
    if(Math.hypot(x-worldData.base.x,z-worldData.base.z)<10){
      this.mark(night?'Perto de Collins à noite':'Perto de Collins de dia');
    }
    // Snapshot only. Proximity does not imply that a player saw a clue.
    const crossed=before<900 && this.seconds>=900;
    if(crossed || !this.last || Math.floor(before)!==Math.floor(this.seconds)){
      this.last=[t(currentObjective(state).titleKey),night?'noite':'dia',
        'X '+Math.round(x)+' / Z '+Math.round(z)].join(' · ');
      if(crossed)this.atFifteen=this.last;
    }
  }
  report(){
    return [
      'Moonhold · Gagarin · Sessão de observação 01',
      'Tempo jogável aproximado desde o controle inicial (sem pausa ou diário) — '+clock(this.seconds),
      'Aos 15 minutos — '+(this.atFifteen || 'ainda não chegou'),
      'Última posição amostrada — '+(this.last || 'sem movimento registrado'),
      'Pulso-saltos — '+this.jumps,
      'Tempo a menos de 16 m do bloqueio fechado — '+clock(this.rockTime),
      'Disparos nessa área antes da abertura — '+this.attempts,
      '', 'Primeiras ocorrências',
      ...Array.from(this.events,([label,when])=>when+'  '+label),
      '', 'Anotações de quem observou',
      'O que tentou descobrir sem seguir o objetivo?',
      'Como voltou a Collins? Reconheceu a antena?',
      'Como explicou o Pulsador? Abriu a passagem sem ajuda?',
      'Em que ponto precisou de ajuda? Com qual comando?',
      'O que queria fazer depois dos 15 minutos?',
    ].join('\n');
  }
  private readonly download=(e:KeyboardEvent)=>{
    if(e.code!=='F8' || e.repeat)return;
    e.preventDefault();
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([this.report()],{type:'text/plain;charset=utf-8'}));
    link.download='Moonhold-Gagarin-'+new Date().toISOString().replace(/[:.]/g,'-')+'.txt';
    link.click();
    window.setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
}
