import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NavState } from '../../core/nav/nav-state';
import { PaletteService } from '../../core/ui/palette.service';
import { ThemeService } from '../../core/ui/theme.service';
import { PatientData } from '../../features/patient/data/patient-data';
import { IconComponent } from '../../shared/ui/icon';
import { LogoComponent } from '../../shared/ui/logo';
import { ModuleSwitcherComponent } from '../module-switcher';

@Component({
  selector: 'app-patient-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent, ModuleSwitcherComponent],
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
  /** Pages du module actif (barre du haut et barre d'onglets mobile). */
  protected readonly items = computed(() => this.nav.currentModule('patient')?.items ?? []);

  protected focusMain(main: HTMLElement, event: Event): void {
    event.preventDefault();
    main.focus();
  }

  protected async signOut(): Promise<void> {
    await this.data.endSession();
    await this.router.navigate(['/connexion']);
  }
}
