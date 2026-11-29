import type { JournalEntry } from './journal.ts';
import { flags } from './objectives.ts';

export const findFlags = {
  probe: 'flag-find-probe',
  supply: 'flag-find-supply',
  marker: 'flag-find-marker',
  camp: 'flag-find-camp',
  cache: 'flag-find-cache',
} as const;

/** Every page of the field journal, in the order they read best. */
export const journalEntries: readonly JournalEntry[] = [
  // Logs (things heard or read)
  { id: 'log-relay', tab: 'logs', flag: flags.signalReceived, titleKey: 'transmissionHeader', bodyKey: 'transmissionBody' },
  { id: 'log-bay', tab: 'logs', flag: flags.cargoOpened, titleKey: 'bayHeader', bodyKey: 'bayBody' },
  { id: 'log-ines', tab: 'logs', flag: flags.heardLog, titleKey: 'logHeader', bodyKey: 'logBody' },
  { id: 'log-probe', tab: 'logs', flag: findFlags.probe, titleKey: 'probeLogTitle', bodyKey: 'probeLogBody' },
  { id: 'log-manifest', tab: 'logs', flag: findFlags.supply, titleKey: 'manifestTitle', bodyKey: 'manifestBody' },
  { id: 'log-ines-rescue', tab: 'logs', flag: flags.rescued, titleKey: 'logSallyRescueTitle', bodyKey: 'sallyLineRescue' },
  { id: 'log-ines-crew', tab: 'logs', flag: flags.pulsadorUpgraded, titleKey: 'logSallyCrewTitle', bodyKey: 'sallyLineAfter' },
  { id: 'log-pass', tab: 'logs', flag: flags.passBriefed, titleKey: 'logPassTitle', bodyKey: 'sallyPassBrief' },
  { id: 'log-camp', tab: 'logs', flag: findFlags.camp, titleKey: 'campLogTitle', bodyKey: 'campLogBody' },
  { id: 'log-chawla', tab: 'logs', flag: flags.reachedChawla, titleKey: 'logChawlaTitle', bodyKey: 'yuriIntercom' },
  { id: 'log-luna3', tab: 'logs', flag: flags.luna3Heard, titleKey: 'logLuna3Title', bodyKey: 'yuriLuna3Signal' },
  { id: 'log-mae', tab: 'logs', flag: flags.reachedModule, titleKey: 'logMaeTitle', bodyKey: 'maeIntercom' },
  // Finds (places and things)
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
  { id: 'find-mae', tab: 'finds', flag: flags.maeFree, titleKey: 'maeName', bodyKey: 'maeRescuedDescription' },
  { id: 'find-saltador', tab: 'finds', flag: 'flag-species-saltador', titleKey: 'speciesSaltador', bodyKey: 'speciesSaltadorDescription' },
];
