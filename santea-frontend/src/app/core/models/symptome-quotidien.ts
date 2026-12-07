
export interface SymptomeQuotidien {
  id?: number;
  userId: number;
  symptome: SymptomeList;
  intensite?: string;
  date: string;
  createdAt?: string;
}

export interface SymptomeList {
  id: number;
  nomSymptome?: string;
  description?: string;
}
