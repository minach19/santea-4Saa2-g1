/**
 * Modèles TypeScript du microservice Coaching : mêmes noms, types et valeurs que les DTO Java.
 */

/** Date Java `LocalDate` : AAAA-MM-JJ (ex. 2026-12-01). */
export type DateIso = string;

/** Date et heure Java `LocalDateTime`, sans fuseau : AAAA-MM-JJTHH:MM:SS (ex. 2026-12-01T18:30:00). */
export type DateHeureIso = string;

export const NIVEAUX_PROGRAMME = ['DEBUTANT', 'INTERMEDIAIRE', 'AVANCE'] as const;
export type NiveauProgramme = (typeof NIVEAUX_PROGRAMME)[number];

export const STATUTS_PROGRAMME = ['EN_PREPARATION', 'EN_COURS', 'TERMINE', 'ANNULE'] as const;
export type StatutProgramme = (typeof STATUTS_PROGRAMME)[number];

export const INTENSITES_SEANCE = ['FAIBLE', 'MODEREE', 'ELEVEE'] as const;
export type IntensiteSeance = (typeof INTENSITES_SEANCE)[number];

export const STATUTS_SEANCE = ['PLANIFIEE', 'REALISEE', 'ANNULEE'] as const;
export type StatutSeance = (typeof STATUTS_SEANCE)[number];

/** Corps de POST et PUT d'un programme. `dureeSemaines` et les identifiants sont des entiers. */
export interface ProgrammeRequest {
  patientId: number;
  coachId: number;
  titre: string;
  description?: string | null;
  objectifSportif: string;
  niveau: NiveauProgramme;
  dateDebut: DateIso;
  /** Absente : programme sans date de fin. */
  dateFin?: DateIso | null;
  dureeSemaines: number;
  /** Absent : EN_PREPARATION à la création, valeur conservée à la modification. */
  statut?: StatutProgramme | null;
}

export interface ProgrammeResponse {
  id: number;
  patientId: number;
  coachId: number;
  titre: string;
  description: string | null;
  objectifSportif: string;
  niveau: NiveauProgramme;
  dateDebut: DateIso;
  dateFin: DateIso | null;
  dureeSemaines: number;
  statut: StatutProgramme;
}

export interface ProgrammeDetailResponse {
  programme: ProgrammeResponse;
  nombreSeances: number;
  /** Triées par datePrevue croissante. */
  seances: SeanceResponse[];
}

/** Corps de POST et PUT d'une séance. `duree` est un nombre entier de minutes. */
export interface SeanceRequest {
  titre: string;
  description?: string | null;
  /** Comprise dans la période du programme. */
  datePrevue: DateHeureIso;
  duree: number;
  intensite: IntensiteSeance;
  /** Absent : PLANIFIEE à la création, valeur conservée à la modification. */
  statut?: StatutSeance | null;
}

export interface SeanceResponse {
  id: number;
  programmeId: number;
  titre: string;
  description: string | null;
  datePrevue: DateHeureIso;
  duree: number;
  intensite: IntensiteSeance;
  statut: StatutSeance;
  /** Effort ressenti (RPE 1 à 10), noté quand la séance est réalisée. */
  rpe?: number | null;
}

/** Corps de PATCH /seances/{id}/statut. `rpe` (1 à 10) seulement pour une séance REALISEE. */
export interface SeanceStatutRequest {
  statut: StatutSeance;
  rpe?: number | null;
}

export const CATEGORIES_REGIME = ['PERTE_DE_POIDS', 'PRISE_DE_MASSE', 'SANTE_METABOLIQUE', 'EQUILIBRE'] as const;
export type CategorieRegime = (typeof CATEGORIES_REGIME)[number];

/**
 * Adaptation du programme au régime alimentaire du patient, calculée par Coaching à partir
 * du plan lu dans Nutrition (GET /api/coaching/programmes/{id}/adaptation-regime ; 204 = aucune).
 */
export interface AdaptationRegimeResponse {
  programmeId: number;
  planNutritionnelId: number;
  titrePlan: string | null;
  objectifNutritionnel: string | null;
  categorie: CategorieRegime;
  caloriesJournalieres: number | null;
  intensiteConseillee: IntensiteSeance;
  seancesParSemaine: number;
  recommandation: string;
  dateAdaptation: DateHeureIso;
  origine: 'PLAN_CREE' | 'PLAN_MODIFIE' | 'PROGRAMME_CREE' | 'PROGRAMME_MODIFIE';
  emailEnvoye: boolean;
}


// ---------- Fonctions métier avancées ----------

/** Résultat de POST /programmes/{id}/generer-seances. */
export interface GenerationSeancesResponse {
  programmeId: number;
  seancesCreees: number;
  joursDejaOccupes: number;
  seancesParSemaine: number;
  intensite: IntensiteSeance;
  source: string;
  seances: SeanceResponse[];
}

export const ETATS_PROGRESSION = [
  'NON_COMMENCE',
  'SANS_SEANCE',
  'EN_AVANCE',
  'DANS_LES_TEMPS',
  'EN_RETARD',
] as const;
export type EtatProgression = (typeof ETATS_PROGRESSION)[number];

/** GET /programmes/{id}/statistiques. Les pourcentages sont des entiers de 0 à 100. */
export interface StatistiquesProgrammeResponse {
  programmeId: number;
  totalSeances: number;
  realisees: number;
  manquees: number;
  annulees: number;
  aVenir: number;
  tauxRealisation: number | null;
  minutesRealisees: number;
  minutesPrevues: number;
  avancementTemps: number;
  avancementReel: number;
  etat: EtatProgression;
  message: string;
  rpeMoyen: number | null;
}

export type AlerteCharge = 'NORMALE' | 'SURENTRAINEMENT' | 'BAISSE_ACTIVITE';

export interface SemaineCharge {
  numero: number;
  debut: DateIso;
  fin: DateIso;
  chargePrevue: number;
  chargeRealisee: number;
  /** Évolution en % par rapport à la semaine précédente ; null sans base de comparaison. */
  variation: number | null;
  alerte: AlerteCharge | null;
  enCours: boolean;
}

/** GET /programmes/{id}/charge. Charge = durée (min) × intensité (faible 1, modérée 2, élevée 3). */
export interface ChargeEntrainementResponse {
  programmeId: number;
  semaines: SemaineCharge[];
  alerte: AlerteCharge | null;
  semaineAlerte: number | null;
  message: string;
}

/** GET /programmes/{id}/ajustements : ajustements automatiques selon l'effort ressenti. */
export interface AjustementIntensiteResponse {
  id: number;
  dateAjustement: DateHeureIso;
  sens: 'BAISSE' | 'HAUSSE';
  rpePrecedent: number;
  rpeDernier: number;
  seancesModifiees: number;
  motif: string;
}
