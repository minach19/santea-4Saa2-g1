
export interface SymptomeQuotidienRequest {
  userId: number;
  journeeSanteId?: number;
  symptomeId: number;
  intensite: string;
  date: string;
}
