import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { UserApi } from '../../core/api/user.api';
import { ROLES, Role, STATUTS, User } from '../../core/api/user.models';
import { ApiError, isApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { roleLabel, statutClass, statutLabel } from '../../core/util/labels';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { StatCardComponent } from '../../shared/ui/stat-card';
import { StatistiquesUsers } from '../../core/api/user.models';
import { ROLE_TONE, writeErrorMessage } from './user-labels';

type FilterKey = 'q' | 'role' | 'statut';

/**
 * Liste des utilisateurs (administration). GET /api/users demande un jeton : en session démo la liste complète est refusée (401),
 * on propose alors la recherche par nom (GET /api/users/recherche) et l'ouverture par numéro, qui restent accessibles.
 * Recherche, rôle et statut sont dans l'URL.
 */
@Component({
  selector: 'app-users-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, StatCardComponent],
  templateUrl: './users-list.html',
})
export class UsersListPage {
  private readonly api = inject(UserApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly state = signal<'loading' | 'ready' | 'error' | 'restricted'>('loading');
  protected readonly error = signal<ApiError | null>(null);
  protected readonly users = signal<User[]>([]);
  protected readonly stats = signal<StatistiquesUsers | null>(null);
  protected readonly searchResults = signal<User[] | null>(null);
  protected readonly searchError = signal<string | null>(null);
  protected readonly busyId = signal<number | null>(null);

  protected readonly roles = ROLES;
  protected readonly statuts = STATUTS;
  protected readonly roleLabel = roleLabel;
  protected readonly statutLabel = statutLabel;
  protected readonly statutClass = statutClass;
  protected readonly roleTone = ROLE_TONE;

  protected readonly q = computed(() => this.params().get('q') ?? '');
  protected readonly fRole = computed(() => this.params().get('role') ?? '');
  protected readonly fStatut = computed(() => this.params().get('statut') ?? '');
  protected readonly hasFilters = computed(() => !!(this.q() || this.fRole() || this.fStatut()));

  protected readonly filtered = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.users().filter(
      (u) =>
        (!this.fRole() || u.role === this.fRole()) &&
        (!this.fStatut() || u.statut === this.fStatut()) &&
        (!q || `${u.nom} ${u.prenom} ${u.email}`.toLowerCase().includes(q)),
    );
  });
  /** Lignes affichées : la liste complète, ou les résultats de la recherche par nom en mode restreint. */
  protected readonly rows = computed(() => (this.state() === 'restricted' ? this.searchResults() ?? [] : this.filtered()));

  constructor() {
    this.load();
    this.api.statistics().subscribe({ next: (s) => this.stats.set(s), error: () => this.stats.set(null) });
  }

  protected load(): void {
    this.state.set('loading');
    this.api.list().subscribe({
      next: (list) => {
        this.users.set(list);
        this.state.set('ready');
      },
      error: (e: unknown) => {
        const err = isApiError(e) ? e : { status: -1, title: 'Erreur', detail: 'Une erreur inattendue est survenue.' };
        this.error.set(err);
        this.state.set(err.status === 401 || err.status === 403 ? 'restricted' : 'error');
      },
    });
  }

  protected setFilter(key: FilterKey, value: string): void {
    const queryParams: Params = { [key]: value.trim() === '' ? null : value };
    this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected reset(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { q: null, role: null, statut: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** Mode restreint : la recherche passe par GET /api/users/recherche?q= (nom ou prénom). */
  protected searchByName(): void {
    const q = this.q().trim();
    this.searchError.set(null);
    if (!q) { this.searchResults.set(null); return; }
    this.api.search(q).subscribe({
      next: (list) => this.searchResults.set(list),
      error: (e: unknown) => {
        this.searchResults.set([]);
        this.searchError.set(isApiError(e) ? e.detail : 'Recherche impossible.');
      },
    });
  }

  protected openById(raw: string): void {
    const t = raw.trim();
    if (/^\d+$/.test(t) && Number(t) > 0) this.router.navigate(['/admin/utilisateurs', t]);
    else this.searchError.set('Saisissez un numéro d’utilisateur (nombre entier).');
  }

  protected open(u: User): void { this.router.navigate(['/admin/utilisateurs', u.id]); }

  protected toggleStatus(u: User): void {
    const next = u.statut === 'ACTIF' ? 'SUSPENDU' : 'ACTIF';
    this.busyId.set(u.id);
    this.api.setStatus(u.id, next).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.users.update((l) => l.map((x) => (x.id === updated.id ? updated : x)));
        this.toast.success(next === 'SUSPENDU' ? 'Compte suspendu.' : 'Compte réactivé.');
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.toast.error(writeErrorMessage(isApiError(e) ? e : null));
      },
    });
  }

  protected async remove(u: User): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Supprimer cet utilisateur ?',
      message: `${u.prenom} ${u.nom} (n° ${u.id}) sera supprimé définitivement. Le service refuse la suppression si des rendez-vous sont en cours.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    this.busyId.set(u.id);
    this.api.delete(u.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.users.update((l) => l.filter((x) => x.id !== u.id));
        this.toast.success('Utilisateur supprimé.');
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.toast.error(writeErrorMessage(isApiError(e) ? e : null));
      },
    });
  }

  protected roleCount(r: Role): number { return this.stats()?.parRole[r] ?? 0; }
}
