
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [MatButtonModule],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {

  private authService = inject(AuthService);
  private userService = inject(UserService);
  private router = inject(Router);

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.redirigerSelonRole();
    }
  }

  
private redirigerSelonRole(): void {
  this.userService.getMe().subscribe({
    next: (user) => {
      console.log('Profil récupéré :', user);

      const role = user.role?.toUpperCase();

      if (role === 'PATIENT') {
        this.router.navigate(['/patient/dashboard']);

      } else if (role === 'MEDECIN' || role === 'DOCTOR') {
        this.router.navigate(['/doctor/dashboard']);

      } else if (
        role === 'NUTRITIONIST' ||
        role === 'NUTRITIONNISTE'
      ) {
        this.router.navigate(['/nutritionist/dashboard']);

      } else {
        console.error('Rôle non reconnu :', user.role);
      }
    },
    error: (error) => {
      console.error(
        'Erreur lors de la récupération du profil :',
        error
      );
    }
  });
}


  async onSubmit(): Promise<void> {
    try {
      await this.authService.login();
    } catch (error) {
      console.error('Erreur Keycloak :', error);
    }
  }
}
