import { JourneeSante } from '../../../core/api/sante.models';
import { parseIsoDate, toIsoDate } from '../../../core/util/dates';

export type MetricId = 'poids' | 'imc' | 'tensionSystolique' | 'tensionDiastolique' | 'eauBue' | 'calories';

export interface Metric {
  id: MetricId;
  label: string;
  /** Unité d'usage ; vide quand le backend ne la précise pas (eau bue). */
  unit: string;
  value: (j: JourneeSante) => number | null;
}

export const METRICS: readonly Metric[] = [
  { id: 'poids', label: 'Poids', unit: 'kg', value: (j) => j.poids },
  { id: 'imc', label: 'IMC', unit: 'kg/m²', value: (j) => j.imc },
  { id: 'tensionSystolique', label: 'Tension systolique', unit: 'mmHg', value: (j) => j.tensionSystolique },
  { id: 'tensionDiastolique', label: 'Tension diastolique', unit: 'mmHg', value: (j) => j.tensionDiastolique },
  { id: 'eauBue', label: 'Eau bue', unit: '', value: (j) => j.eauBue },
  { id: 'calories', label: 'Calories', unit: 'kcal', value: (j) => j.calories },
];

export type PeriodId = '30j' | '90j' | '1an' | 'tout';

export const PERIODS: readonly { id: PeriodId; label: string; days: number | null }[] = [
  { id: '30j', label: '30 jours', days: 30 },
  { id: '90j', label: '90 jours', days: 90 },
  { id: '1an', label: '1 an', days: 365 },
  { id: 'tout', label: 'Tout', days: null },
];

export interface SeriesPoint {
  x: number;
  y: number;
  journee: JourneeSante;
}

export interface Described {
  count: number;
  min: number;
  max: number;
  avg: number;
  last: number;
}

/** Date AAAA-MM-JJ de début de période, ou null pour « tout ». */
export function periodStart(period: PeriodId, today = new Date()): string | null {
  const days = PERIODS.find((p) => p.id === period)?.days ?? null;
  return days === null ? null : toIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days));
}

/** Points d'une grandeur sur la période, du plus ancien au plus récent (les jours sans valeur sont ignorés). */
export function seriesOf(journees: readonly JourneeSante[], metric: Metric, period: PeriodId): SeriesPoint[] {
  const start = periodStart(period);
  return journees
    .filter((j) => !start || j.date >= start)
    .flatMap((j) => {
      const y = metric.value(j);
      return y === null || y === undefined ? [] : [{ x: parseIsoDate(j.date), y, journee: j }];
    })
    .sort((a, b) => a.x - b.x);
}

/** Statistiques purement descriptives d'une série (aucune interprétation). */
export function describe(points: readonly SeriesPoint[]): Described | null {
  if (!points.length) return null;
  const ys = points.map((p) => p.y);
  return {
    count: ys.length,
    min: Math.min(...ys),
    max: Math.max(...ys),
    avg: ys.reduce((s, v) => s + v, 0) / ys.length,
    last: ys[ys.length - 1],
  };
}

const DAY_MS = 86_400_000;

function dayDiff(a: string, b: string): number {
  return Math.round((parseIsoDate(b) - parseIsoDate(a)) / DAY_MS);
}

/** Série en cours (jours consécutifs renseignés jusqu'à aujourd'hui ou hier) et plus longue série. */
export function streaks(journees: readonly JourneeSante[], today = new Date()): { current: number; longest: number } {
  const dates = [...new Set(journees.map((j) => j.date))].sort();
  if (!dates.length) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    run = dayDiff(dates[i - 1], dates[i]) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  const last = dates[dates.length - 1];
  const gap = dayDiff(last, toIsoDate(today));
  let current = 0;
  if (gap <= 1) {
    current = 1;
    for (let i = dates.length - 1; i > 0 && dayDiff(dates[i - 1], dates[i]) === 1; i--) current++;
  }
  return { current, longest };
}

/** Texte libre : null si vide. */
export function textOrNull(v: string): string | null {
  const t = v.trim();
  return t === '' ? null : t;
}
