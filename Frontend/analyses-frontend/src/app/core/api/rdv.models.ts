/** Valeurs réelles de StatusRendezVous (appointment-service). */
export type StatusRendezVous = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export const RDV_STATUSES: readonly StatusRendezVous[] = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];

/** GET /api/rendezvous, /{id}, /patient/{id}, /medecin/{id}, /statut/{status}. Les ids utilisateur sont des chaînes. */
export interface RendezVous {
  id: string;
  patientId: string;
  doctorId: string;
  /** AAAA-MM-JJ */
  dateRendezVous: string;
  /** HH:mm */
  heureDebut: string;
  heureFin: string;
  motif: string;
  status: StatusRendezVous;
}

/** Corps de POST et PUT /api/rendezvous (la date doit être strictement future). */
export interface RendezVousRequest {
  patientId: string;
  doctorId: string;
  dateRendezVous: string;
  heureDebut: string;
  heureFin: string;
  motif: string;
}

export interface Consultation {
  id: string;
  rendezVousId: string;
  diagnostic: string;
  observations: string | null;
  recommandations: string | null;
  /** Texte libre côté backend. */
  dateConsultation: string;
  /** Minutes */
  duree: number;
}

/** Corps de POST et PUT /api/consultations. */
export interface ConsultationRequest {
  rendezVousId: string;
  diagnostic: string;
  observations: string | null;
  recommandations: string | null;
  dateConsultation: string;
  duree: number;
}

/** GET /api/rendezvous/{id}/details */
export interface RendezVousDetails {
  rendezVous: RendezVous;
  consultation: Consultation | null;
}
