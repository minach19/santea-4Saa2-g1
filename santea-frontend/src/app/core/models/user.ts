
export interface User {
  id: number;
  email: string;

  nom?: string;
  prenom?: string;
  telephone?: string;
  dateNaissance?: string;

  role?: string;
  statut?: string;
  specialite?: string;
}

export interface ProfessionnelOption {
  id: number;
  nom: string;
  prenom: string;
}
