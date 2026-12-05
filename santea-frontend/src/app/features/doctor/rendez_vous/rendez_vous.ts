
import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  RendezVousService,
  RendezVous
} from '../../../core/services/rendez-vous.service';

import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-doctor-rendez-vous',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './rendez_vous.html',
  styleUrl: './rendez_vous.scss'
})
export class DoctorRendezVous implements OnInit {

  private userService = inject(UserService);
  private rendezVousService = inject(RendezVousService);
  private cdr = inject(ChangeDetectorRef);

  rendezVous: RendezVous[] = [];

  chargement = true;
  erreur = '';
  erreurAction = '';
  messageSucces = '';

  actionEnCours: string | null = null;

  ngOnInit(): void {
    this.chargerRendezVous();
  }

  chargerRendezVous(): void {

    this.chargement = true;
    this.erreur = '';

    this.userService.getMe().subscribe({

      next: (user) => {

        console.log('Médecin connecté :', user);

        this.rendezVousService.getByDoctor(user.id).subscribe({

          next: (data) => {

            this.rendezVous = (data ?? []).sort((a, b) => {
              const dateA = `${a.dateRendezVous} ${a.heureDebut}`;
              const dateB = `${b.dateRendezVous} ${b.heureDebut}`;

              return dateA.localeCompare(dateB);
            });

            this.chargement = false;
            this.cdr.detectChanges();
          },

          error: (error) => {
            console.error('Erreur rendez-vous :', error);
            this.erreur = 'Impossible de charger les rendez-vous.';
            this.chargement = false;
            this.cdr.detectChanges();
          }
        });
      },

      error: (error) => {
        console.error('Erreur profil médecin :', error);
        this.erreur = 'Impossible de récupérer le profil du médecin.';
        this.chargement = false;
        this.cdr.detectChanges();
      }
    });
  }

  peutConfirmer(rdv: RendezVous): boolean {
    return rdv.status?.toUpperCase() === 'PENDING';
  }

  peutAnnuler(rdv: RendezVous): boolean {
    const status = rdv.status?.toUpperCase();
    return status === 'PENDING' || status === 'CONFIRMED';
  }

  confirmerRendezVous(rdv: RendezVous): void {

    if (!rdv.id || !this.peutConfirmer(rdv)) return;

    this.actionEnCours = rdv.id;
    this.erreurAction = '';
    this.messageSucces = '';

    this.rendezVousService.confirm(rdv.id).subscribe({

      next: (data) => {
        this.mettreAJourRendezVous(rdv.id!, data, 'CONFIRMED');
        this.messageSucces = 'Le rendez-vous a été confirmé.';
        this.actionEnCours = null;
        this.cdr.detectChanges();
      },

      error: (error) => {
        console.error('Erreur confirmation :', error);
        this.erreurAction = 'Impossible de confirmer ce rendez-vous.';
        this.actionEnCours = null;
        this.cdr.detectChanges();
      }
    });
  }

  annulerRendezVous(rdv: RendezVous): void {

    if (!rdv.id || !this.peutAnnuler(rdv)) return;

    if (!window.confirm('Voulez-vous vraiment annuler ce rendez-vous ?')) {
      return;
    }

    this.actionEnCours = rdv.id;
    this.erreurAction = '';
    this.messageSucces = '';

    this.rendezVousService.cancel(rdv.id).subscribe({

      next: (data) => {
        this.mettreAJourRendezVous(rdv.id!, data, 'CANCELLED');
        this.messageSucces = 'Le rendez-vous a été annulé.';
        this.actionEnCours = null;
        this.cdr.detectChanges();
      },

      error: (error) => {
        console.error('Erreur annulation :', error);
        this.erreurAction = 'Impossible d’annuler ce rendez-vous.';
        this.actionEnCours = null;
        this.cdr.detectChanges();
      }
    });
  }

  private mettreAJourRendezVous(
    id: string,
    data: RendezVous,
    statutParDefaut: string
  ): void {

    this.rendezVous = this.rendezVous.map(rdv => {

      if (rdv.id === id) {
        return {
          ...rdv,
          ...data,
          status: data?.status ?? statutParDefaut
        };
      }

      return rdv;
    });
  }

  supprimerRendezVous(rdv: RendezVous): void {

    if (!rdv.id) {
      this.erreurAction = 'Identifiant du rendez-vous introuvable.';
      return;
    }

    if (!window.confirm(
      'Voulez-vous vraiment supprimer définitivement ce rendez-vous ?'
    )) {
      return;
    }

    this.actionEnCours = rdv.id;
    this.erreurAction = '';
    this.messageSucces = '';

    this.rendezVousService.delete(rdv.id).subscribe({

      next: () => {
        this.rendezVous = this.rendezVous.filter(
          item => item.id !== rdv.id
        );

        this.messageSucces = 'Le rendez-vous a été supprimé.';
        this.actionEnCours = null;
        this.cdr.detectChanges();
      },

      error: (error) => {
        console.error('Erreur suppression :', error);
        this.erreurAction = 'Impossible de supprimer ce rendez-vous.';
        this.actionEnCours = null;
        this.cdr.detectChanges();
      }
    });
  }

  getStatutLabel(status: string): string {

    switch (status?.toUpperCase()) {
      case 'PENDING':
        return 'En attente';
      case 'CONFIRMED':
        return 'Confirmé';
      case 'CANCELLED':
        return 'Annulé';
      case 'COMPLETED':
        return 'Terminé';
      default:
        return status || 'Non défini';
    }
  }

  getStatutClass(status: string): string {
    return status?.toLowerCase() || 'unknown';
  }
}
