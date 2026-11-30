import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { parseIsoDate, toIsoDate } from '../../core/util/dates';
import { IconComponent } from './icon';

export type CalTone = 'warning' | 'success' | 'info' | 'neutral' | 'danger';

export interface CalEvent {
  id: string;
  /** AAAA-MM-JJ */
  date: string;
  /** HH:mm */
  start: string;
  end: string;
  title: string;
  tone: CalTone;
}

interface DayCell { iso: string; day: number; inMonth: boolean; today: boolean; events: CalEvent[] }
interface PlacedEvent { event: CalEvent; top: number; height: number; left: number; width: number }
interface WeekDay { iso: string; label: string; today: boolean; placed: PlacedEvent[] }

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const DAY_START = 7 * 60;
const DAY_END = 21 * 60;
const HOURS = Array.from({ length: (DAY_END - DAY_START) / 60 }, (_, i) => DAY_START / 60 + i);

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

function addDays(iso: string, n: number): string {
  const d = new Date(parseIsoDate(iso));
  d.setDate(d.getDate() + n);
  return toIsoDate(d);
}

/** Lundi de la semaine contenant `iso`. */
function mondayOf(iso: string): string {
  const d = new Date(parseIsoDate(iso));
  return addDays(iso, -((d.getDay() + 6) % 7));
}

/** Calendrier maison : vue mois et vue semaine (lundi premier), navigation clavier par boutons. */
@Component({
  selector: 'app-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="bar">
      <div class="nav">
        <button type="button" class="btn-icon" (click)="shift(-1)" [attr.aria-label]="view() === 'month' ? 'Mois précédent' : 'Semaine précédente'"><app-icon name="chevron-left" /></button>
        <button type="button" class="btn btn-ghost btn-sm" (click)="cursor.set(today())">Aujourd’hui</button>
        <button type="button" class="btn-icon" (click)="shift(1)" [attr.aria-label]="view() === 'month' ? 'Mois suivant' : 'Semaine suivante'"><app-icon name="chevron-right" /></button>
        <h2 class="title" aria-live="polite">{{ title() }}</h2>
      </div>
      <div class="seg" role="group" aria-label="Affichage du calendrier">
        <button type="button" [attr.aria-pressed]="view() === 'month'" (click)="view.set('month')">Mois</button>
        <button type="button" [attr.aria-pressed]="view() === 'week'" (click)="view.set('week')">Semaine</button>
      </div>
    </div>

    @if (view() === 'month') {
      <div class="scroll">
        <div class="month" role="grid" [attr.aria-label]="title()">
          <div class="head" role="row">
            @for (w of weekdays; track w) { <div role="columnheader">{{ w }}</div> }
          </div>
          <div class="cells">
            @for (c of cells(); track c.iso) {
              <div class="cell" role="gridcell" [class.out]="!c.inMonth" [class.today]="c.today">
                <button type="button" class="num" [attr.aria-label]="dayLabel(c)" (click)="dayClick.emit(c.iso)">{{ c.day }}</button>
                @for (e of c.events.slice(0, 3); track e.id) {
                  <button type="button" class="ev" [class]="'ev tone-' + e.tone" [attr.aria-label]="eventLabel(e)" (click)="eventClick.emit(e.id)">
                    <span class="num">{{ e.start }}</span> {{ e.title }}
                  </button>
                }
                @if (c.events.length > 3) { <button type="button" class="more" (click)="dayClick.emit(c.iso)">+{{ c.events.length - 3 }} autres</button> }
              </div>
            }
          </div>
        </div>
      </div>
    } @else {
      <div class="scroll">
        <div class="week" role="group" [attr.aria-label]="title()">
          <div class="corner"></div>
          @for (d of weekDays(); track d.iso) {
            <button type="button" class="dayhead" [class.today]="d.today" (click)="dayClick.emit(d.iso)">{{ d.label }}</button>
          }
          <div class="hours">
            @for (h of hours; track h) { <div class="hour num">{{ h }}:00</div> }
          </div>
          @for (d of weekDays(); track d.iso) {
            <div class="col" [class.today]="d.today">
              @for (p of d.placed; track p.event.id) {
                <button type="button" [class]="'wev tone-' + p.event.tone" [attr.aria-label]="eventLabel(p.event)"
                        [style.top.%]="p.top" [style.height.%]="p.height" [style.left.%]="p.left" [style.width.%]="p.width"
                        (click)="eventClick.emit(p.event.id)">
                  <span class="num">{{ p.event.start }}–{{ p.event.end }}</span><br />{{ p.event.title }}
                </button>
              }
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--s2); margin-bottom: var(--s2); }
    .nav { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .title { font-size: 1.1rem; text-transform: capitalize; margin-left: 8px; }
    .seg { display: inline-flex; padding: 4px; border-radius: 999px; background: var(--surface-2); }
    .seg button { min-height: 36px; padding: 0 16px; border: 0; border-radius: 999px; background: transparent; color: var(--muted); font-weight: 600; }
    .seg button[aria-pressed='true'] { background: var(--surface); color: var(--link); box-shadow: var(--shadow-1); }
    .scroll { overflow-x: auto; border: 1px solid var(--border); border-radius: var(--radius-l); background: var(--surface); }
    .month { min-width: 640px; }
    .head { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); background: var(--surface-2); font-size: .78rem; font-weight: 650; text-transform: uppercase; letter-spacing: .04em; }
    .head div { padding: 10px 8px; }
    .cells { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
    .cell { min-height: 108px; padding: 6px; border-top: 1px solid var(--border); border-left: 1px solid var(--border); display: grid; align-content: start; gap: 3px; }
    .cell:nth-child(7n + 1) { border-left: 0; }
    .cell.out { background: color-mix(in srgb, var(--surface-2) 55%, transparent); color: var(--muted); }
    .cell .num:first-child { justify-self: start; min-width: 28px; height: 28px; border: 0; border-radius: 50%; background: transparent; font-weight: 650; }
    .cell.today .num:first-child { background: var(--primary); color: var(--btn-fg); }
    .ev, .wev { text-align: left; border: 0; border-radius: 8px; padding: 3px 6px; font-size: .76rem; font-weight: 600; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ev .num, .wev .num { font-weight: 700; }
    .more { border: 0; background: transparent; color: var(--link); font-size: .76rem; font-weight: 600; text-align: left; padding: 0 4px; }
    .tone-warning { background: var(--warning-bg); color: var(--warning-text); }
    .tone-success { background: var(--success-bg); color: var(--success-text); }
    .tone-info { background: var(--info-bg); color: var(--info-text); }
    .tone-danger { background: var(--danger-bg); color: var(--danger-text); }
    .tone-neutral { background: var(--surface-2); color: var(--text); }
    .week { min-width: 720px; display: grid; grid-template-columns: 52px repeat(7, minmax(0, 1fr)); grid-template-rows: auto 700px; }
    .dayhead { padding: 10px 6px; border: 0; border-left: 1px solid var(--border); background: var(--surface-2); font-weight: 650; font-size: .85rem; }
    .dayhead.today { color: var(--link); }
    .hours { display: grid; grid-template-rows: repeat(14, 1fr); }
    .hour { font-size: .72rem; color: var(--muted); padding: 2px 6px; border-top: 1px solid var(--border); }
    .col { position: relative; border-left: 1px solid var(--border); background-image: repeating-linear-gradient(to bottom, transparent 0, transparent calc(100% / 14 - 1px), var(--border) calc(100% / 14 - 1px), var(--border) calc(100% / 14)); }
    .col.today { background-color: color-mix(in srgb, var(--tint) 45%, transparent); }
    .wev { position: absolute; white-space: normal; border: 1px solid var(--surface); }
  `,
})
export class CalendarComponent {
  readonly events = input.required<CalEvent[]>();
  readonly view = model<'month' | 'week'>('month');
  /** Jour de référence (AAAA-MM-JJ) : détermine le mois ou la semaine affichés. */
  readonly cursor = model<string>(toIsoDate(new Date()));
  readonly eventClick = output<string>();
  readonly dayClick = output<string>();

  protected readonly weekdays = WEEKDAYS;
  protected readonly hours = HOURS;
  protected readonly today = () => toIsoDate(new Date());

  private readonly byDate = computed(() => {
    const m = new Map<string, CalEvent[]>();
    for (const e of this.events()) {
      const list = m.get(e.date);
      if (list) list.push(e); else m.set(e.date, [e]);
    }
    for (const list of m.values()) list.sort((a, b) => a.start.localeCompare(b.start));
    return m;
  });

  protected readonly title = computed(() => {
    const d = new Date(parseIsoDate(this.cursor()));
    if (this.view() === 'month') return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const mon = mondayOf(this.cursor());
    const f = (iso: string) => new Date(parseIsoDate(iso)).toLocaleDateString('fr-FR');
    return `Semaine du ${f(mon)} au ${f(addDays(mon, 6))}`;
  });

  protected readonly cells = computed<DayCell[]>(() => {
    const c = new Date(parseIsoDate(this.cursor()));
    const first = toIsoDate(new Date(c.getFullYear(), c.getMonth(), 1));
    const start = mondayOf(first);
    const today = this.today();
    return Array.from({ length: 42 }, (_, i) => {
      const iso = addDays(start, i);
      const d = new Date(parseIsoDate(iso));
      return { iso, day: d.getDate(), inMonth: d.getMonth() === c.getMonth(), today: iso === today, events: this.byDate().get(iso) ?? [] };
    });
  });

  protected readonly weekDays = computed<WeekDay[]>(() => {
    const mon = mondayOf(this.cursor());
    const today = this.today();
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDays(mon, i);
      const d = new Date(parseIsoDate(iso));
      return {
        iso,
        label: `${WEEKDAYS[i]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
        today: iso === today,
        placed: this.place(this.byDate().get(iso) ?? []),
      };
    });
  });

  protected shift(dir: 1 | -1): void {
    const d = new Date(parseIsoDate(this.cursor()));
    if (this.view() === 'month') this.cursor.set(toIsoDate(new Date(d.getFullYear(), d.getMonth() + dir, 1)));
    else this.cursor.set(addDays(this.cursor(), 7 * dir));
  }

  protected dayLabel(c: DayCell): string {
    const n = c.events.length;
    return `${new Date(parseIsoDate(c.iso)).toLocaleDateString('fr-FR', { dateStyle: 'full' })}, ${n} rendez-vous`;
  }

  protected eventLabel(e: CalEvent): string {
    return `${e.title}, le ${e.date.split('-').reverse().join('/')} de ${e.start} à ${e.end}`;
  }

  /** Place les événements d'une journée en colonnes quand ils se chevauchent. */
  private place(events: CalEvent[]): PlacedEvent[] {
    const lanes: number[] = [];
    const assigned = events.map((e) => {
      const s = minutes(e.start);
      let lane = lanes.findIndex((end) => end <= s);
      if (lane < 0) { lane = lanes.length; lanes.push(0); }
      lanes[lane] = minutes(e.end);
      return { e, lane };
    });
    const count = Math.max(1, lanes.length);
    const span = DAY_END - DAY_START;
    return assigned.map(({ e, lane }) => {
      const s = Math.max(minutes(e.start), DAY_START);
      const end = Math.min(Math.max(minutes(e.end), s + 20), DAY_END);
      return {
        event: e,
        top: ((s - DAY_START) / span) * 100,
        height: ((end - s) / span) * 100,
        left: (lane / count) * 100,
        width: 100 / count,
      };
    });
  }
}
