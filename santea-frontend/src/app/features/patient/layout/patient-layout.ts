
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { User } from '../../../core/models/user';

@Component({
  selector: 'app-patient-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatIconModule
  ],
  templateUrl: './patient-layout.html',
  styleUrl: './- patient-layout.scss'
})

export class PatientLayout implements OnInit {

  private authService = inject(AuthService);
  private userService = inject(UserService);
  private cdr = inject(ChangeDetectorRef);

  patient: User | null = null;
  patientName = 'Patient';

  ngOnInit(): void {
    this.userService.getMe().subscribe({
      next: (user) => {
        this.patient = user;
        this.patientName =
          `${user.prenom ?? ''} ${user.nom ?? ''}`.trim() || user.email;

        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Erreur récupération patient :', error);
      }
    });
  }

  async seDeconnecter(): Promise<void> {
    try {
      await this.authService.logout();
    } catch (error) {
      console.error('Erreur lors de la déconnexion :', error);
    }
  }
}
