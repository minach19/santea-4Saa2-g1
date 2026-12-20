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
}

/** Corps de PATCH /seances/{id}/statut. */
export interface SeanceStatutRequest {
  statut: StatutSeance;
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

