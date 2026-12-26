import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Pharmacy, PharmacyApi } from '../../core/api/pharmacy.api';
import { isApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { SlideOverComponent } from '../../shared/ui/slide-over';
import { SectionState } from '../dossier/data/section-state';
import { ProfessionalsTableComponent } from '../professionnels/professionals-table';
import { PharmacieFormComponent } from './pharmacie-form';
import { savedDespiteError } from './pharmacie-save';

@Component({
  selector: 'app-pharmacie-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, ProfessionalsTableComponent, SlideOverComponent, PharmacieFormComponent],
  template: `
    <div class="page" style="--acc: var(--mod-pharmacie)">
      <app-page-header title="Pharmacie" subtitle="Les pharmacies de la plateforme et leurs pharmaciens."
        [crumbs]="[{ label: areaLabel() }, { label: 'Pharmacie' }]">
        @if (adminLinks()) { <button type="button" class="btn btn-primary" (click)="openForm(null)"><app-icon name="plus" size="sm" /> Nouvelle pharmacie</button> }
      </app-page-header>

      <section aria-labelledby="ph-list">
        <div class="card-head"><h2 id="ph-list">Pharmacies</h2></div>
        @switch (pharmacies.status()) {
          @case ('error') {
            @if (pharmacies.error()?.status !== 403) {
              <app-error-state [error]="pharmacies.error()" title="Liste des pharmacies indisponible" (retry)="load()" />
            } @else {
              <p class="banner info" role="status" style="margin-top:var(--s2)"><app-icon name="info" size="sm" /> <span>Le service des pharmacies réserve cette liste au rôle administrateur.</span></p>
            }
          }
          @case ('ready') {
            @if ((pharmacies.data() ?? []).length === 0) {
              <app-empty-state art="search" title="Aucune pharmacie" message="Les pharmacies enregistrées apparaîtront ici." />
            } @else {
              <div class="table-wrap">
                <table class="table">
                  <caption class="sr-only">Pharmacies</caption>
                  <thead>
                    <tr><th scope="col">Pharmacie</th><th scope="col">Adresse</th><th scope="col">Téléphone</th><th scope="col">Horaires</th><th scope="col">Pharmacien</th><th scope="col">État</th>@if (adminLinks()) { <th scope="col"><span class="sr-only">Actions</span></th> }</tr>
                  </thead>
                  <tbody>
                    @for (p of pharmacies.data() ?? []; track p.id) {
                      <tr>
                        <td><strong>{{ p.nom }}</strong></td>
                        <td>{{ p.adresse }}</td>
                        <td class="num">{{ p.telephone || '—' }}</td>
                        <td>{{ p.horaires || '—' }}</td>
                        <td>@if (p.pharmacien) { {{ p.pharmacien.prenom }} {{ p.pharmacien.nom }} } @else { <span class="muted">—</span> }</td>
                        <td><span [class]="'badge ' + (p.isActive ? 'success' : 'plain')">{{ p.isActive ? 'Ouverte' : 'Inactive' }}</span></td>
                        @if (adminLinks()) {
                          <td><span class="acts">
                            <button type="button" class="btn-icon" [attr.aria-label]="'Modifier ' + p.nom" title="Modifier" (click)="openForm(p)"><app-icon name="edit" size="sm" /></button>
                            <button type="button" class="btn-icon danger" [attr.aria-label]="'Supprimer ' + p.nom" title="Supprimer" [disabled]="busy()" (click)="remove(p)"><app-icon name="trash" size="sm" /></button>
                          </span></td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          }
          @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:140px"></div></div> }
        }
      </section>

      <section style="margin-top:var(--s4)" aria-labelledby="ph-pros">
        <div class="card-head"><h2 id="ph-pros">Pharmaciens</h2><p>Comptes du rôle PHARMACIEN</p></div>
        <app-professionals-table role="PHARMACIEN" icon="pill" accent="var(--mod-pharmacie)" [adminLinks]="adminLinks()"
          emptyTitle="Aucun pharmacien" emptyMessage="Les comptes pharmaciens apparaîtront ici." />
      </section>
    </div>

    @if (formOpen()) {
      <app-slide-over [title]="editing() ? 'Modifier la pharmacie' : 'Nouvelle pharmacie'" (closed)="formOpen.set(false)">
        <app-pharmacie-form [pharmacie]="editing()" [existing]="pharmacies.data() ?? []" (saved)="onSaved()" (cancelled)="formOpen.set(false)" />
      </app-slide-over>
    }
  `,
  styles: `
    .acts { display: flex; justify-content: flex-end; gap: 4px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class PharmaciePage {
  readonly areaLabel = input.required<string>();
  readonly adminLinks = input(false);

  private readonly api = inject(PharmacyApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly pharmacies = new SectionState<Pharmacy[]>();
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Pharmacy | null>(null);
  protected readonly busy = signal(false);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.pharmacies.load(this.api.list());
  }

  protected openForm(p: Pharmacy | null): void {
    this.editing.set(p);
    this.formOpen.set(true);
  }

  protected onSaved(): void {
    this.formOpen.set(false);
    this.toast.success(this.editing() ? 'Pharmacie modifiée.' : 'Pharmacie ajoutée.');
    this.load();
  }

  protected async remove(p: Pharmacy): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Supprimer cette pharmacie ?', message: `« ${p.nom} » sera supprimée définitivement.`, confirmLabel: 'Supprimer', danger: true });
    if (!ok) return;
    this.busy.set(true);
    savedDespiteError(this.api.delete(p.id), this.api.list(), (l) => !l.some((x) => x.id === p.id)).subscribe({
      next: () => { this.busy.set(false); this.toast.success('Pharmacie supprimée.'); this.load(); },
      error: (e: unknown) => { this.busy.set(false); this.toast.error(isApiError(e) ? e.detail : 'Suppression impossible.'); },
    });
  }
}
