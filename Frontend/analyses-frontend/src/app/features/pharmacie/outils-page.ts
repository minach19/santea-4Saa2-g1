import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Rappel, ScanOrdonnance, StockApi } from '../../core/api/stock.api';
import { isApiError } from '../../core/http/api-error';
import { ToastService } from '../../core/ui/toast.service';
import { ErrorStateComponent } from '../../shared/ui/error-state';
import { IconComponent } from '../../shared/ui/icon';
import { PageHeaderComponent } from '../../shared/ui/page-header';
import { SectionState } from '../dossier/data/section-state';

const TAILLE_MAX = 1_048_576;

/** Outils du pharmacien : lecture d'une ordonnance, rappels de médicaments, position de la pharmacie. */
@Component({
  selector: 'app-outils-pharmacie-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ErrorStateComponent, IconComponent, PageHeaderComponent],
  template: `
    <div class="page" style="--acc: var(--mod-pharmacie)">
      <app-page-header title="Outils du pharmacien" subtitle="Ordonnances, rappels de médicaments et position de votre pharmacie."
        [crumbs]="[{ label: areaLabel() }, { label: 'Pharmacie' }, { label: 'Outils' }]" />

      <section class="card" aria-labelledby="ot-scan">
        <h2 id="ot-scan">Lire une ordonnance imprimée</h2>
        <p class="muted">Le texte est lu, puis comparé à votre catalogue. JPEG, PNG ou PDF, 1 Mo au maximum.</p>
        <p class="banner info"><app-icon name="info" size="sm" /> <span>Le fichier est envoyé à un service externe (OCR.space). Demandez l’accord du patient ou masquez son nom.</span></p>
        <div class="line">
          <input class="input" type="file" accept="image/jpeg,image/png,application/pdf" aria-label="Fichier de l’ordonnance" (change)="choose($event)" />
          <button type="button" class="btn btn-primary" [disabled]="!file() || scan.status() === 'loading'" (click)="analyse()">{{ scan.status() === 'loading' ? 'Lecture…' : 'Lire l’ordonnance' }}</button>
        </div>
        @if (scan.status() === 'error') { <app-error-state [error]="scan.error()" title="Lecture impossible" (retry)="analyse()" /> }
        @if (scan.status() === 'ready' && scan.data(); as s) {
          <h3>Produits reconnus</h3>
          <ul class="list">
            @for (m of s.correspondances; track m.produit.id) {
              <li><strong>{{ m.produit.nom }}</strong><span class="muted">{{ m.stocksDisponibles.length ? 'En stock dans ' + m.stocksDisponibles.length + ' pharmacie(s)' : 'Aucun stock disponible' }}</span></li>
            } @empty { <li class="muted">Aucun produit du catalogue reconnu.</li> }
          </ul>
          <p>{{ s.confirmationRequise }}</p>
          <details><summary>Texte lu</summary><pre>{{ s.texteExtrait }}</pre></details>
        }
      </section>

      <section class="card" aria-labelledby="ot-rap">
        <h2 id="ot-rap">Rappels de médicaments</h2>
        <p class="muted">Compare les substances actives de vos produits en stock avec les rappels publiés aux États-Unis (openFDA).</p>
        <button type="button" class="btn btn-primary" [disabled]="rappels.status() === 'loading'" (click)="checkRecalls()">{{ rappels.status() === 'loading' ? 'Recherche…' : 'Vérifier les rappels' }}</button>
        @if (rappels.status() === 'error') { <app-error-state [error]="rappels.error()" title="Rappels indisponibles" (retry)="checkRecalls()" /> }
        @if (rappels.status() === 'ready') {
          <ul class="list">
            @for (r of rappels.data() ?? []; track $index) {
              <li><strong>{{ r.nomProduit }} · {{ r.substanceActive }}</strong><span class="muted">{{ r.classification }} · {{ r.status }} · {{ r.entreprise }}</span><span>{{ r.motif }}</span><small class="muted">{{ r.avertissement }}</small></li>
            } @empty { <li class="muted">Aucun rappel trouvé. Seuls les produits en stock avec une substance active sont vérifiés.</li> }
          </ul>
        }
      </section>

      <section class="card" aria-labelledby="ot-pos">
        <h2 id="ot-pos">Position de la pharmacie</h2>
        <p class="muted">Elle permet aux patients de trouver les pharmacies proches d’eux.</p>
        <form class="line" (submit)="$event.preventDefault(); savePosition(ph.value, la.value, lo.value)">
          <label>Pharmacie <input #ph class="input" placeholder="Numéro, comme dans les stocks" /></label>
          <label>Latitude <input #la class="input" type="number" min="-90" max="90" step="any" placeholder="36.8065" /></label>
          <label>Longitude <input #lo class="input" type="number" min="-180" max="180" step="any" placeholder="10.1815" /></label>
          <button type="button" class="btn btn-ghost" (click)="locate(la, lo)">Je suis à la pharmacie</button>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">Enregistrer</button>
        </form>
      </section>
    </div>
  `,
  styles: `
    section { margin-bottom: var(--s3); }
    section > p { margin: 0 0 14px; }
    h2 { margin: 0 0 4px; font-size: 1.15rem; }
    h3 { margin: 20px 0 8px; font-size: 1rem; }
    .line { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; }
    .line > .input, .line label { flex: 1 1 180px; }
    .line label { display: grid; gap: 4px; font-size: .85rem; font-weight: 600; }
    .list { list-style: none; margin: 12px 0; padding: 0; display: grid; gap: 8px; }
    .list li { display: grid; gap: 2px; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--radius); }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; }
  `,
})
export class OutilsPharmaciePage {
  readonly areaLabel = input.required<string>();

  private readonly api = inject(StockApi);
  private readonly toast = inject(ToastService);
  protected readonly scan = new SectionState<ScanOrdonnance>();
  protected readonly rappels = new SectionState<Rappel[]>();
  protected readonly file = signal<File | null>(null);
  protected readonly saving = signal(false);

  protected choose(event: Event): void {
    this.scan.reset();
    const f = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (f && f.size > TAILLE_MAX) { this.toast.error('Le fichier dépasse 1 Mo.'); this.file.set(null); return; }
    this.file.set(f);
  }

  protected analyse(): void {
    const f = this.file();
    if (f) this.scan.load(this.api.scanner(f));
  }

  protected checkRecalls(): void { this.rappels.load(this.api.rappels()); }

  protected locate(la: HTMLInputElement, lo: HTMLInputElement): void {
    if (!navigator.geolocation) { this.toast.error('Ce navigateur ne donne pas la position.'); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { la.value = coords.latitude.toFixed(6); lo.value = coords.longitude.toFixed(6); },
      () => this.toast.error('Autorisez la position dans le navigateur, ou saisissez-la.'),
      { timeout: 10000 },
    );
  }

  protected savePosition(id: string, la: string, lo: string): void {
    const latitude = Number(la), longitude = Number(lo);
    if (!id.trim() || la === '' || lo === '' || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) { this.toast.error('Indiquez la pharmacie, une latitude et une longitude valides.'); return; }
    this.saving.set(true);
    this.api.coordonnees(id.trim(), latitude, longitude).subscribe({
      next: () => { this.saving.set(false); this.toast.success('Position enregistrée.'); },
      error: (e: unknown) => { this.saving.set(false); this.toast.error(isApiError(e) ? e.detail : 'Enregistrement impossible.'); },
    });
  }
}
