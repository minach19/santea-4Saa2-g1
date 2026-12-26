import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FichePatient, SuiviApi } from '../../core/api/suivi.api';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { SectionState } from './data/section-state';

/** Patients dont le médecin connecté est le médecin traitant. */
@Component({
  selector: 'app-mes-patients',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent],
  template: `
    <section aria-labelledby="mp-t">
      <div class="card-head"><h2 id="mp-t">Mes patients</h2>@if (list.data()?.length; as n) { <span class="badge plain info num">{{ n }}</span> }</div>
      @switch (list.status()) {
        @case ('error') { <app-error-state [error]="list.error()" title="Vos patients sont indisponibles" (retry)="load()" /> }
        @case ('ready') {
          @if (list.data()?.length) {
            <ul class="stagger">
              @for (p of list.data(); track p.id) {
                <li><a class="card" [routerLink]="['/medecin/dossier', p.id]">
                  <span class="avatar" aria-hidden="true">{{ p.prenom.charAt(0) }}{{ p.nom.charAt(0) }}</span>
                  <span class="nm"><strong>{{ p.prenom }} {{ p.nom }}</strong><small class="muted">{{ p.telephone || p.email }}</small></span>
                  <app-icon name="chevron-right" size="sm" />
                </a></li>
              }
            </ul>
          } @else {
            <app-empty-state art="search" title="Aucun patient attitré" message="L’administration vous associe vos patients. Vous pouvez déjà chercher un dossier ci-dessus." />
          }
        }
        @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:90px"></div></div> }
      }
    </section>
  `,
  styles: `
    :host { display: block; margin-top: var(--s3); }
    ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: var(--s2); margin: 0; padding: 0; list-style: none; }
    a { display: flex; align-items: center; gap: 14px; height: 100%; color: inherit; text-decoration: none; transition: border-color .2s, transform .2s; }
    a:hover { border-color: var(--mod-users); transform: translateY(-2px); }
    .nm { flex: 1; min-width: 0; display: grid; overflow-wrap: anywhere; }
  `,
})
export class MesPatientsComponent {
  private readonly api = inject(SuiviApi);
  protected readonly list = new SectionState<FichePatient[]>();
  constructor() { this.load(); }
  protected load(): void { this.list.load(this.api.mesPatients()); }
}
