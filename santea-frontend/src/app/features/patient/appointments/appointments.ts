
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import {
  RendezVousService,
  RendezVous
} from '../../../core/services/rendez-vous.service';

import { UserService } from '../../../core/services/user.service';
import { GoogleCalendarService } from '../../../core/services/google-calendar.service';
import { ProfessionnelOption } from '../../../core/models/user';

export interface RendezVousDetails {
  rendezVous: RendezVous;
  consultation: any | null;
}

type TypeProfessionnel = 'MEDECIN' | 'NUTRITIONNISTE';

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [
    CommonModule,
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
  private googleCalendarService = inject(GoogleCalendarService);
  private cdr = inject(ChangeDetectorRef);

  patientId: number | null = null;

  rendezVous: RendezVous[] = [];
  professionnels: ProfessionnelOption[] = [];
  chargementProfessionnels = false;
  erreurProfessionnels = '';

  afficherFormulaire = false;
  chargement = false;
  modeModification = false;
  rendezVousEnModificationId: string | null = null;

  afficherDetails = false;
  detailsRendezVous: RendezVousDetails | null = null;
  private requeteProfessionnels = 0;

  messageErreur = '';
  messageSucces = '';
  googleCalendarConnected = false;
  googleCalendarLoading = false;
  googleCalendarMessage = '';
  googleCalendarMessageType: 'success' | 'error' = 'success';

  nouveauRendezVous: {
    typeProfessionnel: TypeProfessionnel;
    doctorId: string;
    nutritionistId: string;
    dateRendezVous: string;
    heureDebut: string;
    motif: string;
  } = this.creerFormulaireVide();

  private creerFormulaireVide() {
    return {
      typeProfessionnel: 'MEDECIN' as TypeProfessionnel,
      doctorId: '',
      nutritionistId: '',
      dateRendezVous: '',
      heureDebut: '',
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
    this.lireRetourGoogleCalendar();
    this.userService.getMe().subscribe({
      next: (user) => {
        this.patientId = user.id;
        console.log('Patient connecté :', user);
        this.chargerRendezVous();
        this.chargerStatutGoogleCalendar();
      },
      error: (error) => {
        console.error('Erreur de récupération du patient :', error);
        this.messageErreur =
          'Impossible de récupérer le patient connecté.';
        this.cdr.markForCheck();
      }
    });
  }

  connecterGoogleCalendar(): void {
    this.googleCalendarLoading = true;
    this.googleCalendarMessage = '';
    this.googleCalendarService.getAuthorizationUrl().subscribe({
      next: ({ authorizationUrl }) => window.location.assign(authorizationUrl),
      error: (error) => {
        this.googleCalendarLoading = false;
        this.googleCalendarMessage =
          error.error?.detail ||
          error.error?.message ||
          'Impossible de démarrer la connexion à Google Calendar.';
        this.googleCalendarMessageType = 'error';
        this.cdr.markForCheck();
      }
    });
  }

  deconnecterGoogleCalendar(): void {
    this.googleCalendarLoading = true;
    this.googleCalendarMessage = '';
    this.googleCalendarService.disconnect().subscribe({
      next: ({ googleAccessRevoked }) => {
        this.googleCalendarConnected = false;
        this.googleCalendarLoading = false;
        this.googleCalendarMessage = googleAccessRevoked
          ? 'Google Calendar a été déconnecté et son autorisation révoquée.'
          : 'La liaison a été supprimée de SANTEA. Révoquez aussi l’accès SANTEA dans les paramètres de votre compte Google.';
        this.googleCalendarMessageType = googleAccessRevoked
          ? 'success'
          : 'error';
        this.cdr.markForCheck();
      },
      error: (error) => {
        this.googleCalendarLoading = false;
        this.googleCalendarMessage =
          error.error?.detail ||
          error.error?.erreur ||
          error.error?.message ||
          (error.status === 401
            ? 'Votre session SANTEA a expiré. Reconnectez-vous puis réessayez.'
            : error.status === 403
              ? 'Le compte Google Calendar ne peut pas être géré avec ce profil.'
              : error.status
                ? `La déconnexion a échoué (HTTP ${error.status}).`
                : '') ||
          'Impossible de déconnecter Google Calendar.';
        this.googleCalendarMessageType = 'error';
        this.cdr.markForCheck();
      }
    });
  }

  private chargerStatutGoogleCalendar(): void {
    this.googleCalendarService.getStatus().subscribe({
      next: ({ connected }) => {
        this.googleCalendarConnected = connected;
        if (connected) {
          this.googleCalendarLoading = true;
          this.googleCalendarService.synchronizeAppointments().subscribe({
            next: ({ synchronizedCount }) => {
              this.googleCalendarLoading = false;
              if (synchronizedCount > 0) {
                this.googleCalendarMessage =
                  `${synchronizedCount} rendez-vous ont été synchronisés avec Google Calendar.`;
                this.googleCalendarMessageType = 'success';
                this.chargerRendezVous();
              }
              this.cdr.markForCheck();
            },
            error: (error) => {
              this.googleCalendarLoading = false;
              this.googleCalendarMessage = error.error?.detail ||
                error.error?.erreur ||
                error.error?.message ||
                (error.status === 401
                  ? 'Votre session SANTEA a expiré. Reconnectez-vous puis réessayez.'
                  : error.status === 403
                    ? 'SANTEA a refusé cette synchronisation. Vérifiez que vous êtes connecté avec un compte patient.'
                    : error.status
                      ? `La synchronisation a échoué (HTTP ${error.status}). Réessayez après actualisation.`
                      : 'Le compte est connecté, mais la synchronisation des rendez-vous a échoué.');
              this.googleCalendarMessageType = 'error';
              this.cdr.markForCheck();
            }
          });
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.googleCalendarMessage =
          'Impossible de vérifier le statut de Google Calendar.';
        this.googleCalendarMessageType = 'error';
        this.cdr.markForCheck();
      }
    });
  }

  private lireRetourGoogleCalendar(): void {
    const params = new URLSearchParams(window.location.search);
    const result = params.get('googleCalendar');
    if (!result) {
      return;
    }

    if (result === 'connected') {
      this.googleCalendarConnected = true;
      this.googleCalendarMessage =
        'Votre compte Google Calendar est connecté.';
      this.googleCalendarMessageType = 'success';
    } else if (result === 'denied') {
      this.googleCalendarMessage =
        'La connexion à Google Calendar a été refusée.';
      this.googleCalendarMessageType = 'error';
    } else {
      this.googleCalendarMessage =
        params.get('googleCalendarMessage') ||
        'La connexion à Google Calendar a échoué.';
      this.googleCalendarMessageType = 'error';
    }

    params.delete('googleCalendar');
    params.delete('googleCalendarMessage');
    const query = params.toString();
    window.history.replaceState(
      {},
      document.title,
      `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
    );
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
    this.chargerProfessionnels(this.nouveauRendezVous.typeProfessionnel);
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
      motif: rdv.motif
    };

    this.messageErreur = '';
    this.messageSucces = '';
    this.afficherFormulaire = true;
    this.chargerProfessionnels(this.nouveauRendezVous.typeProfessionnel);
  }

  changerTypeProfessionnel(type: TypeProfessionnel): void {
    this.nouveauRendezVous.typeProfessionnel = type;
    this.nouveauRendezVous.doctorId = '';
    this.nouveauRendezVous.nutritionistId = '';
    this.chargerProfessionnels(type);
  }

  private chargerProfessionnels(type: TypeProfessionnel): void {
    const requeteId = ++this.requeteProfessionnels;
    this.chargementProfessionnels = true;
    this.professionnels = [];
    this.erreurProfessionnels = '';

    const requete = type === 'MEDECIN'
      ? this.userService.getMedecins()
      : this.userService.getNutritionnistes();

    requete.subscribe({
      next: (professionnels) => {
        if (requeteId !== this.requeteProfessionnels) {
          return;
        }
        this.professionnels = professionnels;
        this.chargementProfessionnels = false;
        this.cdr.markForCheck();
      },
      error: (error) => {
        if (requeteId !== this.requeteProfessionnels) {
          return;
        }
        console.error('Erreur de chargement des professionnels :', error);
        this.erreurProfessionnels = type === 'MEDECIN'
          ? 'Impossible de charger la liste des médecins.'
          : 'Impossible de charger la liste des nutritionnistes.';
        this.chargementProfessionnels = false;
        this.cdr.markForCheck();
      }
    });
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
    !this.nouveauRendezVous.motif.trim()
  ) {
    this.messageErreur = 'Veuillez remplir tous les champs.';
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
        this.messageSucces = response.googleCalendarEventId
          ? 'Votre rendez-vous a été créé et ajouté à Google Calendar.'
          : 'Votre rendez-vous a été créé avec succès.';
        if (response.googleCalendarSyncFailed) {
          this.googleCalendarMessage =
            'Le rendez-vous est créé, mais son ajout à Google Calendar a échoué. Une reconnexion permettra de réessayer.';
          this.googleCalendarMessageType = 'error';
        }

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
