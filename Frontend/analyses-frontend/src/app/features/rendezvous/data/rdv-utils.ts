import { RendezVous, StatusRendezVous } from '../../../core/api/rdv.models';
import { parseIsoDate, toIsoDate } from '../../../core/util/dates';
import { CalTone } from '../../../shared/ui/calendar';

export const STATUS_LABEL: Readonly<Record<StatusRendezVous, string>> = {
  PENDING: 'En attente',
  CONFIRMED: 'Confirmé',
  CANCELLED: 'Annulé',
  COMPLETED: 'Terminé',
};

export const STATUS_TONE: Readonly<Record<StatusRendezVous, CalTone>> = {
  PENDING: 'warning',
  CONFIRMED: 'success',
  CANCELLED: 'danger',
  COMPLETED: 'info',
};

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function toHHmm(totalMinutes: number): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(totalMinutes / 60) % 24)}:${p(totalMinutes % 60)}`;
}

export function endOf(r: RendezVous): Date {
  return new Date(parseIsoDate(r.dateRendezVous) + toMinutes(r.heureFin) * 60_000);
}

/** À venir = en attente ou confirmé, et pas encore terminé dans le temps. */
export function isUpcoming(r: RendezVous, now = new Date()): boolean {
  return (r.status === 'PENDING' || r.status === 'CONFIRMED') && endOf(r).getTime() >= now.getTime();
}

export function compareStart(a: RendezVous, b: RendezVous): number {
  return a.dateRendezVous.localeCompare(b.dateRendezVous) || a.heureDebut.localeCompare(b.heureDebut);
}

export function tomorrowIso(now = new Date()): string {
  return toIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
}

/**
 * Lien Google Calendar avec l'événement prérempli : le patient n'a plus qu'à l'enregistrer dans son agenda.
 * Le motif, qui peut révéler une information de santé, n'est pas transmis à Google.
 */
export function googleCalendarUrl(r: RendezVous, doctor: { prenom: string; nom: string } | null): string {
  const at = (hhmm: string) => `${r.dateRendezVous.replace(/-/g, '')}T${hhmm.slice(0, 5).replace(':', '')}00`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: doctor ? `Rendez-vous médical avec ${doctor.prenom} ${doctor.nom}` : 'Rendez-vous médical',
    dates: `${at(r.heureDebut)}/${at(r.heureFin)}`,
    ctz: 'Africa/Tunis',
    details: r.status === 'PENDING' ? 'Rendez-vous SANTÉA, en attente de confirmation par le médecin.' : 'Rendez-vous SANTÉA.',
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(aEnd) > toMinutes(bStart);
}

/** Créneaux déjà occupés d'un médecin un jour donné (rendez-vous non annulés), sans exposer les patients. */
export function busySlots(doctorRdv: readonly RendezVous[], date: string, excludeId?: string): { debut: string; fin: string }[] {
  return doctorRdv
    .filter((r) => r.dateRendezVous === date && r.status !== 'CANCELLED' && r.id !== excludeId)
    .map((r) => ({ debut: r.heureDebut, fin: r.heureFin }))
    .sort((a, b) => a.debut.localeCompare(b.debut));
}
