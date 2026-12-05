
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

interface Nutritionist {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  role: string;
}

interface PlanNutritionnel {
  id: number;
  patientId: number;
  nutritionistId: number;
  titre: string;
  statut: string;
  dateDebut: string;
  dateFin: string;
}

interface RendezVous {
  id: string;
  patientId: string;
  nutritionistId: string;
  dateRendezVous: string;
  heureDebut: string;
  heureFin: string;
  motif: string;
  status: string;
}

@Component({
  selector: 'app-nutritionist-dashboard',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class NutritionistDashboard implements OnInit {

  private apiUrl = 'http://localhost:8089/api';

  nutritionist: Nutritionist | null = null;

  plans: PlanNutritionnel[] = [];
  consultations: RendezVous[] = [];

  loading = true;
  erreurProfil = '';
  erreurPlans = '';
  erreurConsultations = '';

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.chargerDashboard();
  }

  // Récupérer le profil puis les données du nutritionniste
  chargerDashboard(): void {
    this.loading = true;

    this.http.get<Nutritionist>(`${this.apiUrl}/users/me`)
      .subscribe({
        next: user => {
          this.nutritionist = user;

          // Charger les plans nutritionnels depuis MySQL
          this.http.get<PlanNutritionnel[]>(
            `${this.apiUrl}/plans/nutritionniste/${user.id}`
          ).subscribe({
            next: data => {
              this.plans = data ?? [];
              this.erreurPlans = '';
              this.loading = false;
            },
            error: err => {
              console.error('Erreur chargement des plans :', err);
              this.erreurPlans = 'Impossible de charger les plans.';
              this.loading = false;
            }
          });

          // Charger les rendez-vous depuis MongoDB
          this.http.get<RendezVous[]>(
            `${this.apiUrl}/rendezvous/nutritionniste/${user.id}`
          ).subscribe({
            next: data => {
              this.consultations = data ?? [];
              this.erreurConsultations = '';
            },
            error: err => {
              console.error('Erreur chargement des consultations :', err);
              this.erreurConsultations = 'Impossible de charger les consultations.';
            }
          });
        },
        error: err => {
          console.error('Erreur récupération du profil :', err);
          this.erreurProfil = 'Impossible de récupérer votre profil.';
          this.loading = false;
        }
      });
  }

  // Nombre de patients distincts suivis
  get totalPatients(): number {
    const patients = new Set<string>();

    this.plans.forEach(plan => {
      if (plan.patientId !== null && plan.patientId !== undefined) {
        patients.add(String(plan.patientId));
      }
    });

    this.consultations.forEach(rdv => {
      if (rdv.patientId) {
        patients.add(String(rdv.patientId));
      }
    });

    return patients.size;
  }

  // Nombre total de plans
  get totalPlans(): number {
    return this.plans.length;
  }

  // Nombre de consultations cette semaine
  get consultationsCetteSemaine(): number {
    const maintenant = new Date();

    const debut = new Date(maintenant);
    debut.setHours(0, 0, 0, 0);

    const jour = debut.getDay();
    const decalage = jour === 0 ? 6 : jour - 1;
    debut.setDate(debut.getDate() - decalage);

    const fin = new Date(debut);
    fin.setDate(fin.getDate() + 7);

    return this.consultations.filter(rdv => {
      const date = new Date(`${rdv.dateRendezVous}T00:00:00`);

      return date >= debut &&
        date < fin &&
        rdv.status?.toUpperCase() !== 'CANCELLED';
    }).length;
  }

  // Nombre de plans actuellement actifs
  get plansActifs(): number {
    return this.plans.filter(
      plan => plan.statut?.toUpperCase() === 'ACTIF'
    ).length;
  }

  // Prochaines consultations à venir
  get prochainesConsultations(): RendezVous[] {
    const maintenant = new Date();

    return this.consultations
      .filter(rdv => {
        const dateHeure = this.getDateHeure(rdv);

        const statut = rdv.status?.toUpperCase();

        return dateHeure >= maintenant &&
          statut !== 'CANCELLED' &&
          statut !== 'COMPLETED';
      })
      .sort((a, b) =>
        this.getDateHeure(a).getTime() -
        this.getDateHeure(b).getTime()
      )
      .slice(0, 3);
  }

  // Convertir date + heure en Date
  getDateHeure(rdv: RendezVous): Date {
    return new Date(
      `${rdv.dateRendezVous}T${rdv.heureDebut}:00`
    );
  }

  // Afficher l'identifiant du patient
  getPatientLabel(rdv: RendezVous): string {
    return `Patient ${rdv.patientId}`;
  }

  // Message si aucune consultation
  get aucuneConsultation(): boolean {
    return !this.loading &&
      !this.erreurConsultations &&
      this.prochainesConsultations.length === 0;
  }
}
