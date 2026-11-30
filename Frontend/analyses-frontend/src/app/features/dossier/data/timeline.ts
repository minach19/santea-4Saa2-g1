import { ResultatAnalyse } from '../../../core/api/models';
import { RendezVous } from '../../../core/api/rdv.models';
import { JourneeSante } from '../../../core/api/sante.models';
import { User } from '../../../core/api/user.models';
import { formatNumber } from '../../../shared/charts/chart-utils';
import { TimelineItem } from '../../../shared/ui/timeline';
import { STATUS_LABEL } from '../../rendezvous/data/rdv-utils';

export type TimelineModule = 'analyses' | 'rdv' | 'sante' | 'compte';

export const TIMELINE_MODULES: readonly { id: TimelineModule; label: string }[] = [
  { id: 'analyses', label: 'Analyses' },
  { id: 'rdv', label: 'Rendez-vous' },
  { id: 'sante', label: 'Santé quotidienne' },
  { id: 'compte', label: 'Compte' },
];

export interface ModuleTimelineItem extends TimelineItem {
  module: TimelineModule;
}

const ACCENT: Readonly<Record<TimelineModule, string>> = {
  analyses: 'var(--mod-analyses)',
  rdv: 'var(--mod-rdv)',
  sante: 'var(--mod-sante)',
  compte: 'var(--mod-users)',
};

/** Liens de détail propres à une zone ; null quand la zone n'a pas la page correspondante. */
export interface TimelineLinks {
  resultat: ((id: number) => string[]) | null;
  rdv: ((id: string) => string[]) | null;
}

export function resultItems(results: readonly ResultatAnalyse[], links: TimelineLinks): ModuleTimelineItem[] {
  return results.map((r) => ({
    id: `res-${r.id}`,
    module: 'analyses',
    date: r.dateResultat,
    title: `${r.analyse.nom} : ${formatNumber(r.valeur)} ${r.analyse.unite}`.trim(),
    detail: r.commentaire ?? undefined,
    icon: 'flask',
    accent: ACCENT.analyses,
    link: links.resultat?.(r.id),
  }));
}

export function rdvItems(rdvs: readonly RendezVous[], doctorName: (id: string) => string, links: TimelineLinks): ModuleTimelineItem[] {
  return rdvs.map((r) => ({
    id: `rdv-${r.id}`,
    module: 'rdv',
    date: r.dateRendezVous,
    time: r.heureDebut,
    title: `Rendez-vous : ${STATUS_LABEL[r.status].toLowerCase()}`,
    detail: `${doctorName(r.doctorId)} · ${r.motif}`,
    icon: 'calendar',
    accent: ACCENT.rdv,
    link: links.rdv?.(r.id),
  }));
}

export function santeItems(journees: readonly JourneeSante[]): ModuleTimelineItem[] {
  return journees.map((j) => {
    const n = j.symptomesQuotidiens?.length ?? 0;
    return {
      id: `sante-${j.id}`,
      module: 'sante',
      date: j.date,
      title: 'Journée de santé renseignée',
      detail: n ? `${n} symptôme${n > 1 ? 's' : ''} noté${n > 1 ? 's' : ''}` : undefined,
      icon: 'heart',
      accent: ACCENT.sante,
    };
  });
}

export function accountItems(user: User | null): ModuleTimelineItem[] {
  if (!user?.dateCreation) return [];
  return [{
    id: 'compte-cree',
    module: 'compte',
    date: user.dateCreation.slice(0, 10),
    title: 'Compte créé',
    icon: 'user',
    accent: ACCENT.compte,
  }];
}

/** Du plus récent au plus ancien (date puis heure). */
export function sortTimeline<T extends TimelineItem>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''));
}
