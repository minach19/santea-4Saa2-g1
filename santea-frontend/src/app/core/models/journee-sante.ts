
export interface JourneeSante {
  id?: number;
  userId: number;
  date: string;

  poids?: number | null;
  taille?: number | null;
  imc?: number | null;

  tensionSystolique?: number | null;
  tensionDiastolique?: number | null;
  step?: number | null;

  sommeil?: string | null;
  activitePhysique?: string | null;

  eauBue?: number | null;
  calories?: number | null;

  stress?: string | null;
  humeur?: string | null;
  alimentation?: string | null;

  googleSteps?: number | null;
  googleCaloriesBurned?: number | null;
  createdAt?: string;
}

export interface JourneeSanteRequest {
  userId: number;
  date: string;

  poids: number | null;
  taille: number | null;

  tensionSystolique: number | null;
  tensionDiastolique: number | null;
  step: number | null;

  sommeil: string;
  activitePhysique: string;

  eauBue: number | null;
  calories: number | null;

  stress: string;
  humeur: string;
  alimentation: string;
}
