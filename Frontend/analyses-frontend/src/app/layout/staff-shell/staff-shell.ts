import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AREA_MODULES, StaffArea } from '../../core/nav/areas';
import { AuthSession } from '../../core/session/auth-session';
import { PaletteService } from '../../core/ui/palette.service';
import { ThemeService } from '../../core/ui/theme.service';
import { IconComponent } from '../../shared/ui/icon';
import { LogoComponent } from '../../shared/ui/logo';
import { PulseLineComponent } from '../../shared/ui/pulse-line';
import { HealthChipComponent } from '../health-chip';
import { ModuleSwitcherComponent } from '../module-switcher';

@Component({
  selector: 'app-staff-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent, PulseLineComponent, HealthChipComponent, ModuleSwitcherComponent],
  templateUrl: './staff-shell.html',
  styleUrl: './staff-shell.css',
  host: { '(document:keydown.escape)': 'navOpen.set(false)' },
})
/** Coque des zones du personnel (administration, médecin) : barre latérale pilotée par la zone (donnée de route `area`). */
export class StaffShell {
  readonly area = input.required<StaffArea>();
  protected readonly theme = inject(ThemeService);
  protected readonly session = inject(AuthSession);
  protected readonly palette = inject(PaletteService);
  protected readonly modules = computed(() => AREA_MODULES[this.area()]);
  private readonly router = inject(Router);
  protected readonly navOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.navOpen.set(false));
  }

  protected goPatient(input: HTMLInputElement): void {
    const id = Number(input.value);
    if (Number.isInteger(id) && id > 0) {
      this.router.navigate(['/admin/patients', id]);
      input.value = '';
    } else {
      input.focus();
    }
  }

  protected async signOut(): Promise<void> {
    await this.session.logout();
    await this.router.navigate(['/connexion']);
  }
}
