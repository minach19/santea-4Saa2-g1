import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { catchError, of } from 'rxjs';
import { Reservation, StatutReservation, StockApi, pharmacyLabel } from '../../core/api/stock.api';
import { isApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { SectionState } from '../dossier/data/section-state';

const STATUTS: Readonly<Record<StatutReservation, { label: string; tone: string }>> = {
  EN_ATTENTE: { label: 'En attente', tone: 'warning' },
  CONFIRMEE: { label: 'Confirmée', tone: 'success' },
  REFUSEE: { label: 'Refusée', tone: 'danger' },
  RETIREE: { label: 'Retirée', tone: 'info' },
  ANNULEE: { label: 'Annulée', tone: 'plain' },
};
const MOTIFS: Readonly<Record<string, string>> = {
  STOCK_INSUFFISANT: 'stock insuffisant',
  STOCK_INDISPONIBLE: 'produit indisponible dans cette pharmacie',
  STOCK_INTROUVABLE: 'produit introuvable',
};

/** Réservations de médicaments : celles du patient, ou celles d'une pharmacie pour le pharmacien (`pharmacist`). */
@Component({
  selector: 'app-reservations-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent],
  template: `
    <div class="page" style="--acc: var(--mod-pharmacie)">
      <app-page-header [title]="pharmacist() ? 'Réservations' : 'Mes réservations'"
        [subtitle]="pharmacist() ? 'Voyez les demandes des patients et marquez les produits remis.' : 'Suivez vos demandes de médicaments en pharmacie.'"
        [crumbs]="[{ label: areaLabel() }, { label: 'Pharmacie' }, { label: 'Réservations' }]">
        @if (!pharmacist() || pharmacyId()) { <button type="button" class="btn btn-ghost" (click)="load()"><app-icon name="refresh" size="sm" /> Actualiser</button> }
      </app-page-header>

      @if (pharmacist()) {
        <form class="card pick" (submit)="$event.preventDefault(); show(ph.value)">
          <label for="rs-ph">Pharmacie</label>
          <input #ph id="rs-ph" class="input" placeholder="Numéro de la pharmacie, comme dans les stocks" [value]="pharmacyId()" />
          <button type="submit" class="btn btn-primary">Afficher</button>
        </form>
      }

      @switch (items.status()) {
        @case ('error') { <app-error-state [error]="items.error()" title="Réservations indisponibles" (retry)="load()" /> }
        @case ('ready') {
          <ul class="list">
            @for (r of sorted(); track r.id) {
              <li class="card res">
                <div class="what">
                  <strong>{{ names().get(r.produitId) ?? 'Produit retiré du catalogue' }}</strong>
                  <span class="muted">{{ r.quantite }} unité{{ r.quantite > 1 ? 's' : '' }} · {{ label(r.pharmacyId) }}@if (pharmacist()) { · patient n° {{ r.patientId }} }</span>
                  <small class="muted">Demandée le {{ r.dateDemande | date: 'dd/MM/yyyy à HH:mm' }}</small>
                  @if (r.statut === 'REFUSEE' && r.motifRefus) { <small>Motif : {{ motif(r.motifRefus) }}</small> }
                </div>
                <span [class]="'badge ' + statut(r).tone">{{ statut(r).label }}</span>
                @if (!pharmacist() && (r.statut === 'EN_ATTENTE' || r.statut === 'CONFIRMEE')) { <button type="button" class="btn btn-ghost btn-sm" [disabled]="busy()" (click)="cancel(r)">Annuler</button> }
                @if (pharmacist() && r.statut === 'CONFIRMEE') { <button type="button" class="btn btn-primary btn-sm" [disabled]="busy()" (click)="handOver(r)"><app-icon name="check" size="sm" /> Produit remis</button> }
              </li>
            }
          </ul>
          @if (sorted().length === 0) {
            <app-empty-state art="flask" title="Aucune réservation" [message]="pharmacist() ? 'Cette pharmacie n’a pas encore reçu de demande.' : 'Ouvrez un médicament et choisissez « Réserver » pour faire une demande.'" />
          }
        }
        @case ('loading') { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:140px"></div></div> }
      }
    </div>
  `,
  styles: `
    .pick { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: var(--s3); }
    .pick label { font-weight: 600; }
    .pick .input { flex: 1 1 220px; width: auto; }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); }
    .res { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; }
    .what { flex: 1 1 240px; display: grid; gap: 2px; }
  `,
})
export class ReservationsPage implements OnInit {
  readonly areaLabel = input.required<string>();
  readonly pharmacist = input(false);
  /** Pharmacie à afficher (`?pharmacie=`), donnée par la cloche du pharmacien. */
  readonly pharmacie = input<string | undefined>();

  private readonly api = inject(StockApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly items = new SectionState<Reservation[]>();
  protected readonly names = signal<ReadonlyMap<string, string>>(new Map());
  protected readonly pharmacyId = signal('');
  protected readonly busy = signal(false);
  protected readonly sorted = computed(() => [...(this.items.data() ?? [])].sort((a, b) => b.dateDemande.localeCompare(a.dateDemande)));
  protected readonly label = pharmacyLabel;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const id = this.pharmacie();
      if (id && this.pharmacist()) untracked(() => this.show(id));
    });
    this.api.list().pipe(catchError(() => of([]))).subscribe((l) => this.names.set(new Map(l.map((p) => [p.id, p.nom]))));
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  ngOnInit(): void {
    if (this.pharmacist()) return;
    this.load();
    // Une demande toute récente est traitée en quelques secondes : relire une fois.
    this.timer = setTimeout(() => { if (this.items.data()?.some((r) => r.statut === 'EN_ATTENTE')) this.load(); }, 4000);
  }

  protected load(): void {
    this.items.load(this.pharmacist() ? this.api.reservationsDe(this.pharmacyId()) : this.api.mesReservations());
  }

  protected show(id: string): void {
    if (!id.trim()) { this.toast.error('Indiquez la pharmacie.'); return; }
    this.pharmacyId.set(id.trim());
    this.load();
  }

  protected statut(r: Reservation) { return STATUTS[r.statut] ?? { label: r.statut, tone: 'plain' }; }
  protected motif(m: string): string { return MOTIFS[m] ?? m; }

  protected async cancel(r: Reservation): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Annuler cette réservation ?', message: 'Le produit sera remis en vente dans la pharmacie.', confirmLabel: 'Annuler la réservation', danger: true });
    if (ok) this.run(this.api.annuler(r.id), 'Réservation annulée.');
  }

  protected handOver(r: Reservation): void { this.run(this.api.retiree(r.id), 'Produit marqué comme remis.'); }

  private run(action: ReturnType<StockApi['annuler']>, message: string): void {
    this.busy.set(true);
    action.subscribe({
      next: () => { this.busy.set(false); this.toast.success(message); this.load(); },
      error: (e: unknown) => { this.busy.set(false); this.toast.error(isApiError(e) ? e.detail : 'Opération impossible.'); this.load(); },
    });
  }
}
