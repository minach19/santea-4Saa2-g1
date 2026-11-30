import { IntensiteSeance, NiveauProgramme, StatutProgramme, StatutSeance } from './coaching.models';

/** Libellés français des valeurs d'enum du backend. */
export const LIBELLES_NIVEAU: Record<NiveauProgramme, string> = {
  DEBUTANT: 'Débutant',
  INTERMEDIAIRE: 'Intermédiaire',
  AVANCE: 'Avancé',
};

export const LIBELLES_STATUT_PROGRAMME: Record<StatutProgramme, string> = {
  EN_PREPARATION: 'En préparation',
  EN_COURS: 'En cours',
  TERMINE: 'Terminé',
  ANNULE: 'Annulé',
};

export const LIBELLES_INTENSITE: Record<IntensiteSeance, string> = {
  FAIBLE: 'faible',
  MODEREE: 'modérée',
  ELEVEE: 'élevée',
};

export const LIBELLES_STATUT_SEANCE: Record<StatutSeance, string> = {
  PLANIFIEE: 'Planifiée',
  REALISEE: 'Réalisée',
  ANNULEE: 'Annulée',
};
