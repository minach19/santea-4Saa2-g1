
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import {
  RendezVousService,
  RendezVous
} from '../../../core/services/rendez-vous.service';

import { UserService } from '../../../core/services/user.service';

export interface RendezVousDetails {
  rendezVous: RendezVous;
  consultation: any | null;
}

type TypeProfessionnel = 'MEDECIN' | 'NUTRITIONNISTE';

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [
    FormsModule,
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './appointments.html',
  styleUrl: './appointments.scss'
})
export class Appointments implements OnInit {

  private rendezVousService = inject(RendezVousService);
  private userService = inject(UserService);
  private cdr = inject(ChangeDetectorRef);

  patientId: number | null = null;

  rendezVous: RendezVous[] = [];

  afficherFormulaire = false;
  chargement = false;
  modeModification = false;
  rendezVousEnModificationId: string | null = null;

  afficherDetails = false;
  detailsRendezVous: RendezVousDetails | null = null;

  messageErreur = '';
  messageSucces = '';

  nouveauRendezVous: {
    typeProfessionnel: TypeProfessionnel;
    doctorId: string;
    nutritionistId: string;
    dateRendezVous: string;
    heureDebut: string;
    heureFin: string;
    motif: string;
  } = this.creerFormulaireVide();

  private creerFormulaireVide() {
    return {
      typeProfessionnel: 'MEDECIN' as TypeProfessionnel,
      doctorId: '',
      nutritionistId: '',
      dateRendezVous: '',
      heureDebut: '',
      heureFin: '',
      motif: ''
    };
  }

  get nombreEnAttente(): number {
    return this.rendezVous.filter(
      r => r.status === 'PENDING'
    ).length;
  }

  get nombreConfirmes(): number {
    return this.rendezVous.filter(
      r => r.status === 'CONFIRMED'
    ).length;
  }

  ngOnInit(): void {
    this.userService.getMe().subscribe({
      next: (user) => {
        this.patientId = user.id;
        console.log('Patient connecté :', user);
        this.chargerRendezVous();
      },
      error: (error) => {
        console.error('Erreur de récupération du patient :', error);
        this.messageErreur =
          'Impossible de récupérer le patient connecté.';
        this.cdr.markForCheck();
      }
    });
  }

  chargerRendezVous(): void {
    if (this.patientId === null) {
      return;
    }

    this.rendezVousService.getByPatient(this.patientId).subscribe({
      next: (data) => {
        console.log('Rendez-vous reçus :', data);
        this.rendezVous = data;
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur de chargement :', error);
        this.messageErreur = 'Impossible de charger les rendez-vous.';
        this.cdr.markForCheck();
      }
    });
  }

  reinitialiserFormulaire(): void {
    this.nouveauRendezVous = this.creerFormulaireVide();
  }

  ouvrirFormulaire(): void {
    this.reinitialiserFormulaire();
    this.modeModification = false;
    this.rendezVousEnModificationId = null;
    this.afficherFormulaire = true;
    this.messageErreur = '';
    this.messageSucces = '';
  }

  fermerFormulaire(): void {
    this.afficherFormulaire = false;
    this.modeModification = false;
    this.rendezVousEnModificationId = null;
    this.messageErreur = '';
    this.reinitialiserFormulaire();
  }

  ouvrirModification(rdv: RendezVous): void {
    if (!rdv.id) {
      this.messageErreur = 'Identifiant du rendez-vous introuvable.';
      return;
    }

    this.modeModification = true;
    this.rendezVousEnModificationId = rdv.id;

    const estNutritionniste = !!rdv.nutritionistId;

    this.nouveauRendezVous = {
      typeProfessionnel: estNutritionniste
        ? 'NUTRITIONNISTE'
        : 'MEDECIN',
      doctorId: rdv.doctorId || '',
      nutritionistId: rdv.nutritionistId || '',
      dateRendezVous: rdv.dateRendezVous,
      heureDebut: rdv.heureDebut,
      heureFin: rdv.heureFin,
      motif: rdv.motif
    };

    this.messageErreur = '';
    this.messageSucces = '';
    this.afficherFormulaire = true;
  }

enregistrerRendezVous(): void {
  if (this.patientId === null) {
    this.messageErreur = 'Patient non identifié.';
    return;
  }

  // Récupérer l'identifiant du médecin ou du nutritionniste
  const professionnelId =
    this.nouveauRendezVous.typeProfessionnel === 'MEDECIN'
      ? this.nouveauRendezVous.doctorId
      : this.nouveauRendezVous.nutritionistId;

  // Convertir l'identifiant en chaîne avant d'utiliser trim()
  const identifiant = String(professionnelId ?? '').trim();

  if (
    !identifiant ||
    !this.nouveauRendezVous.dateRendezVous ||
    !this.nouveauRendezVous.heureDebut ||
    !this.nouveauRendezVous.heureFin ||
    !this.nouveauRendezVous.motif.trim()
  ) {
    this.messageErreur = 'Veuillez remplir tous les champs.';
    return;
  }

  if (
    this.nouveauRendezVous.heureFin <=
    this.nouveauRendezVous.heureDebut
  ) {
    this.messageErreur =
      'L’heure de fin doit être après l’heure de début.';
    return;
  }

  const donnees: RendezVous = {
    patientId: String(this.patientId),

    doctorId:
      this.nouveauRendezVous.typeProfessionnel === 'MEDECIN'
        ? identifiant
        : undefined,

    nutritionistId:
      this.nouveauRendezVous.typeProfessionnel === 'NUTRITIONNISTE'
        ? identifiant
        : undefined,

    dateRendezVous: this.nouveauRendezVous.dateRendezVous,
    heureDebut: this.nouveauRendezVous.heureDebut,
    heureFin: this.nouveauRendezVous.heureFin,
    motif: this.nouveauRendezVous.motif.trim(),

    status: this.modeModification
      ? (
          this.rendezVous.find(
            r => r.id === this.rendezVousEnModificationId
          )?.status || 'PENDING'
        )
      : 'PENDING'
  };

  this.chargement = true;
  this.messageErreur = '';
  this.messageSucces = '';

  // MODIFICATION
  if (this.modeModification && this.rendezVousEnModificationId) {
    this.rendezVousService.update(
      this.rendezVousEnModificationId,
      donnees
    ).subscribe({
      next: (response) => {
        console.log('Rendez-vous modifié :', response);

        this.chargement = false;
        this.messageSucces =
          'Votre rendez-vous a été modifié avec succès.';

        this.fermerFormulaire();
        this.chargerRendezVous();
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur de modification :', error);

        this.chargement = false;
        this.messageErreur =
          error.error?.erreur ||
          error.error?.message ||
          'Erreur lors de la modification du rendez-vous.';

        this.cdr.markForCheck();
      }
    });

  } else {
    // CREATION
    this.rendezVousService.create(donnees).subscribe({
      next: (response) => {
        console.log('Rendez-vous créé :', response);

        this.chargement = false;
        this.messageSucces =
          'Votre rendez-vous a été créé avec succès.';

        this.fermerFormulaire();
        this.chargerRendezVous();
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur de création :', error);

        this.chargement = false;
        this.messageErreur =
          error.error?.erreur ||
          error.error?.message ||
          'Erreur lors de la création du rendez-vous.';

        this.cdr.markForCheck();
      }
    });
  }
}

  supprimerRendezVous(id: string): void {
    const confirmation = window.confirm(
      'Voulez-vous vraiment supprimer ce rendez-vous ?'
    );

    if (!confirmation) {
      return;
    }

    this.messageErreur = '';
    this.messageSucces = '';

    this.rendezVousService.delete(id).subscribe({
      next: () => {
        this.messageSucces =
          'Le rendez-vous a été supprimé avec succès.';

        this.chargerRendezVous();
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur de suppression :', error);

        this.messageErreur =
          error.error?.message ||
          'Impossible de supprimer ce rendez-vous.';

        this.cdr.markForCheck();
      }
    });
  }

  voirDetails(id: string): void {
    this.messageErreur = '';

    this.rendezVousService.getDetails(id).subscribe({
      next: (data) => {
        console.log('Détails du rendez-vous :', data);

        this.detailsRendezVous = data;
        this.afficherDetails = true;

        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur de chargement des détails :', error);

        this.messageErreur =
          'Impossible de charger les détails du rendez-vous.';

        this.cdr.markForCheck();
      }
    });
  }

  fermerDetails(): void {
    this.afficherDetails = false;
    this.detailsRendezVous = null;
  }
}
