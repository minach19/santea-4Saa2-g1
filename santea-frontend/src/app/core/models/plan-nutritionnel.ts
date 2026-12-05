
export interface RepasPlanifie {
  id: number;
  planId: number;
  nomRepas: string;
  typeRepas: string;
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
  statut: string;
  repas: RepasPlanifie[];
}
