
import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

interface Symptome {
  id: number;
  nom: string;
  description: string;
  date: string;
  gravite: 'FAIBLE' | 'MOYENNE' | 'ELEVEE';
  status: 'ACTIF' | 'TERMINE';
}

@Component({
  selector: 'app-symptoms',
  standalone: true,
  imports: [
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './symptoms.html',
  styleUrl: './symptoms.scss'
})
export class Symptoms {

  symptomes: Symptome[] = [
    {
      id: 1,
      nom: 'Maux de tête',
      description: 'Douleur légère au niveau du front.',
      date: '30/11/2026',
      gravite: 'FAIBLE',
      status: 'ACTIF'
    },
    {
      id: 2,
      nom: 'Fatigue',
      description: 'Sensation de fatigue depuis quelques jours.',
      date: '28/11/2026',
      gravite: 'MOYENNE',
      status: 'ACTIF'
    },
    {
      id: 3,
      nom: 'Douleur abdominale',
      description: 'Douleur passagère après le repas.',
      date: '20/11/2026',
      gravite: 'FAIBLE',
      status: 'TERMINE'
    }
  ];

  get symptomesActifs(): number {
    return this.symptomes.filter(
      symptome => symptome.status === 'ACTIF'
    ).length;
  }

  get symptomesTermines(): number {
    return this.symptomes.filter(
      symptome => symptome.status === 'TERMINE'
    ).length;
  }

}
