
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';

import { switchMap, finalize } from 'rxjs';

import {
  RendezVousService,
  RendezVous
} from '../../../core/services/rendez-vous.service';

import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-nutritionist-consultations',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule
  ],
  templateUrl: './consultations.html',
  styleUrl: './consultations.scss'
})
export class NutritionistConsultations implements OnInit {

  private userService = inject(UserService);
  private rendezVousService = inject(RendezVousService);
  private cdr = inject(ChangeDetectorRef);

  consultations: RendezVous[] = [];

  chargement = true;
  erreur = '';

  rendezVousEnCours: string | null = null;

  // Modale de modification
  consultationEnModification: RendezVous | null = null;
  erreurFormulaire = '';

  formulaire = {
    patientId: '',
    dateRendezVous: '',
    heureDebut: '',
    heureFin: '',
    motif: ''
  };

  ngOnInit(): void {
    this.chargerConsultations();
  }

  // =====================================
  // CHARGEMENT DES RENDEZ-VOUS
  // =====================================

  chargerConsultations(): void {

    this.chargement = true;
    this.erreur = '';

    this.userService.getMe().pipe(
      switchMap(user =>
        this.rendezVousService.getByNutritionist(user.id)
      ),
      finalize(() => {
        this.chargement = false;
        this.cdr.detectChanges();
      })
    ).subscribe({

      next: data => {

        this.consultations = [...(data ?? [])].sort((a, b) =>
          new Date(`${a.dateRendezVous}T${a.heureDebut}`).getTime() -
          new Date(`${b.dateRendezVous}T${b.heureDebut}`).getTime()
        );

        this.cdr.detectChanges();
      },

      error: error => {

        console.error('Erreur chargement rendez-vous:', error);

        this.erreur =
          'Impossible de récupérer les consultations.';

        this.cdr.detectChanges();
      }
    });
  }

  // =====================================
  // CONFIRMER / ANNULER
  // =====================================

  modifierStatut(
    consultation: RendezVous,
    nouveauStatut: 'CONFIRMED' | 'CANCELLED'
  ): void {

    if (!consultation.id || consultation.status !== 'PENDING') {
      return;
    }

    const id = consultation.id;

    if (nouveauStatut === 'CANCELLED') {

      const confirmation = window.confirm(
        'Voulez-vous vraiment annuler ce rendez-vous ?'
      );

      if (!confirmation) {
        return;
      }
    }

    this.erreur = '';
    this.rendezVousEnCours = id;

    const requete = nouveauStatut === 'CONFIRMED'
      ? this.rendezVousService.confirm(id)
      : this.rendezVousService.cancel(id);

    requete.pipe(
      finalize(() => {
        this.rendezVousEnCours = null;
        this.cdr.detectChanges();
      })
    ).subscribe({

      next: rendezVousModifie => {

        const statutRetour =
          rendezVousModifie?.status ?? nouveauStatut;

        this.consultations = this.consultations.map(rdv =>
          rdv.id === id
            ? { ...rdv, status: statutRetour }
            : rdv
        );

        this.cdr.detectChanges();
      },

      error: error => {

        console.error('Erreur changement statut:', error);

        this.erreur =
          error?.error?.message ??
          'Impossible de modifier le statut du rendez-vous.';

        this.cdr.detectChanges();
      }
    });
  }

  // =====================================
  // OUVRIR LA MODALE
  // =====================================

  modifierConsultation(consultation: RendezVous): void {

    if (!consultation.id) {
      this.erreur = 'Identifiant du rendez-vous introuvable.';
      return;
    }

    if (
      consultation.status === 'CANCELLED' ||
      consultation.status === 'COMPLETED'
    ) {
      return;
    }

    this.erreur = '';
    this.erreurFormulaire = '';

    this.consultationEnModification = consultation;

    this.formulaire = {
      patientId: consultation.patientId ?? '',
      dateRendezVous: consultation.dateRendezVous ?? '',
      heureDebut: consultation.heureDebut ?? '',
      heureFin: consultation.heureFin ?? '',
      motif: consultation.motif ?? ''
    };
  }

  // =====================================
  // FERMER LA MODALE
  // =====================================

  fermerFormulaire(): void {

    if (this.rendezVousEnCours) {
      return;
    }

    this.consultationEnModification = null;
    this.erreurFormulaire = '';
  }

  // =====================================
  // ENREGISTRER MODIFICATION
  // =====================================

  enregistrerModification(): void {

    const consultation = this.consultationEnModification;

    if (!consultation?.id) {
      return;
    }

    this.erreurFormulaire = '';

    if (
      !this.formulaire.patientId.trim() ||
      !this.formulaire.dateRendezVous ||
      !this.formulaire.heureDebut ||
      !this.formulaire.heureFin ||
      !this.formulaire.motif.trim()
    ) {
      this.erreurFormulaire =
        'Veuillez remplir tous les champs.';
      return;
    }

    if (this.formulaire.heureFin <= this.formulaire.heureDebut) {
      this.erreurFormulaire =
        "L'heure de fin doit être après l'heure de début.";
      return;
    }

    const payload = {
      ...consultation,
      patientId: this.formulaire.patientId.trim(),
      dateRendezVous: this.formulaire.dateRendezVous,
      heureDebut: this.formulaire.heureDebut,
      heureFin: this.formulaire.heureFin,
      motif: this.formulaire.motif.trim()
    };

    this.erreur = '';
    this.rendezVousEnCours = consultation.id;

    this.rendezVousService.update(consultation.id, payload).pipe(
      finalize(() => {
        this.rendezVousEnCours = null;
        this.cdr.detectChanges();
      })
    ).subscribe({

      next: rendezVousModifie => {

        this.consultations = this.consultations.map(rdv =>
          rdv.id === consultation.id
            ? { ...rdv, ...payload, ...rendezVousModifie }
            : rdv
        );

        this.trierConsultations();

        this.consultationEnModification = null;
        this.erreurFormulaire = '';

        this.cdr.detectChanges();
      },

      error: error => {

        console.error('Erreur modification:', error);

        this.erreurFormulaire =
          error?.error?.message ??
          'Impossible de modifier le rendez-vous.';

        this.cdr.detectChanges();
      }
    });
  }

  // =====================================
  // SUPPRIMER
  // =====================================

  supprimerConsultation(consultation: RendezVous): void {

    if (!consultation.id) {
      return;
    }

    const confirmation = window.confirm(
      `Voulez-vous supprimer le rendez-vous du patient ${consultation.patientId} ?`
    );

    if (!confirmation) {
      return;
    }

    this.erreur = '';
    this.rendezVousEnCours = consultation.id;

    this.rendezVousService.delete(consultation.id).pipe(
      finalize(() => {
        this.rendezVousEnCours = null;
        this.cdr.detectChanges();
      })
    ).subscribe({

      next: () => {

        this.consultations = this.consultations.filter(
          rdv => rdv.id !== consultation.id
        );

        this.cdr.detectChanges();
      },

      error: error => {

        console.error('Erreur suppression:', error);

        this.erreur =
          error?.error?.message ??
          'Impossible de supprimer le rendez-vous.';

        this.cdr.detectChanges();
      }
    });
  }

  // =====================================
  // TRI
  // =====================================

  private trierConsultations(): void {

    this.consultations.sort((a, b) =>
      new Date(`${a.dateRendezVous}T${a.heureDebut}`).getTime() -
      new Date(`${b.dateRendezVous}T${b.heureDebut}`).getTime()
    );
  }

  // =====================================
  // STATISTIQUES
  // =====================================

  get totalConsultations(): number {
    return this.consultations.length;
  }

  get consultationsAVenir(): number {

    return this.consultations.filter(rdv => {

      const statut = rdv.status?.toUpperCase();

      const date = new Date(
        `${rdv.dateRendezVous}T${rdv.heureDebut}`
      );

      return (
        (statut === 'PENDING' || statut === 'CONFIRMED') &&
        date.getTime() >= Date.now()
      );
    }).length;
  }

  get consultationsTerminees(): number {

    return this.consultations.filter(
      rdv => rdv.status?.toUpperCase() === 'COMPLETED'
    ).length;
  }

  get consultationsCetteSemaine(): number {

    const maintenant = new Date();
    const debut = new Date(maintenant);

    debut.setHours(0, 0, 0, 0);

    const jour = debut.getDay();
    debut.setDate(debut.getDate() - (jour === 0 ? 6 : jour - 1));

    const fin = new Date(debut);
    fin.setDate(debut.getDate() + 7);

    return this.consultations.filter(rdv => {

      const date = new Date(rdv.dateRendezVous + 'T00:00:00');

      return date >= debut && date < fin;
    }).length;
  }

  // =====================================
  // STATUT
  // =====================================

  getStatutLabel(status: string): string {

    switch (status?.toUpperCase()) {
      case 'PENDING': return 'En attente';
      case 'CONFIRMED': return 'Confirmée';
      case 'COMPLETED': return 'Terminée';
      case 'CANCELLED': return 'Annulée';
      default: return status || 'Inconnu';
    }
  }

  getStatutClass(status: string): string {

    switch (status?.toUpperCase()) {
      case 'PENDING': return 'pending';
      case 'CONFIRMED': return 'upcoming';
      case 'COMPLETED': return 'completed';
      case 'CANCELLED': return 'cancelled';
      default: return '';
    }
  }
}
