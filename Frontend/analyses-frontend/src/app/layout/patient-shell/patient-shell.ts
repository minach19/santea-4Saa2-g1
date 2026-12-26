import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AREA_MODULES } from '../../core/nav/areas';
import { NavState } from '../../core/nav/nav-state';
import { PaletteService } from '../../core/ui/palette.service';
import { ThemeService } from '../../core/ui/theme.service';
import { PatientData } from '../../features/patient/data/patient-data';
import { MikuBouton } from '../../features/miku/miku-bouton';
import { IconComponent, iconCssUrl } from '../../shared/ui/icon';
import { LogoComponent } from '../../shared/ui/logo';
import { ReliefDirective } from '../../shared/ui/scene3d/relief.directive';
import { ModuleSwitcherComponent } from '../module-switcher';
import { NotificationsBellComponent } from '../notifications-bell';
import { ProfileMenuComponent } from '../profile-menu';

@Component({
  selector: 'app-patient-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent, MikuBouton, ModuleSwitcherComponent, NotificationsBellComponent, ProfileMenuComponent, ReliefDirective],
  templateUrl: './patient-shell.html',
  styleUrl: './patient-shell.css',
  host: { class: 'pt' },
})
export class PatientShell {
  protected readonly theme = inject(ThemeService);
  protected readonly palette = inject(PaletteService);
  private readonly data = inject(PatientData);
  private readonly router = inject(Router);

  private readonly nav = inject(NavState);
  /** Modules de l'espace patient (liens principaux de la barre du haut). */
  protected readonly modules = AREA_MODULES.patient;
  protected readonly current = computed(() => this.nav.currentModule('patient'));
  protected readonly moduleIcon = computed(() => iconCssUrl(this.current()?.icon ?? 'heart'));
  /** Pages du module actif (sous-barre et barre d'onglets mobile). */
  protected readonly items = computed(() => this.current()?.items ?? []);

  protected focusMain(main: HTMLElement, event: Event): void {
    event.preventDefault();
    main.focus();
  }

  protected async signOut(): Promise<void> {
    await this.data.endSession();
    await this.router.navigate(['/connexion']);
  }
}
