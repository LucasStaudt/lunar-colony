/**
 * Button names on screen while a controller is in use (rules only, tested in
 * tests/gamepad.test.ts). The strings are written for the keyboard; this
 * swaps the key names. Single letters are only swapped where they are clearly
 * a key ("E ·", "Use Q", "com E"), never the Portuguese "e" or English "I".
 */
export type PadStyle = 'xbox' | 'playstation';

interface Names {
  readonly a: string;
  readonly b: string;
  readonly x: string;
  readonly y: string;
  readonly lb: string;
  readonly rb: string;
  readonly lt: string;
  readonly rt: string;
  readonly back: string;
  readonly start: string;
}

export const padNames: Record<PadStyle, Names> = {
  xbox: { a: 'Ⓐ', b: 'Ⓑ', x: 'Ⓧ', y: 'Ⓨ', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', back: 'View', start: 'Menu' },
  playstation: { a: '✕', b: '○', x: '□', y: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', back: 'Share', start: 'Options' },
};

/** The controller's name as the browser reports it → which button names to show. */
export function padStyleOf(id: string): PadStyle {
  return /054c|sony|playstation|dualshock|dualsense|wireless controller/i.test(id) && !/xbox|xinput/i.test(id) ? 'playstation' : 'xbox';
}

/** Button label for one keyboard key. */
export function padKey(key: string, style: PadStyle): string {
  const n = padNames[style];
  const map: Record<string, string> = { E: n.x, Q: n.y, C: n.b, R: n.rb, F: n.lt, J: n.back, V: 'D-pad ↑', I: 'D-pad ↓' };
  return map[key] ?? key;
}

const before = /(^|[\s(“"])/.source;
const lead = /(\b(?:com|em|ou|or|in|with|the|use|Use|press|Press|Aperte|aperte|Segure|segure|Hold|hold|Solte|solte|Release|release|Tap|tap|on|via|open|abrir|abra) )/.source;
const separated = new RegExp(`${before}([EQCRFJVI])(?= [·+]| — (?!I\\b))`, 'g');
const named = new RegExp(`${lead}([EQCRFJV])(?![\\p{L}\\p{N}’'-])`, 'gu');
const bracket = /\(([EQCRFJV])\)/g;
/** Letters that are no word in either language: safe anywhere on their own. */
const alone = /(^|[\s(])([QJV])(?=[\s.,;:!?)]|$)/g;
/** "F para subir", "E to install", "C de novo": a letter opening a short command. */
const command = /(^|[·.!] )([ECF])(?= (?:para (?:subir|instalar|capturar|pular)|to (?:fly|install|capture|skip)|de novo|sobre|over|entra|gets|no portal|at the gate|na faixa|in the green|agora ·|now ·))/g;

export function padText(text: string, style: PadStyle, en = false, menu = false): string {
  const n = padNames[style];
  const left = en ? 'Left stick' : 'Analógico esquerdo';
  const right = en ? 'Right stick' : 'Analógico direito';
  let s = text;
  if (menu) {
    return s.replace(/(Espaço ou clique|Space or click)/, n.a).replace(/\b(Clique|Click|Enter|Espaço|Space)\b/g, n.a);
  }
  s = s
    .replace(/Mouse (ou|or) WASD/g, en ? 'Left stick' : 'Analógico esquerdo')
    .replace(/com o mouse/g, 'com o analógico direito')
    .replace(/with the mouse/g, 'with the right stick')
    .replace(/\bMouse(?= [·—])/g, right)
    .replace(/\bWASD\b/g, left)
    .replace(/\bW\/S\b[^·]*· A\/D [\p{L} ]+/gu, `${left} ${en ? 'drives' : 'dirige'}`)
    .replace(/\bW S · A D\b/g, left)
    .replace(/\bW \/ S\b/g, 'D-pad ↑ ↓')
    .replace(/ · (?:Roda|Wheel) — zoom/g, '')
    .replace(/Tab (ou|or) I\b/g, 'D-pad ↓')
    .replace(/\b1 · 2 · 3\b/g, `${n.lb} · ${n.rb}`)
    .replace(/\b1 \/ 2 \/ 3\b/g, 'D-pad ← ↑ →')
    .replace(/\bEspaço\b|\bSpace\b(?! (?:Station|station|suit))/g, n.a)
    .replace(/\bShift\b(?! gravity)/g, n.lb)
    .replace(/\bEsc\b/g, n.start)
    .replace(/\bEnter\b(?! the)/g, n.a)
    .replace(/\((?:clique|click)\)/g, `(${n.rt})`)
    .replace(/\b(?:Clique|Click)(?= [—·])/g, n.rt)
    .replace(/\bClick (?=both|the)/g, `Press ${n.rt} on `)
    .replace(/\bClique\b/g, `Aperte ${n.rt}`)
    .replace(/\bclique\b/g, `aperte ${n.rt}`)
    .replace(/\bClick\b/g, `Press ${n.rt}`)
    .replace(/\bclick\b/g, `press ${n.rt}`);
  const swap = (_: string, pre: string, key: string): string => pre + padKey(key, style);
  return s
    .replace(bracket, (_, key: string) => `(${padKey(key, style)})`)
    .replace(separated, swap)
    .replace(command, swap)
    .replace(named, swap)
    .replace(alone, swap);
}
