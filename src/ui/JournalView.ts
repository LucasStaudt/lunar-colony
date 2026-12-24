import type { JournalEntry, JournalTab } from '../progression/journal.ts';
import { drawFieldMap, type FieldMapModel } from './fieldMap.ts';
import { type Achievement, type AchievementGroup, achievementGroups, platinum } from '../progression/achievements.ts';
import { type StringKey, t } from './strings.ts';

const groupNames: Readonly<Record<AchievementGroup, StringKey>> = { story: 'achGroupStory', explore: 'achGroupExplore', base: 'achGroupBase', creatures: 'achGroupCreatures', feats: 'achGroupFeats' };

export interface JournalModel {
  readonly routes: {pin:string; choices:readonly {
    id:string; title:string; hint:string; point:{x:number;z:number}|null;
  }[]};
  readonly map: FieldMapModel;
  readonly logs: readonly JournalEntry[];
  readonly finds: readonly JournalEntry[];
  readonly unseen: ReadonlySet<string>;
  readonly feats: { readonly list: readonly { readonly a: Achievement; readonly done: boolean; readonly have: number; readonly need: number }[]; readonly platinum: boolean };
}

const TABS: readonly JournalTab[] = ['map', 'logs', 'finds', 'feats'];

/**
 * The field journal overlay (J). Four pages: hand-drawn map, logs, finds, achievements.
 * Pure view: Game builds the model from GameState and decides when it opens.
 */
export class JournalView {
  private readonly root: HTMLDivElement;
  private readonly tabs = new Map<JournalTab, HTMLButtonElement>();
  private readonly body: HTMLDivElement;
  private readonly title: HTMLHeadingElement;
  private routeIndex = 0;
  private readonly hint: HTMLParagraphElement;
  private readonly canvas: HTMLCanvasElement;
  private tab: JournalTab = 'map';
  private model: JournalModel | null = null;

  constructor(parent: HTMLElement) {
    this.root = this.el('div', 'hud-journal', parent);
    const head = this.el('div', 'hud-journal-head', this.root);
    this.title = this.el('h2', 'hud-journal-title', head);
    const tabs = this.el('div', 'hud-journal-tabs', head);
    const labels = { map: t('journalTabMap'), logs: t('journalTabLogs'), finds: t('journalTabFinds'), feats: t('journalTabFeats') };
    TABS.forEach((tab, i) => {
      const button = this.el('button', 'hud-journal-tab', tabs);
      button.type = 'button';
      button.textContent = `${i + 1} · ${labels[tab]}`;
      button.addEventListener('click', () => this.setTab(tab));
      this.tabs.set(tab, button);
    });
    this.body = this.el('div', 'hud-journal-body', this.root);
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'hud-journal-map';
    this.canvas.width = 640;
    this.canvas.height = 640;
    this.hint = this.el('p', 'hud-journal-hint', this.root);
  }

  get open(): boolean {
    return this.root.classList.contains('is-open');
  }

  setOpen(open: boolean, model?: JournalModel): void {
    if (model) {
      this.model = model;
      this.tab = 'map';
      this.routeIndex = Math.max(0, model.routes.choices.findIndex(r => r.id === model.routes.pin));
    }
    this.root.classList.toggle('is-open', open);
    if (open) this.render();
  }

  setTab(tab: JournalTab): void {
    this.tab = tab;
    if (this.open) this.render();
  }

  /** Long pages: the mouse is held by the game, so the keys scroll. */
  scroll(pixels: number): void {
    this.body.scrollTop += pixels;
  }

  get currentTab(): JournalTab {
    return this.tab;
  }

  get selectedRoute(): string {
    return this.model?.routes.choices[this.routeIndex]?.id ?? 'story';
  }

  moveRoute(delta:number): void {
    const count = this.model?.routes.choices.length;
    if (!count) return;
    this.routeIndex = (this.routeIndex + delta + count) % count;
    this.render();
  }

  private renderRoutes(m:JournalModel): void {
    const layout = this.el('div', 'field-routes', this.body);
    const chart = this.el('div', 'field-chart', layout);
    chart.appendChild(this.canvas);
    const selected = m.routes.choices[this.routeIndex]!;
    drawFieldMap(this.canvas, {...m.map, objective:selected.point, objectiveLabel:''});
    if (!m.map.surveyed) this.el('p','hud-journal-note',chart).textContent=t('mapUnsurveyed');
    const options = this.el('div', 'field-options', layout);
    const list = this.el('div', 'field-destinations', options);
    let current: HTMLElement | undefined;
    m.routes.choices.forEach((route, i) => {
      const item = this.el('div', 'field-route', list);
      if (route.id === m.routes.pin) item.classList.add('is-tracked');
      if (i === this.routeIndex) {
        current = item;
        item.classList.add('is-selected');
      }
      const title = this.el('span', '', item);
      if (route.id === 'story') this.el('small','',title).textContent=t('routeStory');
      title.append(route.title);
      if (route.point) {
        const meters = Math.hypot(route.point.x-m.map.player.x, route.point.z-m.map.player.z);
        this.el('b','',item).textContent = Math.round(meters)+' m';
      }
    });
    this.el('p','field-hint',options).textContent = selected.hint;
    current?.scrollIntoView({block:'nearest'});
  }

  /** The achievements: what is left to do, with how far along each one is. */
  private renderFeats(m: JournalModel): void {
    const { list, platinum: all } = m.feats, done = list.filter((f) => f.done).length;
    const bar = (parent: HTMLElement, have: number, need: number): void => {
      this.el('i', '', this.el('div', 'hud-feat-bar', parent)).style.width = `${Math.round((100 * have) / need)}%`;
    };
    const top = this.el('div', `hud-feat is-platinum${all ? ' is-done' : ''}`, this.body);
    this.el('h3', '', top).textContent = t(platinum.titleKey);
    this.el('p', '', top).textContent = `${t(platinum.detailKey)} ${t('achCount', { have: done, need: list.length })}`;
    bar(top, done, list.length);
    for (const group of achievementGroups) {
      const part = list.filter((f) => f.a.group === group);
      this.el('h4', 'hud-feat-group', this.body).textContent = `${t(groupNames[group])} · ${part.filter((f) => f.done).length}/${part.length}`;
      const grid = this.el('div', 'hud-feat-grid', this.body);
      for (const f of part) {
        const covered = f.a.secret && !f.done, card = this.el('div', `hud-feat${f.done ? ' is-done' : ''}`, grid);
        this.el('h3', '', card).textContent = t(covered ? 'achHidden' : f.a.titleKey);
        this.el('p', '', card).textContent = t(covered ? 'achHiddenGoal' : f.a.detailKey);
        if (!f.done && !covered && f.need > 1) {
          bar(card, f.have, f.need);
          this.el('small', '', card).textContent = `${f.have}/${f.need}`;
        }
      }
    }
  }

  private render(): void {
    this.title.textContent = t('journalTitle'); // the crew name can change after construction
    const m = this.model;
    if (!m) return;
    for (const [tab, button] of this.tabs) {
      button.classList.toggle('is-active', tab === this.tab);
      const entries = tab === 'logs' ? m.logs : tab === 'finds' ? m.finds : [];
      button.classList.toggle('has-new', entries.some((e) => m.unseen.has(e.id)));
    }
    this.body.replaceChildren();
    this.hint.textContent = t(this.tab === 'map' ? 'routeKeys' : 'journalHint');
    if (this.tab === 'map') {
      this.renderRoutes(m);
      return;
    }
    if (this.tab === 'feats') {
      this.renderFeats(m);
      return;
    }
    const entries = this.tab === 'logs' ? m.logs : m.finds;
    if (entries.length === 0) {
      this.el('p', 'hud-journal-empty', this.body).textContent = t('journalEmpty');
      return;
    }
    const list = this.el('div', 'hud-journal-list', this.body);
    for (const e of entries) {
      const card = this.el('article', `hud-journal-entry is-${e.tab}`, list);
      if (m.unseen.has(e.id)) card.classList.add('is-new');
      if (e.tab === 'finds') this.el('div', 'hud-journal-stamp', card).textContent = t('discoveredStamp');
      this.el('h3', '', card).textContent = t(e.titleKey);
      this.el('p', '', card).textContent = t(e.bodyKey)+(e.continued?' '+t(e.continued):'');
    }
  }

  private el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
  }
}
