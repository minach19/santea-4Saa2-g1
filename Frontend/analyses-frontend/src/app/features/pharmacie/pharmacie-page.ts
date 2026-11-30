import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Pharmacy, PharmacyApi } from '../../core/api/pharmacy.api';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { SectionState } from '../dossier/data/section-state';
import { ProfessionalsTableComponent } from '../professionnels/professionals-table';

@Component({
  selector: 'app-pharmacie-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, ProfessionalsTableComponent],
  template: `
    <div class="page" style="--acc: var(--mod-pharmacie)">
      <app-page-header title="Pharmacie" subtitle="Les pharmacies de la plateforme et leurs pharmaciens."
        [crumbs]="[{ label: areaLabel() }, { label: 'Pharmacie' }]" />

      <section aria-labelledby="ph-list">
        <div class="card-head"><h2 id="ph-list">Pharmacies</h2></div>
        @switch (pharmacies.status()) {
          @case ('error') {
            <app-error-state [error]="pharmacies.error()" title="Liste des pharmacies indisponible" (retry)="load()" />
            @if (pharmacies.error()?.status === 403) {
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
                    <tr><th scope="col">Pharmacie</th><th scope="col">Adresse</th><th scope="col">Téléphone</th><th scope="col">Horaires</th><th scope="col">Pharmacien</th><th scope="col">État</th></tr>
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
  `,
  styles: `
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `,
})
export class PharmaciePage {
  readonly areaLabel = input.required<string>();
  readonly adminLinks = input(false);

  private readonly api = inject(PharmacyApi);
  protected readonly pharmacies = new SectionState<Pharmacy[]>();

  constructor() {
    this.load();
  }

  protected load(): void {
    this.pharmacies.load(this.api.list());
  }
}
