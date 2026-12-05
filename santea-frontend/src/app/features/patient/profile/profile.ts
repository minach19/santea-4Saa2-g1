
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

import { UserService } from '../../../core/services/user.service';
import { User } from '../../../core/models/user';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.scss'
})
export class Profile implements OnInit {

  private userService = inject(UserService);
  private cdr = inject(ChangeDetectorRef);

  patient: User | null = null;

  loading = false;
  erreur = '';

  ngOnInit(): void {
    this.chargerProfil();
  }

  chargerProfil(): void {
    this.loading = true;
    this.erreur = '';

    this.userService.getMe().subscribe({
      next: (user) => {
        this.patient = user;
        this.loading = false;
        this.cdr.markForCheck();

        console.log('Profil du patient connecté :', user);
      },
      error: (err) => {
        console.error('Erreur récupération profil :', err);
        this.erreur = 'Impossible de récupérer votre profil.';
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }
}
