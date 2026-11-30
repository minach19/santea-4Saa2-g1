/** Interfaces générées d'après les DTO réels d'analyse-service (et user-service). */

export interface Analyse {
  id: number;
  nom: string;
  description: string | null;
  unite: string;
}

/** Corps de POST/PUT /api/analyses */
export interface AnalyseRequest {
  nom: string;
  description: string | null;
  unite: string;
}

/** Réponse des listes, de POST et de PUT /api/resultats-analyses (sans `user`). */
export interface ResultatAnalyse {
  id: number;
  valeur: number;
  /** ISO 8601 : AAAA-MM-JJ */
  dateResultat: string;
  commentaire: string | null;
  userId: number;
  analyse: Analyse;
}

/** Réponse de GET /api/resultats-analyses/{id} : `user` absent si l'utilisateur n'existe plus. */
export interface ResultatAnalyseDetail extends ResultatAnalyse {
  user?: UserSummary;
}

/** Objet `user` renvoyé par analyse-service. */
export interface UserSummary {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  statut: string;
}

/** Corps de POST /api/resultats-analyses */
export interface ResultatCreate {
  valeur: number;
  dateResultat: string;
  commentaire: string | null;
  userId: number;
  analyseId: number;
}

/** Corps de PUT /api/resultats-analyses/{id} : userId et analyse sont immuables. */
export interface ResultatUpdate {
  valeur: number;
  dateResultat: string;
  commentaire: string | null;
}

/** Champs utilisés de GET /api/users/{id} (user-service renvoie plus de champs). */
export interface UserProfile {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  statut: string;
  telephone?: string | null;
  /** AAAA-MM-JJ */
  dateNaissance?: string | null;
}

export interface ResultatFilters {
  userId?: number | null;
  analyseId?: number | null;
}

export interface HealthComponent {
  status: string;
  details?: Record<string, unknown>;
}

export interface HealthStatus {
  status: 'UP' | 'DOWN' | string;
  components?: Record<string, HealthComponent>;
}
