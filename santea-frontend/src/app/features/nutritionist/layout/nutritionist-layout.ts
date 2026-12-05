
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';

@Component({
  selector: 'app-nutritionist-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    MatIconModule
  ],
  templateUrl: './nutritionist-layout.html',
  styleUrl: './nutritionist-layout.scss'
})
export class NutritionistLayout implements OnInit {

  private authService = inject(AuthService);
  private userService = inject(UserService);
  private cdr = inject(ChangeDetectorRef);

  nutritionistName = '';
  email = '';

  ngOnInit(): void {
    this.userService.getMe().subscribe({
      next: user => {
        this.nutritionistName =
          `${user.prenom ?? ''} ${user.nom ?? ''}`.trim();

        this.email = user.email ?? '';

        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Erreur récupération profil nutritionniste', error);
      }
    });
  }

  async logout(): Promise<void> {
    await this.authService.logout();
  }
}
