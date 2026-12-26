export interface Symptome {
  id: number;
  nomSymptome: string;
  description: string | null;
}

/** Corps de POST et PUT /api/symptomes. */
export interface SymptomeRequest {
  nomSymptome: string;
  description: string | null;
}

/** Élément de JourneeSante.symptomesQuotidiens (la journée parente n'est pas sérialisée). */
export interface SymptomeQuotidien {
  id: number;
  userId: number;
  symptome: Symptome;
  /** Texte libre côté backend. */
  intensite: string | null;
  /** AAAA-MM-JJ */
  date: string;
  createdAt: string | null;
}

/** Corps de POST et PUT /api/symptomes-quotidiens. */
export interface SymptomeQuotidienRequest {
  userId: number;
  journeeSanteId: number;
  symptomeId: number;
  intensite: string | null;
  date: string;
}

/** GET /api/journees/user/{userId} (du plus récent au plus ancien). */
export interface JourneeSante {
  id: number;
  userId: number;
  /** AAAA-MM-JJ */
  date: string;
  poids: number | null;
  taille: number | null;
  /** Calculé de façon asynchrone par le backend (RabbitMQ) : peut rester null. */
  imc: number | null;
  tensionSystolique: number | null;
  tensionDiastolique: number | null;
  sommeil: string | null;
  activitePhysique: string | null;
  eauBue: number | null;
  calories: number | null;
  stress: string | null;
  humeur: string | null;
  alimentation: string | null;
  createdAt: string | null;
  symptomesQuotidiens: SymptomeQuotidien[] | null;
}

/** Corps de POST et PUT /api/journees. */
export interface JourneeSanteRequest {
  userId: number;
  date: string;
  poids: number | null;
  taille: number | null;
  tensionSystolique: number | null;
  tensionDiastolique: number | null;
  sommeil: string | null;
  activitePhysique: string | null;
  eauBue: number | null;
  calories: number | null;
  stress: string | null;
  humeur: string | null;
  alimentation: string | null;
}

/** GET /api/journees/user/{userId}/vigilance : derniers jours comparés aux habitudes du patient (pas un diagnostic). */
export interface Vigilance {
  niveau: 'STABLE' | 'A_SURVEILLER' | 'ALERTE';
  /** 0 à 100 ; null tant qu'il n'y a pas assez de jours remplis. */
  score: number | null;
  /** AAAA-MM-JJ */
  date: string;
  signaux: { code: string; titre: string; detail: string; points: number }[];
  conseil: string | null;
  urgence: boolean;
  joursRecents: number;
  joursRecentsRequis: number;
  joursHabituels: number;
  joursHabituelsRequis: number;
}
