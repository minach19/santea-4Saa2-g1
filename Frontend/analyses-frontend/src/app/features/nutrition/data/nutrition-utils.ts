import { JourneeSante } from '../../../core/api/sante.models';
import { parseIsoDate, toIsoDate } from '../../../core/util/dates';

export interface NutritionSummary {
  entries: number;
  lastDate: string | null;
  avgCalories: number | null;
  avgEau: number | null;
  lastPoids: number | null;
  lastImc: number | null;
}

export type ActivityLevel = 'recent' | 'ancien' | 'aucun';

export interface DailyPoint {
  x: number;
  y: number;
}

export function sinceIso(days: number, today = new Date()): string {
  return toIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() - days));
}

function average(values: readonly number[]): number | null {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

function numbers(values: readonly (number | null | undefined)[]): number[] {
  return values.filter((v): v is number => v !== null && v !== undefined);
}

export function summarize(journees: readonly JourneeSante[], days: number): NutritionSummary {
  const from = sinceIso(days);
  const recent = journees.filter((j) => j.date >= from);
  const sorted = [...journees].sort((a, b) => b.date.localeCompare(a.date));
  return {
    entries: recent.length,
    lastDate: sorted[0]?.date ?? null,
    avgCalories: average(numbers(recent.map((j) => j.calories))),
    avgEau: average(numbers(recent.map((j) => j.eauBue))),
    lastPoids: sorted.find((j) => j.poids !== null && j.poids !== undefined)?.poids ?? null,
    lastImc: sorted.find((j) => j.imc !== null && j.imc !== undefined)?.imc ?? null,
  };
}

export function activityOf(journees: readonly JourneeSante[] | null | undefined): ActivityLevel {
  if (!journees || journees.length === 0) return 'aucun';
  const last = journees.reduce((max, j) => (j.date > max ? j.date : max), journees[0].date);
  return last >= sinceIso(7) ? 'recent' : 'ancien';
}

export function dailyAverage(
  groups: readonly (readonly JourneeSante[])[],
  days: number,
  pick: (j: JourneeSante) => number | null | undefined,
): DailyPoint[] {
  const from = sinceIso(days);
  const byDate = new Map<string, number[]>();
  for (const group of groups) {
    for (const j of group) {
      const value = pick(j);
      if (j.date < from || value === null || value === undefined) continue;
      const list = byDate.get(j.date) ?? [];
      list.push(value);
      byDate.set(j.date, list);
    }
  }
  return [...byDate.entries()]
    .map(([date, values]) => ({ x: parseIsoDate(date), y: average(values) ?? 0 }))
    .sort((a, b) => a.x - b.x);
}
