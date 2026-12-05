
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { HttpClient } from '@angular/common/http';

@Component({
  selector: 'app-mes-patients',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule
  ],
  templateUrl: './mes-patients.html',
  styleUrl: './mes-patients.scss'
})
export class MesPatients implements OnInit {

  patients: any[] = [];
  loading = false;
  errorMessage = '';
  recherche = '';

  private apiUrl = 'http://localhost:8089/api/users/me/patients';

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.chargerPatients();
  }

  get patientsFiltres(): any[] {
    const terme = this.recherche.toLowerCase().trim();

    if (!terme) {
      return this.patients;
    }

    return this.patients.filter(patient =>
      `${patient.nom || ''} ${patient.prenom || ''} ${patient.email || ''}`
        .toLowerCase()
        .includes(terme)
    );
  }

  initiales(patient: any): string {
    const prenom = patient.prenom || '';
    const nom = patient.nom || '';

    return (prenom.charAt(0) + nom.charAt(0)).toUpperCase() || '?';
  }

  chargerPatients(): void {
    this.loading = true;
    this.errorMessage = '';

    this.http.get<any[]>(this.apiUrl).subscribe({
      next: (data) => {
        this.patients = data || [];
        this.loading = false;

        console.log('Patients récupérés depuis MongoDB :', data);
      },
      error: (error) => {
        console.error('Erreur chargement patients :', error);
        this.errorMessage = 'Impossible de charger les patients.';
        this.loading = false;
      }
    });
  }
}
