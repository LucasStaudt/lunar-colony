import {chambers} from './chambers.ts';
import {scope} from './scope.ts';
import {niveaSites} from '../world/niveaLand.ts';
import {vesperSites} from '../world/vesperLand.ts';
import {stops} from './wayside.ts';
import type { JournalEntry } from './journal.ts';
import { flags, glyphs } from './objectives.ts';

// Optional stops between environments: nothing points at them.
const sideStops = (scope.wayside ? stops : []).map(s => ({ id: s.id, tab: 'finds' as const, flag: s.id, titleKey: s.titleKey, bodyKey: s.bodyKey }));

export const findFlags = {
  probe: 'flag-find-probe',
  supply: 'flag-find-supply',
  marker: 'flag-find-marker',
  camp: 'flag-find-camp',
  cache: 'flag-find-cache',
} as const;

/** Every page of the field journal, in the order they read best. */
export const journalEntries: readonly JournalEntry[] = [
  {id:'log-vesper',tab:'finds',flag:'vesper',titleKey:'vesperColony',bodyKey:'vesperLog'},
  {id:'log-nivea',tab:'finds',flag:'nivea',titleKey:'niveaColony',bodyKey:'niveaLog'},
  ...[...vesperSites,...niveaSites].map(p=>({id:p.id,tab:'finds' as const,flag:p.id,titleKey:p.key,bodyKey:p.log})),
  ...chambers.map(site=>({id:site.id,tab:'finds' as const,flag:site.id,titleKey:site.key,bodyKey:site.detail})),
  // Logs (things heard or read)
  ...relics.map(p=>({id:p.id,tab:'finds' as const,flag:p.id,titleKey:p.key,bodyKey:p.log})),
  { id: 'log-gagarin', tab: 'logs', flag: flags.reachedBase, titleKey: 'briefTitle', bodyKey: 'briefBody' },
  { id: 'log-sky', tab: 'logs', flag: flags.rescued, titleKey: 'sallyName', bodyKey: 'firstSky' },
  { id: 'log-cup', tab: 'logs', flag: 'arca-cup', titleKey: 'cupPrompt', bodyKey: 'cupMemory' },
  { id: 'log-collins', tab: 'logs', flag: flags.reachedBase, titleKey: 'baseRadioHeader', bodyKey: 'baseRadioBody' },
  { id: 'log-relay', tab: 'logs', flag: flags.signalReceived, titleKey: 'transmissionHeader', bodyKey: 'transmissionBody' },
  { id: 'log-bay', tab: 'logs', flag: flags.cargoOpened, titleKey: 'bayHeader', bodyKey: 'bayBody' },
  { id: 'log-ines', tab: 'logs', flag: flags.heardLog, titleKey: 'logHeader', bodyKey: 'logBody' },
  { id: 'log-probe', tab: 'logs', flag: findFlags.probe, titleKey: 'probeLogTitle', bodyKey: 'probeLogBody' },
  { id: 'log-manifest', tab: 'logs', flag: findFlags.supply, titleKey: 'manifestTitle', bodyKey: 'manifestBody' },
  { id: 'log-ines-rescue', tab: 'logs', flag: flags.rescued, titleKey: 'logSallyRescueTitle', bodyKey: 'sallyLineRescue' },
  { id: 'log-ines-crew', tab: 'logs', flag: flags.pulsadorUpgraded, titleKey: 'logSallyCrewTitle', bodyKey: 'sallyLineAfter' },
  { id: 'log-coil', tab: 'logs', flag: flags.workshopUnlocked, titleKey: 'coilLogTitle', bodyKey: 'coilLogBody' },
  { id: 'log-pass', tab: 'logs', flag: flags.passBriefed, titleKey: 'logPassTitle', bodyKey: 'sallyPassBrief' },
  { id: 'log-camp', tab: 'logs', flag: findFlags.camp, titleKey: 'campLogTitle', bodyKey: 'campLogBody' },
  { id: 'log-chawla', tab: 'logs', flag: flags.reachedChawla, titleKey: 'logChawlaTitle', bodyKey: 'GugaIntercom' },
  { id: 'log-luna3', tab: 'logs', flag: flags.luna3Heard, titleKey: 'logLuna3Title', bodyKey: 'GugaLuna3Signal' },
  { id: 'log-Anne', tab: 'logs', flag: flags.reachedModule, titleKey: 'logAnneTitle', bodyKey: 'AnneIntercom' },
  { id: 'log-seeds', tab: 'logs', flag: flags.AnneHome, titleKey: 'seedLogTitle', bodyKey: 'seedLogBody' },
  { id:'log-reply', tab:'logs', flag:flags.answered, titleKey:'replyTitle', bodyKey:'replyBody' },
  {id:'log-shifts',tab:'logs',flag:flags.AnneHome,titleKey:'crewLog',bodyKey:'crewBody'},
  { id: 'log-table', tab: 'logs', flag: flags.firstBreakfast, titleKey: 'endName', bodyKey: 'endBody' },
  ...glyphs.map(g => ({ id: g.id, tab: 'logs' as const, flag: g.id, titleKey: g.title, bodyKey: g.body })),
  {id:'log-trace',tab:'logs',flag:garden.traced,titleKey:'traceTitle',bodyKey:'traceBody'},
  {id:'log-haven',tab:'logs',flag:garden.open,titleKey:'havenTitle',bodyKey:'havenBody'},
  ...([['henrique','henriqueTitle','henriqueBody'],['shoal','sporeTitle','sporeBody'],['gabriel','gabrielTitle','gabrielBody'],['keeper','keeperTitle','keeperBody']] as const)
    .map(([site,titleKey,bodyKey])=>({id:'log-'+site,tab:'logs' as const,flag:hollow[site].flag,titleKey,bodyKey})),
  {id:'log-lift',tab:'logs',flag:hollow.lift.flag,titleKey:'belowDone',bodyKey:'belowReward'},
  {id:'log-luna2',tab:'logs',flag:orbitSites.recorder.id,titleKey:'wreckLog',bodyKey:'wreckBody'},
  {id:'log-luna1',tab:'logs',flag:orbitSites.dish.id,titleKey:'orbitDone',bodyKey:'orbitField'},
  {id:'log-recycler',tab:'logs',flag:orbitSites.cargo.id,titleKey:'airGift',bodyKey:'airGiftBody'},
  {id:'log-power',tab:'logs',flag:terminals.battery.id,titleKey:'gridOnline',bodyKey:'gridBody'},
  {id:'log-homes',tab:'logs',flag:lots.port.id,titleKey:'mapHomes',bodyKey:'airHomes'},
  {id:'log-welcome',tab:'logs',flag:terminals.tower.id,titleKey:'welcomeTitle',bodyKey:'welcomeStory'},
  ...memories.map(m=>({id:'log-'+m.id,tab:'logs' as const,flag:m.id,titleKey:m.question,bodyKey:m.first,continued:m.second})),
  {id:'log-orla',tab:'logs',flag:contact.id,titleKey:'orlaGear',bodyKey:'orlaManual'},
  {id:'log-poles',tab:'logs',flag:'polar-song',titleKey:'southTitle',bodyKey:'polarLog'},
  {id:'log-filter',tab:'logs',flag:'iri-air',titleKey:'iriReward',bodyKey:'iriEnd'},
  {id:'log-east-air',tab:'logs',flag:'rim-wings',titleKey:'wingName',bodyKey:'eastAir'},
  {id:'log-west-air',tab:'logs',flag:'rim-spines',titleKey:'spineName',bodyKey:'westAir'},
  {id:'log-iri',tab:'logs',flag:'nari-boss',titleKey:'iriTitle',bodyKey:'iriLog'},
  {id:'log-archive',tab:'logs',flag:'archive-core',titleKey:'echoTitle',bodyKey:'echoLog'},
  {id:'log-rain',tab:'logs',flag:'last-rain',titleKey:'rainTitle',bodyKey:'rainLog'},
  {id:'log-home',tab:'logs',flag:'archive-tree',titleKey:'afterTitle',bodyKey:'homeLog'},
  // Finds (places and things)
  ...sideStops,
  { id: 'find-arca7', tab: 'finds', flag: flags.reachedWreck, titleKey: 'arca7Name', bodyKey: 'arca7Description' },
  { id: 'find-pulsador', tab: 'finds', flag: flags.hasPulsador, titleKey: 'pulsadorName', bodyKey: 'pulsadorDescription' },
  { id: 'find-probe', tab: 'finds', flag: findFlags.probe, titleKey: 'probeName', bodyKey: 'probeDescription' },
  { id: 'find-supply', tab: 'finds', flag: findFlags.supply, titleKey: 'supplyName', bodyKey: 'supplyDescription' },
  { id: 'find-marker', tab: 'finds', flag: findFlags.marker, titleKey: 'markerName', bodyKey: 'markerDescription' },
  { id: 'find-pass', tab: 'finds', flag: flags.passOpened, titleKey: 'passName', bodyKey: 'passDescription' },
  { id: 'find-camp', tab: 'finds', flag: findFlags.camp, titleKey: 'campName', bodyKey: 'campDescription' },
  { id: 'find-cache', tab: 'finds', flag: findFlags.cache, titleKey: 'cacheName', bodyKey: 'cacheDescription' },
  { id: 'find-chawla', tab: 'finds', flag: flags.reachedChawla, titleKey: 'chawlaName', bodyKey: 'chawlaDescription' },
  { id: 'find-crew', tab: 'finds', flag: flags.chawlaPowered, titleKey: 'crewPairName', bodyKey: 'crewRescuedDescription' },
  { id: 'find-luna3', tab: 'finds', flag: flags.reachedModule, titleKey: 'luna3ModuleName', bodyKey: 'luna3ModuleDescription' },
  { id: 'find-Anne', tab: 'finds', flag: flags.AnneFree, titleKey: 'AnneName', bodyKey: 'AnneRescuedDescription' },
  { id: 'find-saltador', tab: 'finds', flag: 'flag-species-saltador', titleKey: 'speciesSaltador', bodyKey: 'speciesSaltadorDescription' },
  { id: 'find-pedrisco', tab: 'finds', flag: 'flag-species-pedrisco', titleKey: 'speciesPedrisco', bodyKey: 'speciesPedriscoDescription' },
];

import { garden } from './garden.ts';

import { hollow } from './hollow.ts';

import {orbitSites} from './orbit.ts';

import {lots,terminals} from './landing.ts';

import {contact,memories} from './archive.ts';

import {relics} from './archive.ts';
