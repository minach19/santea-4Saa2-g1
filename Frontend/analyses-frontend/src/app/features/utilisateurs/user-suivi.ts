import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FichePatient, SuiviApi, TypeSoignant } from '../../core/api/suivi.api';
import { UserApi } from '../../core/api/user.api';
import { User } from '../../core/api/user.models';
import { isApiError } from '../../core/http/api-error';
import { ToastService } from '../../core/ui/toast.service';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { SectionState } from '../dossier/data/section-state';
import { writeErrorMessage } from './user-labels';

/** Soignants attitrés d'un patient : l'administrateur choisit son médecin et son nutritionniste. Le service ne permet pas de retirer un lien, seulement de le changer. */
@Component({
  selector: 'app-user-suivi',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorStateComponent, IconComponent],
  template: `
    <section class="card" aria-labelledby="us-t">
      <div class="card-head"><h2 id="us-t">Équipe soignante</h2></div>
      @switch (fiche.status()) {
        @case ('error') { <app-error-state [error]="fiche.error()" title="Équipe soignante indisponible" (retry)="load(patientId())" /> }
        @case ('ready') {
          <div class="team">
            @for (r of rows(); track r.type) {
              <div class="who">
                <span class="ic" [style.--c]="r.color"><app-icon [name]="r.icon" /></span>
                <div class="field">
                  <label [for]="'us-' + r.type">{{ r.label }}</label>
                  <select class="select" [id]="'us-' + r.type" [disabled]="busy() || pros.status() !== 'ready'" (change)="save(r.type, $any($event.target))">
                    @if (!r.current) { <option value="" selected disabled>{{ pros.status() === 'loading' ? 'Chargement…' : 'Aucun pour le moment' }}</option> }
                    @for (p of r.options; track p.id) { <option [value]="p.id" [selected]="p.id === r.current">{{ p.prenom }} {{ p.nom }}{{ p.specialite ? ' · ' + p.specialite : '' }}</option> }
                  </select>
                </div>
              </div>
            }
          </div>
          @if (pros.status() === 'error') { <p class="banner danger" role="alert"><app-icon name="alert" size="sm" /> <span>Impossible de charger la liste des soignants.</span></p> }
        }
        @default { <div class="skeleton" style="height:72px" aria-busy="true" aria-label="Chargement"></div> }
      }
    </section>
  `,
  styles: `
    :host { display: block; margin-top: var(--s3); }
    .team { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3); }
    .who { display: flex; align-items: end; gap: 14px; min-width: 0; }
    .who .field { flex: 1; min-width: 0; margin: 0; }
    .ic { display: grid; place-items: center; flex: none; width: 46px; height: 46px; border-radius: 14px; color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); }
    @media (max-width: 720px) { .team { grid-template-columns: 1fr; } }
  `,
})
export class UserSuiviComponent {
  readonly patientId = input.required<number>();

  private readonly api = inject(SuiviApi);
  private readonly users = inject(UserApi);
  private readonly toast = inject(ToastService);
  protected readonly fiche = new SectionState<FichePatient>();
  protected readonly pros = new SectionState<User[]>();
  protected readonly busy = signal(false);

  protected readonly rows = computed(() => {
    const f = this.fiche.data();
    // Un soignant suspendu ne peut plus être choisi, mais reste affiché s'il est déjà attitré.
    const options = (role: string, current: number | null | undefined) =>
      (this.pros.data() ?? []).filter((u) => u.role === role && (u.statut === 'ACTIF' || u.id === current));
    return [
      { type: 'medecin' as const, label: 'Médecin traitant', icon: 'activity', color: 'var(--mod-rdv)', current: f?.medecinId, options: options('MEDECIN', f?.medecinId) },
      { type: 'nutritionniste' as const, label: 'Nutritionniste', icon: 'leaf', color: 'var(--mod-nutrition)', current: f?.nutritionnisteId, options: options('NUTRITIONNISTE', f?.nutritionnisteId) },
    ];
  });

  constructor() {
    this.pros.load(this.users.list());
    effect(() => this.load(this.patientId()));
  }

  protected load(id: number): void { this.fiche.load(this.api.fiche(id)); }

  protected save(type: TypeSoignant, select: HTMLSelectElement): void {
    const id = Number(select.value);
    if (!id) return;
    this.busy.set(true);
    this.api.associer(this.patientId(), type, id).subscribe({
      next: (f) => {
        this.busy.set(false);
        this.fiche.data.set(f);
        this.toast.success(type === 'medecin' ? 'Médecin traitant enregistré.' : 'Nutritionniste enregistré.');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        const current = type === 'medecin' ? this.fiche.data()?.medecinId : this.fiche.data()?.nutritionnisteId;
        select.value = current ? String(current) : '';
        this.toast.error(writeErrorMessage(isApiError(e) ? e : null));
      },
    });
  }
}
