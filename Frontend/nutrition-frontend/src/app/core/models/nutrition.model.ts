
export type StatutPlan =
  'BROUILLON' | 'ACTIF' | 'TERMINE' | 'ANNULE';

export type TypeRepas =
  'PETIT_DEJEUNER' | 'DEJEUNER' | 'DINER' | 'COLLATION';

export interface RepasPlanifie {
  id: number;
  planId: number;
  nomRepas: string;
  typeRepas: TypeRepas;
  description: string;
  caloriesEstimees: number;
  heurePrevue: string;
}

export interface PlanNutritionnel {
  id: number;
  patientId: number;
  nutritionistId: number;
  titre: string;
  description: string;
  dateDebut: string;
  dateFin: string;
  objectifNutritionnel: string;
  statut: StatutPlan;
  repas: RepasPlanifie[];
}

export type PlanRequest = Omit<
  PlanNutritionnel, 'id' | 'repas'
>;

export type RepasRequest = Omit<
  RepasPlanifie, 'id' | 'planId'
>;
