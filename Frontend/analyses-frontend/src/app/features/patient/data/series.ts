import { Analyse, ResultatAnalyse } from '../../../core/api/models';
import { parseIsoDate } from '../../../core/util/dates';

export type Trend = 'up' | 'down' | 'flat';

export interface AnalyseSeries {
  analyse: Analyse;
  /** Résultats du patient pour cette analyse, du plus ancien au plus récent. */
  results: ResultatAnalyse[];
  last: ResultatAnalyse;
  previous: ResultatAnalyse | null;
  /** Variation descriptive entre les deux dernières valeurs (aucune interprétation médicale). */
  trend: Trend | null;
}

export interface Stats {
  count: number;
  min: number;
  max: number;
  avg: number;
  last: number;
}

const collator = new Intl.Collator('fr', { sensitivity: 'base' });

export function byDateAsc(a: ResultatAnalyse, b: ResultatAnalyse): number {
  return a.dateResultat.localeCompare(b.dateResultat) || a.id - b.id;
}

export function trendOf(last: number, previous: number): Trend {
  return last > previous ? 'up' : last < previous ? 'down' : 'flat';
}

export function buildSeries(results: readonly ResultatAnalyse[]): AnalyseSeries[] {
  const groups = new Map<number, ResultatAnalyse[]>();
  for (const r of results) {
    const g = groups.get(r.analyse.id);
    if (g) g.push(r); else groups.set(r.analyse.id, [r]);
  }
  return [...groups.values()]
    .map((g) => {
      const sorted = [...g].sort(byDateAsc);
      const last = sorted[sorted.length - 1];
      const previous = sorted.length > 1 ? sorted[sorted.length - 2] : null;
      return {
        analyse: last.analyse,
        results: sorted,
        last,
        previous,
        trend: previous ? trendOf(last.valeur, previous.valeur) : null,
      };
    })
    .sort((a, b) => collator.compare(a.analyse.nom, b.analyse.nom));
}

export function statsOf(results: readonly ResultatAnalyse[]): Stats | null {
  if (!results.length) return null;
  const sorted = [...results].sort(byDateAsc);
  const values = sorted.map((r) => r.valeur);
  return {
    count: values.length,
    min: Math.min(...values),
    max: Math.max(...values),
    avg: values.reduce((s, v) => s + v, 0) / values.length,
    last: values[values.length - 1],
  };
}

export const TREND_SYMBOL: Record<Trend, string> = { up: '↑', down: '↓', flat: '→' };
export const TREND_TEXT: Record<Trend, string> = {
  up: 'en hausse par rapport au résultat précédent',
  down: 'en baisse par rapport au résultat précédent',
  flat: 'identique au résultat précédent',
};

/** AAAA-MM-JJ -> « novembre 2026 » */
export function monthLabel(iso: string): string {
  const label = new Date(parseIsoDate(iso)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export type Period = '3m' | '6m' | '1y' | 'all';

export const PERIODS: { value: Period; label: string }[] = [
  { value: '3m', label: '3 mois' },
  { value: '6m', label: '6 mois' },
  { value: '1y', label: '1 an' },
  { value: 'all', label: 'Tout' },
];

/** Date AAAA-MM-JJ de début de période, ou null pour « tout ». */
export function periodStart(period: Period, today = new Date()): string | null {
  if (period === 'all') return null;
  const months = period === '3m' ? 3 : period === '6m' ? 6 : 12;
  const d = new Date(today.getFullYear(), today.getMonth() - months, today.getDate());
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
