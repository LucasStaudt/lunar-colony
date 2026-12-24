import type { InventorySlot } from '../inventory/Inventory.ts';
import { CardQueue, ToastQueue } from './noticeQueue.ts';
import { createLogo } from './logo.ts';
import { OptionsPanel } from './OptionsPanel.ts';
import type { GameSettings } from '../settings/settings.ts';
import { type ItemId, itemDefinitions, itemIds } from '../inventory/itemDefinitions.ts';
import { onItch } from './edition.ts';
import { languageButton } from './languageButton.ts';
import { keyLabel, type StringKey, t } from './strings.ts';
import { JetMeter } from './JetMeter.ts';
import type { WaypointPlacement } from './waypoint.ts';

const TRANSMISSION_DURATION_MS = 11000;
const DISCOVERY_DURATION_MS = 7500;

export interface ObjectiveCardModel {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly checklist: readonly { readonly label: string; readonly have: number; readonly need: number }[];
}

export interface ReportModel {
  readonly title: string;
  readonly rows: readonly { readonly label: string; readonly value: string }[];
}

export interface DiscoveryModel {
  readonly stamp: string;
  readonly name: string;
  readonly description: string;
  readonly hints: readonly string[];
}

export interface BuildCardModel {
  readonly title: string;
  readonly functionText: string;
  readonly costs: readonly { readonly name: string; readonly color: string; readonly have: number; readonly need: number }[];
  readonly statusText: string;
  readonly ready: boolean;
}

/** Cargo rows always on the card; the rest appear once you carry some. */
const ALWAYS_SHOWN: ReadonlySet<ItemId> = new Set<ItemId>(['item-scrap', 'item-regolith']);

/** What the HUD reports for interface sounds (a subset of the game's sound cues). */
export type HudCue = 'pickup' | 'radio' | 'discovery' | 'sleep' | 'blackout' | 'warning' | 'ui-open' | 'ui-close';

/**
 * DOM overlay. Every method is called only when something changed
 * (never per frame) and none of them contains gameplay rules.
 */
export class HUD {
  private readonly root: HTMLDivElement;
  private readonly interact: HTMLDivElement;
  private readonly interactLabel: HTMLSpanElement;
  private readonly counters = new Map<ItemId, { root: HTMLDivElement; value: HTMLSpanElement }>();
  private readonly toasts: HTMLDivElement;
  private readonly panel: HTMLDivElement;
  private readonly panelSlots: HTMLDivElement;
  private currentPromptKey: StringKey | null = null;
  private readonly objective: HTMLDivElement;
  private readonly objectiveText: HTMLParagraphElement;
  private readonly missionTitle: HTMLHeadingElement;
  private readonly missionBody: HTMLParagraphElement;
  private readonly startStamp: HTMLDivElement;
  private readonly newGameButton: HTMLButtonElement;
  private readonly optionsButton: HTMLButtonElement;
  private readonly startCard: HTMLDivElement;
  /** True once the player has been in the game (Esc then means "paused"). */
  private hasPlayed = false;
  private readonly clock: HTMLDivElement;
  private readonly clockText: HTMLSpanElement;
  private readonly farm: HTMLDivElement;
  private readonly farmText: HTMLSpanElement;
  private readonly sleepVeil: HTMLDivElement;
  private readonly achievement: HTMLDivElement;
  private readonly savedTag: HTMLDivElement;
  private readonly startNotice: HTMLParagraphElement;
  private readonly objectiveTitle: HTMLHeadingElement;
  private readonly objectiveStamp: HTMLSpanElement;
  private readonly objectiveList: HTMLUListElement;
  private readonly objectiveDir: HTMLDivElement;
  private readonly objectiveArrow: HTMLSpanElement;
  private readonly objectiveDist: HTMLSpanElement;
  private objectiveId = '';
  private objectiveKey = '';
  private needleAngle = 0;
  private shownDirection = '';
  private readonly buildCard: HTMLDivElement;
  private readonly transmission: HTMLDivElement;
  private readonly controlsList: HTMLUListElement;
  private readonly interactKey: HTMLSpanElement;
  private stamp: StringKey = 'clickToPlay';
  private readonly discovery: HTMLDivElement;
  private readonly tool: HTMLDivElement;
  private readonly fuel=new JetMeter();
  /** Energy of the jetpack on the Moon (null hides it). */
  setFuel(value:number|null,recharging:boolean):void{
    this.fuel.set(value,recharging);
  }

  private readonly airMeter: HTMLDivElement;
  private readonly airFill: HTMLDivElement;
  private readonly airText: HTMLSpanElement;
  private readonly airAlert: HTMLElement;
  private readonly airAlertTitle: HTMLElement;
  private readonly airAlertText: HTMLElement;
  private readonly waypoints: Record<'objective' | 'air', { root: HTMLDivElement; label: HTMLSpanElement; arrow: HTMLSpanElement; shown: boolean }>;
  private readonly journalNote: HTMLDivElement;
  private readonly report: HTMLDetailsElement;
  private pausedAt: number | null = performance.now();
  private pausedMs = 0;

  private noticeNow(): number {
    return (this.pausedAt ?? performance.now()) - this.pausedMs;
  }
  private readonly chargeText: HTMLSpanElement;
  private readonly chargeNotice: HTMLSpanElement;
  private previousCharge: number | null = null;
  private readonly toolPips: HTMLSpanElement[] = [];
  private toastCount = 0;
  /** Fila de avisos: toasts (max 3, danger first) and one big card at a time. */
  private readonly toastQueue = new ToastQueue();
  private readonly toastEls = new Map<number, { el: HTMLDivElement; count: number }>();
  private readonly cards = new CardQueue<{ render: () => void; key: string; expires: number; valid?: () => boolean }>();
  private readonly tickTimer: number;
  private resourcesCard: HTMLElement | null = null;
  /** Interface sounds: set by the game (the HUD only says what happened). */
  onCue: (cue: HudCue) => void = () => undefined;
  /** A radio card appeared: its voice (Game wires it to the audio). */
  onSpeech: (header: string, body: string) => void = () => undefined;
  /** Seconds of recorded voice for a line (0 = none): the card waits for it. */
  speechSeconds: (body: string) => number = () => 0;

  constructor(container: HTMLElement, onStart: () => void) {
    this.root = this.el('div', 'hud', container);
    this.root.append(this.fuel.root);
    this.fieldLine.className='crew-note field-line';
    this.fieldLine.hidden=true;
    this.root.append(this.fieldLine);

    // Title / pause card: the Moonhold cover, then a page from the field log.
    const start = this.el('div', 'hud-prompt', this.root);
    this.startCard = start;
    const cover = this.el('div', 'hud-cover', start);
    cover.append(createLogo(t('introTagline')));
    this.el('div', 'hud-card-header', start).textContent = t('missionHeader');
    const page = this.el('div', 'hud-prompt-page', start);
    this.missionTitle = this.el('h1', 'hud-mission-title', page);
    this.missionTitle.textContent = t('missionTitle');
    this.missionBody = this.el('p', 'hud-mission-body', page);
    this.missionBody.textContent = t('missionBody');
    this.startNotice = this.el('p', 'hud-start-notice', page);
    const actions = this.el('div', 'hud-start-actions', page);
    this.startStamp = this.el('div', 'hud-stamp', actions);
    this.startStamp.textContent = t('clickToPlay');
    this.startStamp.tabIndex = -1; // the controller can land on it
    this.optionsButton = this.el('button', 'hud-options-button', actions);
    this.optionsButton.type = 'button';
    this.optionsButton.textContent = t('optionsOpen');
    this.newGameButton = this.el('button', 'hud-new-game', actions);
    this.newGameButton.type = 'button';
    this.newGameButton.textContent = t('newGame');
    this.newGameButton.style.display = 'none';
    actions.append(languageButton());
    if (onItch) this.el('p', 'hud-feedback', page).textContent = t('feedbackAsk');
    start.addEventListener('click', onStart);

    // "Saved" tag (bottom-right corner, fades).
    this.achievement = this.el('div', 'hud-achievement', this.root);
    this.achievement.setAttribute('role', 'status');
    this.savedTag = this.el('div', 'hud-saved', this.root);
    this.savedTag.textContent = `✓ ${t('savedTag')}`;

    const controls = this.el('details', 'hud-controls', page);
    controls.addEventListener('click', e => e.stopPropagation());
    this.el('summary', '', controls).textContent = t('controlsTitle');
    const list = this.el('ul', '', controls);
    this.controlsList = list;
    const keys = ['controlsMove', 'controlsJump', 'controlsRun', 'controlsSlide', 'controlsInteract', 'controlsScan', 'controlsJournal', 'controlsInventory', 'controlsRotate', 'controlsCamera', 'controlsMute', 'controlsRelease'] as const;
    for (const key of keys) this.controlLine(key, '');

    // Interaction prompt: "[E] Coletar sucata"
    this.interact = this.el('div', 'hud-interact', this.root);
    this.interactKey = this.el('span', 'hud-key', this.interact);
    this.interactKey.textContent = keyLabel('E');
    this.interactLabel = this.el('span', '', this.interact);

    // Resource counters: a cargo tag (top-left).
    const resources = this.el('div', 'hud-resources', this.root);
    this.resourcesCard = resources;
    this.el('div', 'hud-card-header', resources).textContent = t('cargoTitle');
    for (const id of itemIds) {
      const def = itemDefinitions[id];
      const row = this.el('div', ALWAYS_SHOWN.has(id) ? 'hud-resource is-empty' : 'hud-resource is-empty is-unseen', resources);
      const icon = this.el('span', 'hud-icon', row);
      icon.style.background = def.iconColor;
      this.el('span', 'hud-resource-name', row).textContent = t(def.nameKey);
      this.el('span', 'hud-leader', row);
      const value = this.el('span', 'hud-resource-value', row);
      value.textContent = '00';
      this.counters.set(id, { root: row, value });
    }
    // Day clock at the foot of the cargo tag: "Dia 1 · noite em 9 min".
    this.clock = this.el('div', 'hud-clock', resources);
    this.el('span', 'hud-clock-icon', this.clock);
    this.clockText = this.el('span', 'hud-clock-text', this.clock);
    this.farm = this.el('div', 'hud-farm', resources);
    this.el('span', 'hud-farm-icon', this.farm);
    this.farmText = this.el('span', 'hud-farm-text', this.farm);
    this.farm.style.display = 'none';
    this.toasts = this.el('div', 'hud-toasts', this.root);
    this.tickTimer = window.setInterval(this.tick, 100);
    // Full-screen black for sleeping through the night.
    this.sleepVeil = this.el('div', 'hud-sleep', container);

    // Current objective (top-right), like a note clipped to the log.
    this.objective = this.el('div', 'hud-objective', this.root);
    const objHeader = this.el('div', 'hud-card-header', this.objective);
    this.el('span', '', objHeader).textContent = t('objectiveTitle');
    this.objectiveStamp = this.el('span', 'hud-objective-stamp', objHeader);
    this.objectiveStamp.textContent = t('objNew');
    this.objectiveTitle = this.el('h3', 'hud-objective-title', this.objective);
    this.objectiveText = this.el('p', 'hud-objective-detail', this.objective);
    this.objectiveList = this.el('ul', 'hud-objective-list', this.objective);
    this.objectiveDir = this.el('div', 'hud-objective-dir', this.objective);
    this.objectiveArrow = this.el('span', 'hud-objective-arrow', this.objectiveDir);
    this.objectiveArrow.setAttribute('aria-hidden', 'true');
    this.objectiveDist = this.el('span', 'hud-objective-dist', this.objectiveDir);
    this.journalNote = this.el('div', 'hud-objective-note', this.objective);

    // Expedition report (on return to base).
    this.report = this.el('details', 'hud-report', page);
    this.report.hidden = true;
    this.report.addEventListener('click', e => e.stopPropagation());

    // Blueprint card shown while standing at a build pad.
    this.buildCard = this.el('div', 'hud-build', this.root);

    // Radio transmission (teletype strip).
    this.transmission = this.el('div', 'hud-transmission', this.root);
    window.addEventListener('keydown', this.finishReveal);

    // Discovery ceremony: a catalogue card stamped "DESCOBERTO".
    this.discovery = this.el('div', 'hud-discovery', this.root);

    // Equipped tool tag (bottom-left while playing): name + charge pips.
    // Suit air: a gauge above the tool strip.
    this.airMeter = this.el('div', 'hud-air', this.root);
    this.el('span', 'hud-air-label', this.airMeter).textContent = t('airLabel');
    const bar = this.el('div', 'hud-air-bar', this.airMeter);
    this.airFill = this.el('div', 'hud-air-fill', bar);
    this.airText = this.el('span', 'hud-air-text', this.airMeter);
    this.airAlert = this.el('div', 'hud-air-alert', this.root);
    this.airAlert.setAttribute('role', 'alert');
    this.airAlertTitle = this.el('strong', '', this.airAlert);
    this.airAlertText = this.el('span', '', this.airAlert);

    this.tool = this.el('div', 'hud-tool', this.root);

    // On-screen waypoints: the objective (orange) and, when air runs low, the way back (petrol).
    const waypoint = (kind: 'objective' | 'air') => {
      const root = this.el('div', `hud-waypoint is-${kind}`, this.root);
      this.el('span', 'hud-waypoint-diamond', root);
      const label = this.el('span', 'hud-waypoint-label', root);
      const arrow = this.el('span', 'hud-waypoint-arrow', root);
      return { root, label, arrow, shown: false };
    };
    this.waypoints = { objective: waypoint('objective'), air: waypoint('air') };
    this.el('span', 'hud-tool-name', this.tool).textContent = t('pulsadorCharges');
    for (let i = 0; i < 3; i++) this.toolPips.push(this.el('span', 'hud-tool-pip', this.tool));

    this.chargeText = this.el('span', 'hud-charge-text', this.tool);
    this.chargeNotice = this.el('span', 'hud-charge-notice', this.root);
    this.chargeNotice.setAttribute('role', 'status');
    // Inventory panel
    this.panel = this.el('div', 'hud-panel', this.root);
    const header = this.el('div', 'hud-card-header', this.panel);
    header.textContent = t('inventoryTitle');
    this.el('span', 'hud-serial', header).textContent = 'LC-01 / F-3';
    this.panelSlots = this.el('div', 'hud-slots', this.panel);
    this.el('p', 'hud-panel-hint', this.panel).textContent = t('inventoryClose');
  }

  setPointerLocked(locked: boolean): void {
    if (locked && this.pausedAt !== null) {
      this.pausedMs += performance.now() - this.pausedAt;
      this.pausedAt = null;
      this.startCard.querySelectorAll('details').forEach(panel => { panel.open = false; });
    } else if (!locked && this.pausedAt === null) this.pausedAt = performance.now();
    this.root.classList.toggle('is-playing', locked);
    if (locked) {
      this.hasPlayed = true;
      this.startCard.classList.remove('is-options');
      return;
    }
    if (!this.hasPlayed) return;
    // Esc mid-game: the same card, as a pause screen.
    this.startCard.classList.add('is-paused');
    this.missionTitle.textContent = t('pausedTitle');
    this.missionBody.textContent = t('pausedBody', { objective: this.objectiveTitle.textContent ?? '' });
    this.stamp = 'clickToResume';
    this.startStamp.textContent = t(this.stamp);
  }

  /** The options page of the card (one per game). Changes apply at once. */
  attachOptions(settings: GameSettings, onChange: (s: GameSettings) => void): (s: GameSettings) => void {
    const panel = new OptionsPanel(this.startCard, settings, onChange, () => {
      this.startCard.classList.remove('is-options');
      this.onCue('ui-close');
    });
    this.optionsButton.addEventListener('click', (e) => {
      e.stopPropagation(); // don't start playing
      this.startCard.classList.add('is-options');
      this.onCue('ui-open');
    });
    // A change made elsewhere (F3) shows on the panel too.
    return (s) => panel.set(s);
  }

  /** Shows/hides the interaction prompt. Cheap to call repeatedly. */
  setInteractPrompt(key: StringKey | null): void {
    if (key === this.currentPromptKey) return;
    this.currentPromptKey = key;
    if (key) this.interactLabel.textContent = t(key);
    this.interact.classList.toggle('is-visible', key !== null);
  }

  /** Refreshes counters and the panel from an inventory snapshot. */
  setInventory(slots: readonly (InventorySlot | null)[], highlight?: ItemId): void {
    if (highlight) this.onCue('pickup');
    for (const [id, counter] of this.counters) {
      const total = slots.reduce((sum, s) => (s?.itemId === id ? sum + s.quantity : sum), 0);
      counter.value.textContent = String(total).padStart(2, '0');
      counter.root.classList.toggle('is-empty', total === 0);
      // Anything but the two basics (alien gel, iron…) only shows up once you have some.
      counter.root.classList.toggle('is-unseen', total === 0 && !ALWAYS_SHOWN.has(id));
      if (id === highlight) this.restartAnimation(counter.root, 'is-bumped');
    }

    this.panelSlots.replaceChildren();
    for (const slot of slots) {
      const cell = this.el('div', slot ? 'hud-slot' : 'hud-slot is-empty', this.panelSlots);
      if (!slot) continue;
      const def = itemDefinitions[slot.itemId];
      cell.title = t(def.descriptionKey);
      const icon = this.el('span', 'hud-icon hud-icon-large', cell);
      icon.style.background = def.iconColor;
      this.el('span', 'hud-slot-name', cell).textContent = t(def.nameKey);
      this.el('span', 'hud-slot-qty', cell).textContent = String(slot.quantity).padStart(2, '0');
    }
  }

  /**
   * Objective card: short title (what), one line of detail (why/how/where)
   * and, for material steps, a checklist. A new step gets a "NOVO" stamp.
   */
  setObjective(model: ObjectiveCardModel): void {
    const key = `${model.id}|${model.title}|${model.detail}|${model.checklist.map((c) => `${c.have}/${c.need}`).join(',')}`;
    if (key === this.objectiveKey) return;
    this.objectiveKey = key;
    this.objectiveTitle.textContent = model.title;
    this.objectiveText.textContent = model.detail;
    this.objectiveList.replaceChildren();
    for (const row of model.checklist) {
      const li = this.el('li', row.have >= row.need ? 'is-done' : '', this.objectiveList);
      this.el('span', 'hud-objective-box', li).textContent = row.have >= row.need ? '✓' : '';
      this.el('span', 'hud-objective-item', li).textContent = row.label;
      this.el('span', 'hud-objective-count', li).textContent = `${row.have}/${row.need}`;
    }
    if (model.id !== this.objectiveId) {
      this.objectiveId = model.id;
      this.restartAnimation(this.objective, 'is-updated');
      this.restartAnimation(this.objectiveStamp, 'is-visible');
    }
  }

  /**
   * Arrow + distance towards the objective, relative to where the camera
   * looks (0 = straight ahead). `null` hides it (no place, or already there).
   */
  setObjectiveDirection(relativeBearing: number | null, distance: number): void {
    if (relativeBearing === null) {
      if (this.shownDirection !== '') {
        this.shownDirection = '';
        this.objectiveDir.classList.remove('is-visible');
      }
      return;
    }
    const deg = Math.round((relativeBearing * 180) / Math.PI / 3) * 3;
    const meters = distance >= 100 ? Math.round(distance / 10) * 10 : Math.round(distance);
    const state = `${deg}|${meters}`;
    if (state === this.shownDirection) return;
    this.shownDirection = state;
    this.objectiveDir.classList.add('is-visible');
    // The dial stays fixed. Unwrap the angle across the +/-180 degree seam.
    this.needleAngle += ((deg - this.needleAngle) % 360 + 540) % 360 - 180;
    this.objectiveArrow.style.setProperty('--bearing', this.needleAngle + 'deg');
    this.objectiveDist.textContent = `${meters} m`;
  }

  /** Shows the blueprint card, or hides it with `null`. Call only when the model changes. */
  setBuildCard(model: BuildCardModel | null): void {
    this.buildCard.classList.toggle('is-visible', model !== null);
    if (!model) return;
    this.buildCard.replaceChildren();
    const header = this.el('div', 'hud-card-header', this.buildCard);
    header.textContent = `${t('buildProjectTitle')} · ${model.title}`;
    this.el('p', 'hud-build-function', this.buildCard).textContent = model.functionText;
    this.el('div', 'hud-build-sub', this.buildCard).textContent = t('buildCostHeader');
    for (const cost of model.costs) {
      const row = this.el('div', cost.have >= cost.need ? 'hud-resource' : 'hud-resource is-short', this.buildCard);
      const icon = this.el('span', 'hud-icon', row);
      icon.style.background = cost.color;
      this.el('span', 'hud-resource-name', row).textContent = cost.name;
      this.el('span', 'hud-leader', row);
      // Progress toward the cost, capped at the need ("15/06" read like a date).
      this.el('span', 'hud-resource-value', row).textContent = `${String(Math.min(cost.have, cost.need)).padStart(2, '0')}/${String(cost.need).padStart(2, '0')}`;
    }
    this.el('div', model.ready ? 'hud-build-status is-ready' : 'hud-build-status', this.buildCard).textContent = model.statusText;
    const keys = this.el('div', 'hud-build-keys', this.buildCard);
    for (const [key, label] of [['E', t('buildConfirm')], ['R', t('buildRotate')]] as const) {
      const k = this.el('span', 'hud-key', keys);
      k.textContent = keyLabel(key);
      if (key === 'E' && !model.ready) k.classList.add('is-disabled');
      this.el('span', 'hud-build-key-label', keys).textContent = label;
    }
    this.el('div', 'hud-panel-hint', this.buildCard).textContent = t('buildCancelHint');
  }

  /** Routine radio is immediately readable. Only scripted reveals opt in. */
  showTransmission(header: string, body: string, durationMs = Math.max(TRANSMISSION_DURATION_MS, body.length * 55),
                   style: 'instant' | 'reveal' = 'instant', valid?: () => boolean): void {
    this.queueCard(() => this.renderTransmission(header, body, style === 'reveal'), Math.max(durationMs, this.speechSeconds(body) * 1000 + 700), body, valid, style === 'reveal');
  }

  private readonly finishReveal = (event: KeyboardEvent): void => {
    if (event.code === 'Enter' && !event.repeat && this.pausedAt === null) {
      this.transmission.classList.remove('is-revealing');
    }
  };

  private renderTransmission(header: string, body: string, reveal: boolean): void {
    this.onCue('radio');
    this.onSpeech(header, body);
    this.discovery.classList.remove('is-visible');
    this.transmission.replaceChildren();
    this.el('div', 'hud-card-header', this.transmission).textContent = header;
    const p = this.el('p', 'hud-transmission-body', this.transmission);
    p.textContent = body;
    this.transmission.classList.toggle('is-revealing', reveal);
    this.transmission.classList.remove('is-visible');
    void this.transmission.offsetWidth;
    this.transmission.classList.add('is-visible');
  }

  /** One big card at a time; a newer one waits until the current one has been read a little. */
  private pruneCards(now: number, incoming?: string): void {
    const hidden = this.cards.prune((card, waiting) =>
      (!waiting || (card.expires > now && card.key !== incoming)) && (card.valid?.() ?? true));
    if (hidden) {
      this.transmission.classList.remove('is-visible');
      this.discovery.classList.remove('is-visible');
    }
  }

  private queueCard(render: () => void, durationMs: number, key: string, valid?: () => boolean, reveal = false, lasting = false): void {
    if (valid && !valid()) return;
    const now = this.noticeNow();
    // Scripted reveals take the radio immediately. Routine lines can wait one short exchange.
    // A discovery never comes back, so it keeps its place in the line instead of expiring.
    if (reveal) this.cards.prune((card, waiting) => waiting && card.expires === Infinity);
    else this.pruneCards(now, key);
    const event = this.cards.push({ render, key, valid, expires: lasting ? Infinity : now + 6500 }, durationMs, now);
    if (event && 'show' in event) event.show.render();
  }

  /** 10×/s: toasts expire and waiting ones come in; cards end or swap. */
  private readonly tick = (): void => {
    if (this.pausedAt !== null) return;
    const now = this.noticeNow();
    if (this.toastQueue.update(now)) this.renderToasts();
    this.pruneCards(now);
    const event = this.cards.update(now);
    if (!event) return;
    if ('show' in event) event.show.render();
    else {
      this.transmission.classList.remove('is-visible');
      this.discovery.classList.remove('is-visible');
    }
  };

  /** Short ceremony when a new tool/thing is found (GAME_DESIGN: cerimônia). */
  /** True while a discovery/tip card or a radio message is on screen (tips wait for these). */
  private readonly fieldLine=document.createElement('div');
  private lineTime=0;
  get hasFieldLine(){return this.lineTime>0;}
  showFieldLine(text:string,spoken=false){
    if(spoken && !this.radioBusy && !this.cardBusy)this.onSpeech('',text);
    this.fieldLine.textContent=text;
    this.lineTime=4;
  }
  updateFieldLine(dt:number){
    const clear=dt>0 && !this.cardBusy && !this.inventoryOpen && !this.radioBusy;
    if(clear)this.lineTime=Math.max(0,this.lineTime-dt);
    this.fieldLine.hidden=!clear || !this.hasFieldLine;
    return clear && !this.hasFieldLine;
  }
  get radioBusy(){return this.transmission.classList.contains('is-visible');}

  get cardBusy(): boolean {
    return this.cards.busy || this.cards.waiting > 0;
  }

  /** How-to card: same place as discoveries, but labelled "Dica" and without the fanfare. */
  showTip(model: Omit<DiscoveryModel, 'stamp'>): void {
    this.showDiscovery({ ...model, stamp: t('tipStamp') }, true);
  }

  /**
   * Waypoint over a target, or pinned to the screen edge pointing at it.
   * `null` hides it. Position changes every frame; the label only when it changes.
   */
  setWaypoint(kind: 'objective' | 'air', placement: WaypointPlacement | null, label = ''): void {
    const w = this.waypoints[kind];
    const show = placement !== null;
    if (show !== w.shown) {
      w.shown = show;
      w.root.classList.toggle('is-visible', show);
    }
    if (!placement) return;
    w.root.style.transform = `translate(${placement.x.toFixed(1)}px, ${placement.y.toFixed(1)}px)`;
    w.root.classList.toggle('is-offscreen', !placement.onScreen);
    w.root.classList.toggle('on-prop',!!placement.onProp);
    if (!placement.onScreen) w.arrow.style.transform = `rotate(${((placement.angle * 180) / Math.PI).toFixed(0)}deg)`;
    if (w.label.textContent !== label) w.label.textContent = label;
  }

  showDiscovery(model: DiscoveryModel, tip = false, valid?: () => boolean): void {
    this.queueCard(() => this.renderDiscovery(model, tip), DISCOVERY_DURATION_MS, model.description, valid, false, !tip);
  }

  private renderDiscovery(model: DiscoveryModel, tip: boolean): void {
    this.onCue(tip ? 'ui-open' : 'discovery');
    this.discovery.classList.toggle('is-tip', tip);
    this.transmission.classList.remove('is-visible');
    this.discovery.replaceChildren();
    this.el('div', 'hud-discovery-stamp', this.discovery).textContent = model.stamp;
    this.el('h2', 'hud-discovery-name', this.discovery).textContent = model.name;
    this.el('p', 'hud-discovery-body', this.discovery).textContent = model.description;
    const hints = this.el('ul', 'hud-discovery-hints', this.discovery);
    for (const hint of model.hints) this.el('li', '', hints).textContent = hint;
    this.restartAnimation(this.discovery, 'is-visible');
  }

  /**
   * A save was loaded: the start/pause card becomes "welcome back" and offers
   * a new game (two clicks, so progress is never lost by accident).
   */
  setContinueMode(objectiveTitle: string, onNewGame: () => void): void {
    this.missionTitle.textContent = t('continueTitle');
    this.missionBody.textContent = t('continueBody', { objective: objectiveTitle });
    this.stamp = 'clickToContinue';
    this.startStamp.textContent = t(this.stamp);
    this.newGameButton.style.display = '';
    let armed = false;
    this.newGameButton.addEventListener('click', (e) => {
      e.stopPropagation(); // don't start playing
      if (!armed) {
        armed = true;
        this.newGameButton.textContent = t('newGameConfirm');
        this.newGameButton.classList.add('is-armed');
        return;
      }
      onNewGame();
    });
  }

  /** Day clock line. `night` swaps the sun disc for a moon-less dark disc with an ember rim. */
  /** Greenhouse timers under the clock (null hides the line). Touches the DOM only on change. */
  setFarm(text: string | null, ready: boolean): void {
    this.farm.style.display = text === null ? 'none' : '';
    if (text !== null && this.farmText.textContent !== text) this.farmText.textContent = text;
    this.farm.classList.toggle('is-ready', ready);
  }

  setClock(text: string, night: boolean, warning: boolean): void {
    if (this.clockText.textContent !== text) this.clockText.textContent = text;
    this.clock.classList.toggle('is-night', night);
    this.clock.classList.toggle('is-warning', warning);
  }

  /**
   * Fades to black, calls `atDark` while the screen is black, fades back.
   * Returns the total duration (ms).
   */
  sleep(atDark: () => void, line: string, cue: HudCue = 'sleep', then = ''): number {
    this.onCue(cue);
    this.sleepVeil.textContent = line;
    this.sleepVeil.classList.add('is-on');
    window.setTimeout(atDark, 1300);
    // A second line in the dark, for what happens while nobody is looking.
    if (then) window.setTimeout(() => (this.sleepVeil.textContent = then), 1900);
    const more = then ? 1900 : 0;
    window.setTimeout(() => this.sleepVeil.classList.remove('is-on'), 2600 + more);
    return 3800 + more;
  }

  /** Hides every HUD element while the opening plays. */
  setIntro(active: boolean): void {
    this.root.classList.toggle('is-intro', active);
  }

  /** A note on the start card (e.g. the old save could not be read). */
  setStartNotice(text: string): void {
    this.startNotice.textContent = text;
  }

  /** An achievement: a stamped ticket that slides in at the bottom right. */
  showAchievement(title: string, detail: string, count: string): void {
    this.achievement.replaceChildren();
    this.el('small', '', this.achievement).textContent = `${t('achUnlocked')} · ${count}`;
    this.el('strong', '', this.achievement).textContent = title;
    this.el('span', '', this.achievement).textContent = detail;
    this.restartAnimation(this.achievement, 'is-visible');
  }

  /** Small "Saved" confirmation after progress is written. */
  flashSaved(): void {
    this.restartAnimation(this.savedTag, 'is-visible');
  }

  /** "N new pages" line under the objective; empty string hides it. */
  setJournalNote(text: string): void {
    if (this.journalNote.textContent === text) return;
    this.journalNote.textContent = text;
    this.journalNote.classList.toggle('is-visible', text !== '');
  }

  showReport(model: ReportModel): void {
    this.report.replaceChildren();
    this.el('summary', '', this.report).textContent = model.title;
    const table = this.el('dl', 'hud-report-rows', this.report);
    for (const row of model.rows) {
      this.el('dt', '', table).textContent = row.label;
      this.el('dd', '', table).textContent = row.value;
    }
    this.report.hidden = false;
  }

  private controlLine(key: StringKey, className: string): void {
    const li = this.el('li', className, this.controlsList);
    li.dataset.key = key;
    li.textContent = t(key);
  }

  /** Keyboard ↔ controller: the lines written once change their button names. */
  relabel(): void {
    this.interactKey.textContent = keyLabel('E');
    this.startStamp.textContent = t(this.stamp);
    for (const li of this.controlsList.querySelectorAll('li')) li.textContent = t(li.dataset.key as StringKey);
  }

  /** Adds a line to the controls checklist (new verbs appear as they unlock). */
  addControl(key: StringKey): void {
    this.controlLine(key, 'is-new');
  }

  /** Shows the tool tag with `charges` lit pips, or hides it with `null`. */
  setToolCharges(charges: number | null, max = 2): void {
    const last = this.previousCharge;
    this.previousCharge = charges;
    this.tool.classList.toggle('is-visible', charges !== null);
    this.tool.classList.toggle('is-dry', charges === 0);
    this.chargeText.textContent = charges === null ? '' : charges + '/' + max;
    this.toolPips.forEach((pip, i) => {
      pip.style.display = i < max ? '' : 'none';
      const lit = charges !== null && i < charges;
      const changed = lit !== pip.classList.contains('is-lit');
      pip.classList.toggle('is-lit', lit);
      if (last !== null && charges !== null && changed) {
        pip.getAnimations().forEach(a => a.cancel());
        pip.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.27)', background: 'var(--cream)' }, { transform: 'scale(1)' }], 300);
      }
    });
    if (last === null || charges === null || charges === last) return;
    const gained = charges > last;
    const tag = this.chargeNotice;
    tag.textContent = t(gained ? 'chargeRefill' : 'chargeSpend') + '  ·  ' + charges + '/' + max;
    tag.classList.toggle('is-refill', gained);
    tag.getAnimations().forEach(a => a.cancel());
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    tag.animate([
      { opacity: 0, transform: still ? 'none' : 'translateY(8px)' },
      { opacity: 1, transform: 'none', offset: 0.1 },
      { opacity: 1, transform: 'none', offset: 0.74 },
      { opacity: 0, transform: still ? 'none' : 'translateY(-8px)' },
    ], 850);
  }

  /** Suit air gauge: percent (null hides it), alarm level, refilling, and roughly how many minutes are left. */
  setAir(percent: number | null, level: 'ok' | 'low' | 'critical', refilling: boolean, secondsLeft = 0): void {
    this.airMeter.classList.toggle('is-visible', percent !== null);
    if (percent === null) return;
    this.airFill.style.width = `${percent}%`;
    this.airText.textContent = refilling ? t('airRefilling', { percent }) : t('airLeft', { percent, time: `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}` });
    this.airMeter.classList.toggle('is-low', level === 'low');
    this.airMeter.classList.toggle('is-critical', level === 'critical');
    this.airMeter.classList.toggle('is-refilling', refilling);
  }

  /** Running out of air, in the middle of the screen: two lines split at the bar. Empty hides it. */
  setAirAlert(text: string, critical: boolean): void {
    this.airAlert.classList.toggle('is-visible', text !== '');
    this.airAlert.classList.toggle('is-critical', critical);
    if (!text) return;
    const [title, detail] = text.split(' | ');
    this.airAlertTitle.textContent = title ?? '';
    this.airAlertText.textContent = detail ?? '';
  }

  /** Small taped strip. Warnings are "danger": they jump the queue. */
  showToast(text: string, variant: 'success' | 'warning' = 'success'): void {
    if (variant === 'warning') this.onCue('warning');
    if (this.toastQueue.push(text, variant === 'warning' ? 'danger' : 'info', this.noticeNow())) this.renderToasts();
  }

  /** Syncs the strips with the queue, under the cargo card (it grows and shrinks). */
  private renderToasts(): void {
    const visible = this.toastQueue.visible;
    const keep = new Set(visible.map((t) => t.id));
    for (const [id, v] of this.toastEls) {
      if (!keep.has(id)) {
        v.el.remove();
        this.toastEls.delete(id);
      }
    }
    for (const t of visible) {
      let v = this.toastEls.get(t.id);
      if (!v) {
        const el = this.el('div', `hud-toast is-${t.kind === 'danger' ? 'warning' : 'success'}`, this.toasts);
        // Each strip of tape lands at a slightly different angle.
        el.style.setProperty('--tilt', `${((this.toastCount++ % 5) - 2) * 0.6}deg`);
        v = { el, count: 0 };
        this.toastEls.set(t.id, v);
      }
      if (v.count !== t.count) {
        v.el.textContent = t.count > 1 ? `${t.text}  ×${t.count}` : t.text;
        if (v.count > 0) this.restartAnimation(v.el, 'is-bumped');
        v.count = t.count;
      }
    }
    const card = this.resourcesCard;
    if (card && visible.length > 0) {
      const top = card.getBoundingClientRect().bottom - this.root.getBoundingClientRect().top + 12;
      this.toasts.style.top = `${Math.max(12, Math.round(top))}px`;
    }
  }

  setInventoryOpen(open: boolean): void {
    this.onCue(open ? 'ui-open' : 'ui-close');
    this.panel.classList.toggle('is-open', open);
  }

  get inventoryOpen(): boolean {
    return this.panel.classList.contains('is-open');
  }

  dispose(): void {
    window.removeEventListener('keydown', this.finishReveal);
    window.clearInterval(this.tickTimer);
    this.sleepVeil.remove();
    this.root.remove();
  }

  private restartAnimation(element: HTMLElement, className: string): void {
    element.classList.remove(className);
    void element.offsetWidth; // reflow so the CSS animation restarts
    element.classList.add(className);
  }

  /** Root element, for overlays that live alongside the HUD (journal, compass). */
  get container(): HTMLElement {
    return this.root;
  }

  private el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
  }
}
