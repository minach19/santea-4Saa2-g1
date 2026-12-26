import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AREA_MODULES, StaffArea } from '../../core/nav/areas';
import { NavState } from '../../core/nav/nav-state';
import { PushService } from '../../core/push/push.service';
import { AuthSession } from '../../core/session/auth-session';
import { PaletteService } from '../../core/ui/palette.service';
import { ThemeService } from '../../core/ui/theme.service';
import { IconComponent, iconCssUrl } from '../../shared/ui/icon';
import { LogoComponent } from '../../shared/ui/logo';
import { ReliefDirective } from '../../shared/ui/scene3d/relief.directive';
import { HealthChipComponent } from '../health-chip';
import { ModuleSwitcherComponent } from '../module-switcher';
import { NotificationsBellComponent } from '../notifications-bell';
import { ProfileMenuComponent } from '../profile-menu';

@Component({
  selector: 'app-staff-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, LogoComponent, ReliefDirective, HealthChipComponent, ModuleSwitcherComponent, NotificationsBellComponent, ProfileMenuComponent],
  templateUrl: './staff-shell.html',
  styleUrl: './staff-shell.css',
  host: { '(document:keydown.escape)': 'navOpen.set(false)' },
})
/** Coque des zones du personnel (administration, médecin) : barre latérale pilotée par la zone (donnée de route `area`). */
export class StaffShell {
  readonly area = input.required<StaffArea>();
  protected readonly theme = inject(ThemeService);
  private readonly session = inject(AuthSession);
  private readonly push = inject(PushService);
  protected readonly palette = inject(PaletteService);
  protected readonly modules = computed(() => AREA_MODULES[this.area()]);
  private readonly nav = inject(NavState);
  protected readonly current = computed(() => this.nav.currentModule(this.area()));
  protected readonly moduleIcon = computed(() => iconCssUrl(this.current()?.icon ?? 'grid'));
  /** Liste ouverte du menu, une seule à la fois : celle de la page affichée, ou la seule liste de la zone. */
  protected readonly opened = linkedSignal<string | null>(() => {
    const lists = this.modules().filter((m) => m.items.length > 1);
    const current = this.current()?.id;
    return lists.find((m) => m.id === current)?.id ?? (lists.length === 1 ? lists[0].id : null);
  });
  private readonly router = inject(Router);
  protected readonly navOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.navOpen.set(false));
  }

  protected toggle(id: string): void {
    this.opened.update((o) => (o === id ? null : id));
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
    await this.push.forget(); // sans effet si ce navigateur n'est pas abonné
    await this.session.logout();
    await this.router.navigate(['/connexion']);
  }
}
