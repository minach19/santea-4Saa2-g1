import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Pharmacy, PharmacyApi } from '../../core/api/pharmacy.api';
import { PharmacieProche, Produit, Stock, StatutDisponibilite, StockApi, pharmacyLabel } from '../../core/api/stock.api';
import { isApiError } from '../../core/http/api-error';
import { ConfirmService } from '../../core/ui/confirm.service';
import { ToastService } from '../../core/ui/toast.service';
import { EmptyStateComponent } from '../../shared/ui/empty-state';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { HeaderStat, PageHeaderComponent } from '../../shared/ui/page-header';
import { SlideOverComponent } from '../../shared/ui/slide-over';
import { SectionState } from '../dossier/data/section-state';
import { ProduitFormComponent } from './produit-form';

const STATUTS: Readonly<Record<StatutDisponibilite, { label: string; tone: string }>> = {
  DISPONIBLE: { label: 'Disponible', tone: 'success' },
  STOCK_FAIBLE: { label: 'Stock faible', tone: 'warning' },
  RUPTURE: { label: 'Rupture', tone: 'danger' },
};

/** Catalogue des produits pharmaceutiques et leurs stocks. Le pharmacien modifie (`canEdit`), le patient réserve (`canReserve`), l'administrateur consulte. */
@Component({
  selector: 'app-produits-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, DecimalPipe, RouterLink, EmptyStateComponent, ErrorStateComponent, IconComponent, PageHeaderComponent, SlideOverComponent, ProduitFormComponent],
  template: `
    <div class="page" style="--acc: var(--mod-pharmacie)">
      <app-page-header [title]="canEdit() ? 'Produits et stocks' : 'Médicaments et disponibilité'"
        [subtitle]="canEdit() ? 'Gérez le catalogue, les prix et les quantités de chaque pharmacie.' : 'Cherchez un produit et voyez dans quelles pharmacies il est disponible.'"
        [crumbs]="[{ label: areaLabel() }, { label: 'Pharmacie' }, { label: 'Produits' }]" [stats]="stats()">
        @if (canEdit()) { <button type="button" class="btn btn-primary" (click)="openForm(null)"><app-icon name="plus" size="sm" /> Nouveau produit</button> }
        @if (canReserve()) { <a class="btn btn-ghost" routerLink="/patient/pharmacie/reservations"><app-icon name="clipboard" size="sm" /> Mes réservations</a> }
      </app-page-header>

      @switch (produits.status()) {
        @case ('error') { <app-error-state [error]="produits.error()" title="Catalogue indisponible" (retry)="load()" /> }
        @case ('ready') {
          @if ((produits.data() ?? []).length === 0) {
            <app-empty-state art="flask" title="Aucun produit" [message]="canEdit() ? 'Ajoutez le premier produit du catalogue.' : 'Le catalogue sera affiché ici dès que des produits seront ajoutés.'" />
          } @else {
            <div class="tools">
              <label class="finder"><app-icon name="search" size="sm" /><input type="search" placeholder="Nom, laboratoire, dosage…" aria-label="Rechercher un produit" [value]="query()" (input)="query.set($any($event.target).value)" /></label>
              <div class="chips" role="group" aria-label="Catégorie">
                <button type="button" [attr.aria-pressed]="category() === ''" (click)="category.set('')">Toutes</button>
                @for (c of categories(); track c) { <button type="button" [attr.aria-pressed]="category() === c" (click)="category.set(c)">{{ c }}</button> }
              </div>
            </div>
            @if (visible().length === 0) { <app-empty-state art="search" title="Aucun résultat" message="Essayez un autre nom ou une autre catégorie." /> }
            <ul class="cards">
              @for (p of visible(); track p.id) {
                <li>
                  <button type="button" class="card prod" (click)="open(p)">
                    <span class="ic"><app-icon name="pill" /></span>
                    <span class="nm"><strong>{{ p.nom }}</strong><small class="muted">{{ details(p) }}</small></span>
                    <span class="ft"><span class="badge plain info">{{ p.categorie }}</span>@if (p.ordonnanceObligatoire) { <span class="badge plain warning">Sur ordonnance</span> }<b class="num">{{ p.prixReference | currency: 'TND' : 'symbol-narrow' : '1.3-3' }}</b></span>
                  </button>
                </li>
              }
            </ul>
          }
        }
        @default { <div class="card" aria-busy="true" aria-label="Chargement"><div class="skeleton" style="height:220px"></div></div> }
      }
    </div>

    @if (selected(); as p) {
      <app-slide-over [title]="p.nom" [subtitle]="details(p)" (closed)="selected.set(null)">
        <div class="tags"><span class="badge plain info">{{ p.categorie }}</span><span [class]="'badge plain ' + (p.ordonnanceObligatoire ? 'warning' : 'success')">{{ p.ordonnanceObligatoire ? 'Ordonnance obligatoire' : 'Sans ordonnance' }}</span></div>
        <p class="muted">{{ p.description || 'Aucune description.' }}</p>
        <p>Prix de référence : <strong class="num">{{ p.prixReference | currency: 'TND' : 'symbol-narrow' : '1.3-3' }}</strong></p>
        @if (p.dci) { <p>Substance active : <strong>{{ p.dci }}</strong>@if (p.rxcui) { <span class="muted"> · RxNorm {{ p.rxcui }}</span> }</p> }
        @if (canEdit()) {
          <div class="row">
            <button type="button" class="btn btn-ghost btn-sm" (click)="openForm(p)"><app-icon name="edit" size="sm" /> Modifier</button>
            <button type="button" class="btn btn-ghost btn-sm" [disabled]="busy()" (click)="normalize(p)"><app-icon name="molecule" size="sm" /> Trouver la substance active</button>
            <button type="button" class="btn btn-ghost btn-sm del" (click)="remove(p)"><app-icon name="trash" size="sm" /> Supprimer</button>
          </div>
        }

        <h3>Disponibilité en pharmacie</h3>
        @switch (stocks.status()) {
          @case ('error') { <app-error-state [error]="stocks.error()" title="Stocks indisponibles" (retry)="loadStocks(p)" /> }
          @case ('ready') {
            @for (s of stocks.data() ?? []; track s.id) {
              <div class="stock">
                <div class="sh"><strong>{{ pharmacyName(s.pharmacyId) }}</strong><span [class]="'badge ' + statut(s).tone">{{ statut(s).label }}</span></div>
                @if (canEdit()) {
                  <div class="edit">
                    <label>Quantité <input #q class="input" type="number" min="0" step="1" [value]="s.quantiteDisponible" /></label>
                    <label>Prix (DT) <input #x class="input" type="number" min="0" step="0.001" [value]="s.prixVente" /></label>
                    <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="saveStock(s, q.value, x.value)">Mettre à jour</button>
                    <button type="button" class="btn-icon danger" [disabled]="busy()" (click)="removeStock(s)" aria-label="Supprimer ce stock"><app-icon name="trash" size="sm" /></button>
                  </div>
                } @else { <p class="num">{{ s.quantiteDisponible }} en stock · {{ s.prixVente | currency: 'TND' : 'symbol-narrow' : '1.3-3' }}</p> }
                @if (canReserve()) {
                  <div class="book">
                    <label>Quantité <input #rq class="input" type="number" min="1" max="10" step="1" value="1" /></label>
                    <button type="button" class="btn btn-primary" [disabled]="busy() || s.quantiteDisponible < 1" (click)="reserve(s, rq.value)">Réserver</button>
                  </div>
                }
                <small class="muted">Mis à jour le {{ s.dateMiseAJour | date: 'dd/MM/yyyy à HH:mm' }}</small>
              </div>
            } @empty { <p class="muted">Aucune pharmacie n’a encore ce produit en stock.</p> }
          }
          @default { <div class="skeleton" style="height:90px"></div> }
        }

        @if (canReserve() && (stocks.data() ?? []).length) {
          <h3>Pharmacies proches de moi</h3>
          <button type="button" class="btn btn-ghost" [disabled]="near.status() === 'loading' || locating()" (click)="findNear(p)"><app-icon name="search" size="sm" /> {{ near.status() === 'loading' || locating() ? 'Recherche…' : 'Utiliser ma position' }}</button>
          @if (near.status() === 'error') { <app-error-state [error]="near.error()" title="Recherche impossible" (retry)="findNear(p)" /> }
          @if (near.status() === 'ready') {
            <ul class="near">
              @for (n of near.data() ?? []; track n.stockId) {
                <li><strong>{{ pharmacyName(n.pharmacyId) }}</strong><span class="num">{{ n.distanceMetres / 1000 | number: '1.1-1' }} km@if (n.dureeSecondes !== null) { · {{ n.dureeSecondes / 60 | number: '1.0-0' }} min }</span><small class="muted">{{ n.quantiteDisponible }} en stock@if (n.dureeSecondes === null) { · distance à vol d’oiseau }</small></li>
              } @empty { <li class="muted">Aucune pharmacie qui a ce produit n’a encore indiqué sa position.</li> }
            </ul>
          }
        }

        @if (canEdit()) {
          <form class="stock add" (submit)="$event.preventDefault(); addStock(p, ph.value, nq.value, np.value)">
            <strong>Ajouter un stock</strong>
            <label>Pharmacie
              <input #ph class="input" list="ph-list" placeholder="Numéro ou nom de la pharmacie" />
              <datalist id="ph-list">@for (f of pharmacies(); track f.id) { <option [value]="f.id">{{ f.nom }}</option> }</datalist>
            </label>
            <div class="edit">
              <label>Quantité <input #nq class="input" type="number" min="0" step="1" value="0" /></label>
              <label>Prix (DT) <input #np class="input" type="number" min="0" step="0.001" [value]="p.prixReference" /></label>
              <button type="submit" class="btn btn-primary" [disabled]="busy()">Ajouter</button>
            </div>
          </form>
        }
      </app-slide-over>
    }
    @if (formOpen()) {
      <app-slide-over [title]="editing() ? 'Modifier le produit' : 'Nouveau produit'" (closed)="formOpen.set(false)">
        <app-produit-form [produit]="editing()" (saved)="onSaved()" (cancelled)="formOpen.set(false)" />
      </app-slide-over>
    }
  `,
  styles: `
    .tools { display: grid; gap: 14px; margin-bottom: var(--s3); }
    .finder { display: flex; align-items: center; gap: 10px; padding: 0 16px; min-height: 48px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); box-shadow: var(--shadow-1); }
    .finder:focus-within { border-color: var(--focus); }
    .finder input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chips button { min-height: 34px; padding: 0 14px; border: 1px solid var(--border); border-radius: 99px; background: var(--surface); color: var(--text); font-weight: 600; font-size: .86rem; }
    .chips button[aria-pressed='true'] { border-color: transparent; background: var(--mod-pharmacie); color: var(--surface); }
    .cards { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--s2); grid-template-columns: repeat(auto-fill, minmax(min(290px, 100%), 1fr)); }
    .cards li { display: grid; }
    .prod { display: grid; grid-template-columns: auto 1fr; gap: 14px; align-content: space-between; text-align: left; color: var(--text); font: inherit; cursor: pointer; transition: transform .2s var(--ease), box-shadow .2s; }
    .prod:hover { transform: translateY(-3px); box-shadow: var(--shadow-3); }
    .ic { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 14px; color: var(--mod-pharmacie); background: color-mix(in srgb, var(--mod-pharmacie) 14%, transparent); }
    .nm strong { display: block; font-size: 1.05rem; }
    .ft { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .ft b { margin-left: auto; }
    .tags, .row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .del { color: var(--danger-text); }
    h3 { margin: 24px 0 12px; }
    .stock { display: grid; gap: 10px; margin-bottom: 12px; padding: 14px; border: 1px solid var(--border); border-radius: var(--radius); }
    .stock p { margin: 0; }
    .stock label { display: grid; gap: 4px; font-size: .8rem; font-weight: 600; }
    .add { background: var(--surface-2); }
    .sh { display: flex; justify-content: space-between; gap: 8px; }
    .edit { display: grid; grid-template-columns: 1fr 1fr auto auto; gap: 8px; align-items: end; }
    .book { display: flex; align-items: end; gap: 8px; }
    .book label { width: 110px; }
    .near { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 8px; }
    .near li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; padding: 10px 14px; border: 1px solid var(--border); border-radius: var(--radius); }
    .near small { flex-basis: 100%; }
    @media (max-width: 480px) { .edit { grid-template-columns: 1fr 1fr; } }
  `,
})
export class ProduitsPage {
  readonly areaLabel = input.required<string>();
  readonly canEdit = input(false);
  readonly canReserve = input(false);

  private readonly api = inject(StockApi);
  private readonly pharmacyApi = inject(PharmacyApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly produits = new SectionState<Produit[]>();
  protected readonly stocks = new SectionState<Stock[]>();
  protected readonly near = new SectionState<PharmacieProche[]>();
  protected readonly locating = signal(false);
  protected readonly pharmacies = signal<Pharmacy[]>([]);
  protected readonly selected = signal<Produit | null>(null);
  protected readonly editing = signal<Produit | null>(null);
  protected readonly formOpen = signal(false);
  protected readonly busy = signal(false);
  protected readonly query = signal('');
  protected readonly category = signal('');

  protected readonly categories = computed(() => [...new Set((this.produits.data() ?? []).map((p) => p.categorie))].sort((a, b) => a.localeCompare(b, 'fr')));
  protected readonly visible = computed(() => {
    const q = this.query().trim().toLocaleLowerCase('fr'), c = this.category();
    return (this.produits.data() ?? [])
      .filter((p) => (!c || p.categorie === c) && (!q || `${p.nom} ${this.details(p)} ${p.categorie}`.toLocaleLowerCase('fr').includes(q)))
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  });
  protected readonly stats = computed<HeaderStat[]>(() => {
    const list = this.produits.data();
    return list?.length
      ? [
          { label: 'Produits', value: list.length },
          { label: 'Catégories', value: this.categories().length },
          { label: 'Sur ordonnance', value: list.filter((p) => p.ordonnanceObligatoire).length },
        ]
      : [];
  });

  constructor() {
    this.load();
    // Noms des pharmacies : facultatifs (la liste peut être réservée à l'administration).
    this.pharmacyApi.list().pipe(catchError(() => of([]))).subscribe((l) => this.pharmacies.set(l));
  }

  protected load(): void { this.produits.load(this.api.list()); }
  protected loadStocks(p: Produit): void { this.stocks.load(this.api.stocksOf(p.id)); }
  protected statut(s: Stock) { return STATUTS[s.statutDisponibilite] ?? { label: s.statutDisponibilite, tone: '' }; }
  protected details(p: Produit): string { return [p.formePharmaceutique, p.dosage, p.laboratoire].filter(Boolean).join(' · '); }
  protected pharmacyName(id: string): string {
    return this.pharmacies().find((p) => String(p.id) === id)?.nom ?? pharmacyLabel(id);
  }

  protected open(p: Produit): void {
    this.near.reset();
    this.selected.set(p);
    this.loadStocks(p);
  }

  /** RxNorm (base américaine) : complète la substance active et son code. */
  protected normalize(p: Produit): void {
    this.busy.set(true);
    this.api.normaliser(p.id).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (!r.trouve) { this.toast.info(`Aucune substance trouvée pour « ${p.nom} ». Saisissez-la avec « Modifier ».`); return; }
        this.toast.success(`Substance active : ${r.dci}.`);
        if (this.selected()?.id === p.id) this.selected.set({ ...p, dci: r.dci, rxcui: r.rxcui });
        this.load();
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected reserve(s: Stock, quantity: string): void {
    const q = Number(quantity);
    if (!Number.isInteger(q) || q < 1 || q > 10) { this.toast.error('Choisissez une quantité entre 1 et 10.'); return; }
    this.busy.set(true);
    this.api.reserver(s.id, q).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success('Demande envoyée. Suivez-la dans « Mes réservations ».');
        // Le stock est réservé juste après la demande : relire la quantité.
        setTimeout(() => { const p = this.selected(); if (p?.id === s.produitId) this.loadStocks(p); }, 2500);
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected findNear(p: Produit): void {
    if (!navigator.geolocation) { this.toast.error('Ce navigateur ne donne pas la position.'); return; }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { this.locating.set(false); if (this.selected()?.id === p.id) this.near.load(this.api.proches(p.id, coords.latitude, coords.longitude)); },
      () => { this.locating.set(false); this.toast.error('Autorisez la position dans le navigateur pour chercher les pharmacies proches.'); },
      { timeout: 10000 },
    );
  }

  protected openForm(p: Produit | null): void {
    this.selected.set(null);
    this.editing.set(p);
    this.formOpen.set(true);
  }

  protected onSaved(): void {
    this.toast.success(this.editing() ? 'Produit modifié.' : 'Produit ajouté.');
    this.formOpen.set(false);
    this.load();
  }

  protected async remove(p: Produit): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Supprimer ce produit ?', message: `« ${p.nom} » sera retiré du catalogue.`, confirmLabel: 'Supprimer', danger: true });
    if (!ok) return;
    this.api.delete(p.id).subscribe({
      next: () => { this.toast.success('Produit supprimé.'); this.selected.set(null); this.load(); },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected addStock(p: Produit, pharmacyId: string, quantity: string, price: string): void {
    const v = this.numbers(quantity, price);
    if (!pharmacyId.trim()) { this.toast.error('Indiquez la pharmacie.'); return; }
    if (!v) return;
    this.busy.set(true);
    this.api.addStock({ produitId: p.id, pharmacyId: pharmacyId.trim(), quantiteDisponible: v.quantity, prixVente: v.price })
      .subscribe({ next: () => this.stockSaved('Stock ajouté.'), error: (e: unknown) => this.fail(e) });
  }

  protected saveStock(s: Stock, quantity: string, price: string): void {
    const v = this.numbers(quantity, price);
    if (!v) return;
    this.busy.set(true);
    this.api.setQuantity(s.id, v.quantity).subscribe({
      next: () => {
        if (v.price === s.prixVente) { this.stockSaved('Stock mis à jour.'); return; }
        this.api.setPrice(s.id, v.price).subscribe({ next: () => this.stockSaved('Stock et prix mis à jour.'), error: (e: unknown) => this.fail(e) });
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected async removeStock(s: Stock): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Supprimer ce stock ?', message: `Le stock de « ${this.pharmacyName(s.pharmacyId)} » sera supprimé.`, confirmLabel: 'Supprimer', danger: true });
    if (!ok) return;
    this.busy.set(true);
    this.api.deleteStock(s.id).subscribe({ next: () => this.stockSaved('Stock supprimé.'), error: (e: unknown) => this.fail(e) });
  }

  private numbers(quantity: string, price: string): { quantity: number; price: number } | null {
    const q = Number(quantity), p = Number(price);
    if (quantity !== '' && price !== '' && Number.isInteger(q) && q >= 0 && p >= 0) return { quantity: q, price: p };
    this.toast.error('La quantité (nombre entier) et le prix doivent être positifs.');
    return null;
  }

  private stockSaved(message: string): void {
    this.busy.set(false);
    this.toast.success(message);
    const p = this.selected();
    if (p) this.loadStocks(p);
  }

  private fail(e: unknown): void {
    this.busy.set(false);
    this.toast.error(isApiError(e) ? e.detail : 'Opération impossible.');
  }
}
